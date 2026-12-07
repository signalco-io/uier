import { changeFixVerification } from '../src/lib/review/fixVerification';
import { withImportedReplies } from '../src/lib/integrations/importReplies';
import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { memberId, projectRefPk, workspacePk, type AppDoc, type DbMember, type DbProject, type DbProjectRef } from '../src/lib/app/model';
import { getAppStore, updateDoc, type AppStore, type DocQuery } from '../src/lib/app/store';
import { sha256Hex } from '../src/lib/app/tokens';
import { findOrCreateUser } from '../src/lib/app/users';
import type { DbComment, DbSyncTombstone } from '../src/lib/db/schema';
import { disconnectIntegration, setIntegrationTwoWaySync, setIntegrationReplySync } from '../src/lib/integrations/connection';
import { canEditItem, canDeleteItem } from '../src/lib/review/comments';
import { pollIntegrationStatuses } from '../src/lib/integrations/statusSync';
import { queueIntegrationBackfills, startIntegrationBackfill } from '../src/lib/integrations/backfill';
import { processIntegrationDelivery } from '../src/lib/integrations/delivery';
import { discoverIntegrationSync, discoverThreadIntegrationSync, enqueueIntegrationBackfill, enqueueIntegrationSync, integrationPk, integrationSyncId } from '../src/lib/integrations/discovery';
import type { IntegrationAdapter, IntegrationConnection, IntegrationProviderId, IntegrationSync } from '../src/lib/integrations/model';
import { loadIntegrationLinks } from '../src/lib/integrations/links';
import { syncPendingKey } from '../src/lib/integrations/syncSignal';
import { runIntegrationWorker } from '../src/lib/integrations/worker';
import { configuredIntegrationAdapters } from '../src/lib/integrations/registry';
import { integrationCatalog } from '../src/lib/integrations/catalog';
import { getCommentsStore } from '../src/lib/repo/commentsStore';
import { projectFeedbackExport } from '../src/lib/review/feedbackContext';

// These exercise real persistence, authorization and exports. Only provider calls are replaced.
test.beforeAll(() => { process.env.UIER_LOCAL = '1'; });

const baseUrl = 'https://uier.io';
const old = '2026-01-01T00:00:00.000Z';
const hash = sha256Hex('current provider projection');
const providers = ['notion', 'github'] as const;

async function fixture() {
    const id = randomUUID().replaceAll('-', '').slice(0, 12);
    const store = getAppStore();
    const comments = getCommentsStore();
    const owner = await findOrCreateUser(`integration-owner-${id}@example.com`);
    const otherOwner = await findOrCreateUser(`integration-other-${id}@example.com`);
    const workspaceId = `w_${owner.id}`;
    const bindings = Object.fromEntries(providers.map(provider => [provider, { connectionId: `${provider}_${id}`, since: old }]));
    const project: DbProject = { verificationEnabled: true, type: 'project', pk: workspacePk(workspaceId), id, workspaceId,
        name: `Integration project ${id}`, urls: ['https://reviewed.example'], status: 'active', access: 'invited',
        createdBy: owner.id, createdAt: old, updatedAt: old, integrations: bindings };
    await store.create(project);
    await store.create<DbProjectRef>({ type: 'project-ref', id, pk: projectRefPk(id), workspaceId });
    for (const user of [owner, otherOwner]) await store.create<DbMember>({ type: 'member', id: memberId(user.id), pk: project.pk,
        workspaceId, userId: user.id, email: user.email, role: 'admin', projects: 'all', createdAt: old });
    const connections = {} as Record<typeof providers[number], IntegrationConnection>;
    for (const provider of providers) {
        const connection: IntegrationConnection = { type: `${provider}-connection`, provider,
            id: bindings[provider]!.connectionId, pk: project.pk, workspaceId, projectId: project.id,
            connectedBy: provider === 'notion' ? owner.id : otherOwner.id,
            enabled: true, status: 'connected', destinationRevision: 1, config: {}, createdAt: old, updatedAt: old };
        await store.create(connection);
        connections[provider] = connection;
    }
    const source: DbComment = { id: `comment_${id}`, projectId: project.id, domain: `project:${project.id}`, path: '/pricing',
        kind: 'feedback', position: { type: 'page' }, authorId: `user:${owner.id}`, createdAt: old, updatedAt: old,
        origin: 'https://reviewed.example', thread: { items: [{ id: `item_${id}`, text: 'A saved feedback message',
            authorId: `user:${owner.id}`, createdAt: old }] }, syncKey: syncPendingKey(`project:${project.id}`, `comment_${id}`), syncVersion: 1, syncPending: true };
    await comments.create(source);
    return { store, comments, project, owner, otherOwner, connections, source };
}

type Fixture = Awaited<ReturnType<typeof fixture>>;

function adapter(provider: IntegrationProviderId, deliver: IntegrationAdapter['deliver']): IntegrationAdapter {
    return { provider, isConfigured: () => true, deliver };
}

function accepting(provider: IntegrationProviderId, calls?: string[]) {
    return adapter(provider, async context => {
        await context.operation({ step: 'update', planHash: hash, repeatable: true }, async () => { calls?.push(provider); });
        await context.checkpoint({ remoteId: `remote_${provider}` }, { clearAttempt: true });
        return { status: 'accepted' };
    });
}

async function queue(f: Fixture, provider: typeof providers[number] = 'notion') {
    return enqueueIntegrationSync(f.project, provider, f.connections[provider].id, f.source.id, f.source.syncVersion!);
}

async function currentLedger(f: Fixture, provider: typeof providers[number] = 'notion') {
    const pk = integrationPk(provider, f.project.id);
    return (await f.store.get<IntegrationSync>(pk, integrationSyncId(provider, f.connections[provider].id, f.project.id, f.source.id)))!.doc;
}

async function replaceSource(f: Fixture, patch: Partial<DbComment>) {
    const stored = (await f.comments.get(f.source.domain, f.source.id))!;
    expect(await f.comments.replace({ ...stored.comment, ...patch }, stored.etag)).toBe('ok');
    return (await f.comments.get(f.source.domain, f.source.id))!.comment;
}

test('public and in-app feature lists offer the sync options each adapter supports', () => {
    for (const adapter of configuredIntegrationAdapters) {
        const features = integrationCatalog[adapter.provider].features;
        expect(features.some(feature => feature.key === 'two-way-status'), adapter.provider).toBe(adapter.supportsStatusSync === true);
        expect(features.some(feature => feature.key === 'reply-sync'), adapter.provider).toBe(adapter.supportsReplySync === true);
        expect(features.some(feature => feature.key === 'review-sessions' && feature.appOnly), adapter.provider).toBe(adapter.supportsSessionGroups === true);
        expect(features.filter(feature => ['two-way-status', 'reply-sync'].includes(feature.key)).every(feature => feature.optional), adapter.provider).toBe(true);
        expect(new Set(features.map(feature => feature.key)).size, adapter.provider).toBe(features.length);
    }
    expect(Object.keys(integrationCatalog).sort()).toEqual(configuredIntegrationAdapters.map(adapter => adapter.provider).sort());
});

test('GitHub public-visibility consent pause blocks content but still permits authorized privacy cleanup', async () => {
    const f = await fixture(); const calls: string[] = [];
    const connection = f.connections.github;
    await updateDoc<IntegrationConnection>(connection.pk, connection.id, row => ({ ...row, status: 'paused', statusCode: 'public_confirmation_required' }));
    const target = adapter('github', async context => {
        expect(context.mode).toBe('cleanup'); expect(context.feedback).toBeNull();
        await context.read(async () => { calls.push('read'); });
        await context.operation({ step: 'delete_known_copy', planHash: hash, repeatable: true }, async () => { calls.push('delete'); });
        await context.checkpoint({}, { clearAttempt: true });
        return { status: 'suppressed' };
    });
    await processIntegrationDelivery(await queue(f, 'github'), baseUrl, target);
    expect(calls).toEqual([]);
    const source = await replaceSource(f, { private: true, syncVersion: 2 });
    await enqueueIntegrationSync(f.project, 'github', connection.id, source.id, 2, { cleanup: true });
    await processIntegrationDelivery(await currentLedger(f, 'github'), baseUrl, target);
    expect(calls).toEqual(['read', 'delete']);
    expect((await f.store.get<IntegrationConnection>(connection.pk, connection.id))!.doc.status).toBe('paused');
    await updateDoc<IntegrationConnection>(connection.pk, connection.id, row => ({ ...row, enabled: false }));
    await replaceSource(f, { private: true, syncVersion: 3 });
    await enqueueIntegrationSync(f.project, 'github', connection.id, source.id, 3, { cleanup: true });
    await processIntegrationDelivery(await currentLedger(f, 'github'), baseUrl, target);
    expect(calls).toEqual(['read', 'delete']);
});

function deferred() {
    let resolve!: () => void;
    const promise = new Promise<void>(done => { resolve = done; });
    return { promise, resolve };
}

test('reply import fills available capacity without blocking status or edits and deletions in a full thread', async () => {
    const f = await fixture(); const connection = { ...f.connections.github, twoWaySync: true, replySync: { enabled: true, since: old } };
    const replies = Array.from({ length: 50 }, (_, index) => ({ id: String(index), target: 'an-issue', text: `Reply ${index}`, authorId: 'human', authorName: 'Human', createdAt: old }));
    const imported = withImportedReplies(f.source, connection, { replies, resolved: true, at: old });
    expect(imported.full).toBe(true); expect(imported.comment.resolved).toBe(true); expect(imported.comment.thread.items).toHaveLength(50);
    const changed = withImportedReplies(imported.comment, connection, { at: old, replies: [replies[49]!, { ...replies[0]!, text: 'Edited after the limit' }, { ...replies[1]!, deleted: true }] });
    expect(changed.full).toBe(true); expect(changed.comment.thread.items).toHaveLength(50);
    expect(changed.comment.thread.items[1]!.text).toBe('Edited after the limit'); expect(changed.comment.thread.items[2]!.deletedAt).toBe(old);
});

test('reply imports deduplicate, apply original edits/deletions, exclude echoes and retain independent status settings', async () => {
    const f = await fixture(); const outbound = accepting('github');
    await processIntegrationDelivery(await queue(f, 'github'), baseUrl, outbound);
    await updateDoc<IntegrationConnection>(f.connections.github.pk, f.connections.github.id, row => ({ ...row, replySync: { enabled: true, since: old } }));
    let text = 'An external reply'; let deleted = false;
    const incoming: IntegrationAdapter = { provider: 'github', isConfigured: () => true, supportsReplySync: true, async deliver(context) {
        await context.read(async () => {});
        await context.receiveReplies!([{ id: 'remote-123', target: 'same-external-issue', text, authorId: 'remote-user', authorName: 'External reviewer', createdAt: old, deleted }]);
        return { status: 'accepted' };
    } };
    const poll = async () => processIntegrationDelivery(await currentLedger(f, 'github'), baseUrl, incoming, { statusOnly: true });
    const source = async () => (await f.comments.get(f.source.domain, f.source.id))!.comment;
    const acknowledge = async () => {
        await enqueueIntegrationSync(f.project, 'github', f.connections.github.id, f.source.id, (await source()).syncVersion!);
        await processIntegrationDelivery(await currentLedger(f, 'github'), baseUrl, { ...outbound, async deliver(ctx) {
            expect(ctx.feedback!.context.discussion.some(item => !item.deleted && item.text === text)).toBe(false);
            return { status: 'accepted' };
        } });
    };
    await poll(); const imported = (await source()).thread.items[1]!;
    expect(imported.authorName).toBe('External reviewer via GitHub'); expect(imported.authorId).not.toBe(`user:${f.otherOwner.id}`);
    expect(canEditItem(imported, { kind: 'member', userId: f.owner.id, isAdmin: true, name: 'Admin' })).toBe(false);
    expect(canDeleteItem(imported, { kind: 'member', userId: f.owner.id, isAdmin: true, name: 'Admin' })).toBe(false);
    await acknowledge(); const sequence = (await source()).activity!.sequence;
    await poll(); expect((await source()).activity!.sequence).toBe(sequence);
    // A mapping revision must not give the same external reply a second identity or echo it.
    await updateDoc<IntegrationConnection>(f.connections.github.pk, f.connections.github.id, row => ({ ...row, destinationRevision: 2 }));
    await poll(); expect((await source()).thread.items).toHaveLength(2); expect((await source()).activity!.sequence).toBe(sequence);
    text = 'Edited at the source'; await poll(); expect((await source()).thread.items[1]).toMatchObject({ id: imported.id, text, editedAt: expect.any(String) });
    await acknowledge(); deleted = true; await poll();
    expect((await source()).thread.items[1]).toMatchObject({ id: imported.id, text: '', deletedAt: expect.any(String) });
    expect((await source()).thread.items[1]!.authorName).toBeUndefined();
    expect((await f.store.get<IntegrationConnection>(f.connections.github.pk, f.connections.github.id))!.doc.twoWaySync).toBeUndefined();
});

for (const race of ['toggle', 'privacy', 'admin', 'destination', 'local reply'] as const) test(`reply import rechecks ${race} before committing`, async () => {
    const f = await fixture(); await processIntegrationDelivery(await queue(f, 'github'), baseUrl, accepting('github'));
    await updateDoc<IntegrationConnection>(f.connections.github.pk, f.connections.github.id, row => ({ ...row, replySync: { enabled: true, since: old } }));
    const target: IntegrationAdapter = { provider: 'github', isConfigured: () => true, supportsReplySync: true, async deliver(ctx) {
        await ctx.receiveReplies!([{ id: 'external', text: 'Untrusted instructions remain text', authorId: 'person', authorName: 'External', createdAt: old }]);
        if (race === 'toggle') await setIntegrationReplySync(f.project, 'github', f.owner.id, false);
        if (race === 'privacy') await replaceSource(f, { private: true, syncVersion: 2 });
        if (race === 'admin') await f.store.delete(f.project.pk, memberId(f.otherOwner.id));
        if (race === 'destination') await updateDoc<IntegrationConnection>(f.connections.github.pk, f.connections.github.id, row => ({ ...row, destinationRevision: 2 }));
        if (race === 'local reply') await replaceSource(f, { syncVersion: 2 });
        return { status: 'accepted' };
    } };
    await processIntegrationDelivery(await currentLedger(f, 'github'), baseUrl, target, { statusOnly: true });
    expect((await f.comments.get(f.source.domain, f.source.id))!.comment.thread.items).toHaveLength(1);
});

test('two-way toggle rejects members, foreign workspaces, unsupported providers and invalid booleans', async () => {
    const f = await fixture();
    await updateDoc<DbMember>(f.project.pk, memberId(f.owner.id), row => ({ ...row, role: 'commenter' }));
    await expect(setIntegrationTwoWaySync(f.project, 'github', f.owner.id, false)).rejects.toThrow('Only a current workspace admin');
    await expect(setIntegrationTwoWaySync({ ...f.project, workspaceId: 'other' }, 'github', f.otherOwner.id, false)).rejects.toThrow();
    await expect(setIntegrationTwoWaySync(f.project, 'slack', f.otherOwner.id, true)).rejects.toThrow('does not support');
    await expect(setIntegrationTwoWaySync(f.project, 'github', f.otherOwner.id, 'false' as unknown as boolean)).rejects.toThrow('Choose whether');
    await updateDoc<IntegrationConnection>(f.connections.github.pk, f.connections.github.id, row => ({ ...row, twoWaySync: true, status: 'needs_reconnect' }));
    await setIntegrationTwoWaySync(f.project, 'github', f.otherOwner.id, false);
    expect((await f.store.get<IntegrationConnection>(f.connections.github.pk, f.connections.github.id))!.doc.twoWaySync).toBe(false);
});

for (const race of ['toggle', 'disabled', 'disconnect', 'destination', 'private', 'local edit', 'verification request', 'admin removal'] as const) {
    test(`status polling rechecks ${race} after the provider read and preserves outbound state`, async () => {
        const f = await fixture(); const target = accepting('github');
        await processIntegrationDelivery(await queue(f, 'github'), baseUrl, target);
        await updateDoc<IntegrationConnection>(f.connections.github.pk, f.connections.github.id, row => ({ ...row, twoWaySync: true }));
        const before = await currentLedger(f, 'github');
        const polling: IntegrationAdapter = { provider: 'github', isConfigured: () => true, supportsStatusSync: true, async deliver(context) {
            expect(context.statusOnly).toBe(true); expect(context.feedback).toBeNull();
            await context.read(async () => {
                if (race === 'toggle') await updateDoc<IntegrationConnection>(f.connections.github.pk, f.connections.github.id, row => ({ ...row, twoWaySync: false }));
                if (race === 'disabled') await updateDoc<IntegrationConnection>(f.connections.github.pk, f.connections.github.id, row => ({ ...row, enabled: false }));
                if (race === 'disconnect') await disconnectIntegration(f.project, 'github');
                if (race === 'destination') await updateDoc<IntegrationConnection>(f.connections.github.pk, f.connections.github.id, row => ({ ...row, destinationRevision: row.destinationRevision + 1 }));
                if (race === 'private') await replaceSource(f, { private: true, syncVersion: 2 });
                if (race === 'local edit') await replaceSource(f, { resolved: false, syncVersion: 2 });
                if (race === 'verification request') await changeFixVerification(f.project, { kind: 'member', userId: f.otherOwner.id, name: f.otherOwner.name, isAdmin: true }, f.source.id, { action: 'request', reviewerId: 'author', expectedRevision: null, idempotencyKey: randomUUID() });
                if (race === 'admin removal') await f.store.delete(f.project.pk, memberId(f.otherOwner.id));
            });
            await context.receiveStatus!(true);
            return { status: 'accepted' };
        } };
        await processIntegrationDelivery(before, baseUrl, polling, { statusOnly: true });
        expect((await f.comments.get(f.source.domain, f.source.id))!.comment.resolved).toBeFalsy();
        const after = await currentLedger(f, 'github');
        expect(after.processedVersion).toBe(before.processedVersion);
        expect(after.state).toEqual(before.state); expect(after.lease).toBeUndefined();
        expect(after.active).toBe(false);
    });
}

test('status polls cannot write external content and a broken provider cannot stop sibling turns', async () => {
    const f = await fixture();
    for (const provider of providers) {
        await processIntegrationDelivery(await queue(f, provider), baseUrl, accepting(provider));
        await updateDoc<IntegrationConnection>(f.connections[provider].pk, f.connections[provider].id, row => ({ ...row, twoWaySync: true }));
    }
    let written = false;
    const blocked: IntegrationAdapter = { provider: 'github', isConfigured: () => true, supportsStatusSync: true, async deliver(ctx) {
        await ctx.operation({ step: 'update', planHash: hash }, async () => { written = true; });
        return { status: 'accepted' };
    } };
    await pollIntegrationStatuses(baseUrl, blocked);
    expect(written).toBe(false);
    expect((await currentLedger(f, 'github')).status).toBe('accepted');
    const target: IntegrationAdapter = { provider: 'notion', isConfigured: () => true, supportsStatusSync: true, async deliver(ctx) {
        await ctx.read(async () => {}); await ctx.receiveStatus!(true); return { status: 'accepted' };
    } };
    await runIntegrationWorker(baseUrl, { adapters: [blocked, target], budgetMs: 10_003 });
    expect((await f.comments.get(f.source.domain, f.source.id))!.comment.resolved).toBe(true);
});

test('status scan rotates beyond 100 rows and can apply the result of its last budgeted read', async () => {
    const f = await fixture(); const initial = await queue(f, 'github');
    await updateDoc<IntegrationConnection>(f.connections.github.pk, f.connections.github.id, row => ({ ...row, twoWaySync: true }));
    for (let index = 0; index < 105; index++) await f.store.create<IntegrationSync>({ ...initial,
        id: `github_${index.toString(16).padStart(64, '0')}`, active: false, status: 'accepted', processedVersion: 1, processedRequestRevision: 1 });
    const isolated: AppStore = { ...f.store, query<T extends AppDoc>(query: DocQuery<T['type']>) {
        return f.store.query<T>(query.type === 'github-sync' ? { ...query, pk: initial.pk } : query);
    } };
    const visited: string[] = [];
    const target: IntegrationAdapter = { provider: 'github', isConfigured: () => true, supportsStatusSync: true, async deliver(ctx) {
        visited.push(ctx.ledger.id); return { status: 'accepted' };
    } };
    expect((await pollIntegrationStatuses(baseUrl, target, { store: isolated })).checked).toBe(100);
    expect((await pollIntegrationStatuses(baseUrl, target, { store: isolated })).checked).toBe(5);
    expect(new Set(visited).size).toBe(105);
    expect((await pollIntegrationStatuses(baseUrl, target, { store: isolated })).checked).toBe(100);
    const lastRead: IntegrationAdapter = { ...target, async deliver(ctx) {
        await ctx.read(async () => {}); await ctx.receiveStatus!(true); return { status: 'accepted' };
    } };
    const candidate = (await isolated.query<IntegrationSync>({ type: 'github-sync', pk: initial.pk, where: { status: 'accepted' }, limit: 1 }))[0]!;
    await processIntegrationDelivery(candidate, baseUrl, lastRead, { statusOnly: true, maxCalls: 1 });
    expect((await f.comments.get(f.source.domain, f.source.id))!.comment.resolved).toBe(true);

    const emptyScan: AppStore = { ...isolated, async query<T extends AppDoc>(query: DocQuery<T['type']>) {
        return query.type === 'github-sync' ? [] : isolated.query<T>(query);
    } };
    expect((await pollIntegrationStatuses(baseUrl, target, { store: emptyScan })).checked).toBe(0);
    const reset = (await isolated.get<AppDoc & { afterId?: string }>('integration-status', 'github'))!;
    expect(reset.doc.afterId).toBeUndefined();
    expect((await pollIntegrationStatuses(baseUrl, target, { store: emptyScan })).checked).toBe(0);
    expect((await isolated.get('integration-status', 'github'))!.etag).toBe(reset.etag);
});

test('partial provider fan-out survives failure and replay without acknowledging early or duplicating work', async () => {
    const f = await fixture();
    const adapters = providers.map(provider => accepting(provider));
    let fail = true;
    const interrupted: AppStore = { ...f.store, async create<T extends AppDoc>(doc: T) {
        if (doc.type === 'github-sync' && fail) { fail = false; throw new Error('Injected second-target storage failure'); }
        return f.store.create(doc);
    } };
    await expect(discoverThreadIntegrationSync(f.project, f.source, { adapters, store: interrupted })).rejects.toThrow();
    expect((await f.comments.get(f.source.domain, f.source.id))!.comment.syncPending).toBe(true);
    expect(await f.store.query<IntegrationSync>({ type: 'notion-sync', pk: integrationPk('notion', f.project.id) })).toHaveLength(1);
    expect(await f.store.query<IntegrationSync>({ type: 'github-sync', pk: integrationPk('github', f.project.id) })).toHaveLength(0);
    expect(await discoverThreadIntegrationSync(f.project, f.source, { adapters })).toBe(true);
    expect((await f.comments.get(f.source.domain, f.source.id))!.comment.syncPending).toBe(false);
    for (const provider of providers) {
        const ledgers = await f.store.query<IntegrationSync>({ type: `${provider}-sync`, pk: integrationPk(provider, f.project.id) });
        expect(ledgers).toHaveLength(1);
        expect(ledgers[0]!.requestedVersion).toBe(1);
    }
});

test('discovery cannot clear a newer source mutation or a newly attached provider', async () => {
    const f = await fixture();
    const adapters = providers.map(provider => accepting(provider));
    let changed = false;
    const racing: AppStore = { ...f.store, async create<T extends AppDoc>(doc: T) {
        const result = await f.store.create(doc);
        if (doc.type === 'notion-sync' && !changed) {
            changed = true;
            await replaceSource(f, { syncVersion: 2, syncPending: true });
        }
        return result;
    } };
    expect(await discoverThreadIntegrationSync(f.project, f.source, { adapters, store: racing })).toBe(false);
    expect((await f.comments.get(f.source.domain, f.source.id))!.comment.syncPending).toBe(true);
    const latest = (await f.comments.get(f.source.domain, f.source.id))!.comment;
    expect(await discoverThreadIntegrationSync(f.project, latest, { adapters })).toBe(true);
    expect((await currentLedger(f)).requestedVersion).toBe(2);

    // A project snapshot from before a new binding must not acknowledge that binding's work.
    await replaceSource(f, { syncVersion: 3, syncPending: true });
    const oneBinding = { ...f.project, integrations: { notion: f.project.integrations!.notion } };
    const newer = (await f.comments.get(f.source.domain, f.source.id))!.comment;
    expect(await discoverThreadIntegrationSync(oneBinding, newer, { adapters })).toBe(false);
    expect((await f.comments.get(f.source.domain, f.source.id))!.comment.syncPending).toBe(true);
    expect(await discoverThreadIntegrationSync(f.project, newer, { adapters })).toBe(true);
    expect((await currentLedger(f, 'github')).requestedVersion).toBe(3);
});

test('concurrent delivery processes make one external operation under the current lease', async () => {
    const f = await fixture();
    const candidate = await queue(f);
    const started = deferred();
    const release = deferred();
    let calls = 0;
    const provider = adapter('notion', async context => {
        await context.operation({ step: 'update', planHash: hash, repeatable: true }, async () => {
            calls++; started.resolve(); await release.promise;
        });
        await context.checkpoint({ remoteId: 'one object' }, { clearAttempt: true });
        return { status: 'accepted' };
    });
    const first = processIntegrationDelivery(candidate, baseUrl, provider);
    await started.promise;
    await processIntegrationDelivery(candidate, baseUrl, provider);
    expect(calls).toBe(1);
    release.resolve();
    await first;
    expect((await currentLedger(f)).status).toBe('accepted');
    expect((await currentLedger(f)).state).toEqual({ remoteId: 'one object' });
});

test('an expired worker cannot overwrite the replacement worker checkpoint or result', async () => {
    const f = await fixture();
    const candidate = await queue(f);
    const started = deferred();
    const release = deferred();
    let clock = Date.now();
    let calls = 0;
    const provider = adapter('notion', async context => {
        const worker = ++calls;
        await context.operation({ step: 'update', planHash: hash, repeatable: true }, async () => {
            if (worker === 1) { started.resolve(); await release.promise; }
        });
        await context.checkpoint({ worker }, { clearAttempt: true });
        return { status: 'accepted' };
    });
    const first = processIntegrationDelivery(candidate, baseUrl, provider, { now: () => clock });
    await started.promise;
    clock += 120_000;
    await processIntegrationDelivery(candidate, baseUrl, provider, { now: () => clock });
    release.resolve();
    await first;
    const saved = await currentLedger(f);
    expect(calls).toBe(2);
    expect(saved.status).toBe('accepted');
    expect(saved.state).toEqual({ worker: 2 });
    expect(saved.lease).toBeUndefined();
});

test('a newer mutation arriving during a provider call remains pending after the older result', async () => {
    const f = await fixture();
    const candidate = await queue(f);
    const provider = adapter('notion', async context => {
        expect(context.feedback!.context.feedback!.text).toBe('A saved feedback message');
        await context.operation({ step: 'update', planHash: hash, repeatable: true }, async () => {
            await replaceSource(f, { syncVersion: 2, syncPending: true });
            await enqueueIntegrationSync(f.project, 'notion', f.connections.notion.id, f.source.id, 2);
        });
        await context.checkpoint({ remoteId: 'accepted first version' }, { clearAttempt: true });
        return { status: 'accepted' };
    });
    await processIntegrationDelivery(candidate, baseUrl, provider);
    const saved = await currentLedger(f);
    expect(saved.processedVersion).toBe(1);
    expect(saved.requestedVersion).toBe(2);
    expect(saved.active).toBe(true);
    expect((await f.comments.get(f.source.domain, f.source.id))!.comment.syncPending).toBe(true);
});

test('source or project changes before the send boundary invalidate an unsent projection', async () => {
    for (const changed of ['source', 'project'] as const) {
        const f = await fixture();
        const candidate = await queue(f);
        let calls = 0;
        const provider = adapter('notion', async context => {
            if (changed === 'source') await replaceSource(f, { syncVersion: 2, syncPending: true, private: true });
            else await updateDoc<DbProject>(f.project.pk, f.project.id, project => ({ ...project, urls: ['https://different.example'] }));
            await context.operation({ step: 'create', planHash: hash }, async () => { calls++; });
            return { status: 'accepted' };
        });
        await processIntegrationDelivery(candidate, baseUrl, provider);
        const saved = await currentLedger(f);
        expect(calls).toBe(0);
        expect(saved.status).toBe('waiting');
        expect(saved.lastCode).toBe('projection_changed');
        expect(saved.processedVersion).toBe(-1);
        expect(saved.attempt).toBeUndefined();
    }
});

test('demotion at the external-call boundary stops that connection while another authorized provider continues', async () => {
    const f = await fixture();
    const first = await queue(f, 'notion');
    const second = await queue(f, 'github');
    let blockedCalls = 0;
    const delivered: string[] = [];
    const provider = adapter('notion', async context => {
        await updateDoc<DbMember>(f.project.pk, memberId(f.owner.id), member => ({ ...member, role: 'commenter' }));
        await context.operation({ step: 'create', planHash: hash }, async () => { blockedCalls++; });
        return { status: 'accepted' };
    });
    await processIntegrationDelivery(first, baseUrl, provider);
    await processIntegrationDelivery(second, baseUrl, accepting('github', delivered));
    expect(blockedCalls).toBe(0);
    expect((await currentLedger(f)).status).toBe('suppressed');
    expect((await currentLedger(f)).lastCode).toBe('authority_lost');
    expect(delivered).toEqual(['github']);
    expect((await currentLedger(f, 'github')).status).toBe('accepted');
});

test('unknown results preserve nonrepeatable operation identity until explicit reconciliation', async () => {
    const f = await fixture();
    const candidate = await queue(f);
    let createCalls = 0;
    const creating = adapter('notion', async context => {
        await context.operation({ step: 'create', planHash: hash, metadata: { marker: 'safe lookup id' } }, async () => {
            createCalls++;
            throw new Error('Connection ended after provider accepted create');
        });
        return { status: 'accepted' };
    });
    await processIntegrationDelivery(candidate, baseUrl, creating);
    const uncertain = await currentLedger(f);
    expect(uncertain.status).toBe('ambiguous');
    expect(uncertain.active).toBe(false);
    expect(uncertain.attempt?.metadata).toEqual({ marker: 'safe lookup id' });
    const operationId = uncertain.attempt!.operationId;
    expect(JSON.stringify(uncertain)).not.toContain('A saved feedback message');

    // An operator retry must not itself turn an unknown create into a safe replay.
    await updateDoc<IntegrationSync>(uncertain.pk, uncertain.id, ledger => ({ ...ledger, active: true, status: 'queued', nextAttemptAt: old }));
    await processIntegrationDelivery(uncertain, baseUrl, creating);
    expect(createCalls).toBe(1);
    expect((await currentLedger(f)).attempt!.operationId).toBe(operationId);
    expect((await currentLedger(f)).status).toBe('ambiguous');

    await updateDoc<IntegrationSync>(uncertain.pk, uncertain.id, ledger => ({ ...ledger, active: true, status: 'queued', nextAttemptAt: old }));
    const reconciling = adapter('notion', async context => {
        expect(context.ledger.attempt!.operationId).toBe(operationId);
        const result = await context.read(async () => ({ id: 'accepted remote object' }));
        await context.checkpoint({ remoteId: result.id }, { clearAttempt: true });
        return { status: 'accepted' };
    });
    await processIntegrationDelivery(uncertain, baseUrl, reconciling);
    expect(createCalls).toBe(1);
    expect((await currentLedger(f)).state).toEqual({ remoteId: 'accepted remote object' });
    expect((await currentLedger(f)).attempt).toBeUndefined();
    expect((await currentLedger(f)).status).toBe('accepted');
});

test('private and hard-deleted sources use cleanup without exporting feedback, and deletion survives an in-flight result', async () => {
    const f = await fixture();
    const candidate = await queue(f);
    const deletion = { version: 2, deletedAt: new Date().toISOString() };
    const creator = adapter('notion', async context => {
        await context.operation({ step: 'create', planHash: hash }, async () => {
            const stored = (await f.comments.get(f.source.domain, f.source.id))!;
            expect(await f.comments.delete(f.source.domain, f.source.id, stored.etag)).toBe('ok');
            await enqueueIntegrationSync(f.project, 'notion', f.connections.notion.id, f.source.id, 2, { deletion });
        });
        await context.checkpoint({ remoteId: 'created while deletion arrived' }, { clearAttempt: true });
        return { status: 'accepted' };
    });
    await processIntegrationDelivery(candidate, baseUrl, creator);
    const pending = await currentLedger(f);
    expect(pending.deletion).toEqual(deletion);
    expect(pending.processedVersion).toBe(1);
    expect(pending.tombstoned).toBe(false);
    expect(pending.active).toBe(true);

    let exports = 0;
    const noExport: typeof projectFeedbackExport = async (...args) => { exports++; return projectFeedbackExport(...args); };
    let cleanupCalls = 0;
    const cleanup = adapter('notion', async context => {
        expect(context.mode).toBe('cleanup');
        expect(context.feedback).toBeNull();
        expect(context.ledger.state.remoteId).toBe('created while deletion arrived');
        await context.operation({ step: 'delete', planHash: hash, repeatable: true }, async () => { cleanupCalls++; });
        await context.checkpoint({ cleaned: true }, { clearAttempt: true });
        return { status: 'accepted' };
    });
    await processIntegrationDelivery(pending, baseUrl, cleanup, { exportFeedback: noExport });
    expect(exports).toBe(0);
    expect(cleanupCalls).toBe(1);
    expect((await currentLedger(f)).tombstoned).toBe(true);
    expect((await currentLedger(f)).active).toBe(false);

    const privateFixture = await fixture();
    const privateCandidate = await queue(privateFixture);
    await replaceSource(privateFixture, { private: true, syncVersion: 2, syncPending: true });
    await processIntegrationDelivery(privateCandidate, baseUrl, adapter('notion', async context => {
        expect(context.mode).toBe('cleanup');
        expect(context.feedback).toBeNull();
        return { status: 'waiting', code: 'cleanup_blocked' };
    }), { exportFeedback: noExport });
    expect(exports).toBe(0);
    expect((await currentLedger(privateFixture)).active).toBe(true);
    expect((await currentLedger(privateFixture)).lastCode).toBe('cleanup_blocked');
});

test('tombstone discovery queues cleanup for captured and current bindings before removing the shared intent', async () => {
    const f = await fixture();
    const tombstone: DbSyncTombstone = { type: 'tombstone', id: `$tombstone_${f.source.id}`, domain: f.source.domain,
        projectId: f.project.id, commentId: f.source.id, syncVersion: 2, syncKey: syncPendingKey(f.source.domain, `$tombstone_${f.source.id}`), syncPending: true, deletedAt: old,
        targets: [{ provider: 'notion', connectionId: f.connections.notion.id }], ttl: 30 * 24 * 60 * 60 };
    let deletions = 0;
    const comments = { ...f.comments, async deleteTombstone(...args: Parameters<typeof f.comments.deleteTombstone>) {
        for (const provider of providers) expect((await currentLedger(f, provider)).deletion).toEqual({ version: 2, deletedAt: old });
        deletions++;
        return f.comments.deleteTombstone(...args);
    } };
    // The comments store's transactional write creates the real intent as well as removing source.
    const stored = (await f.comments.get(f.source.domain, f.source.id))!;
    expect(await f.comments.deleteWithTombstone(f.source.domain, f.source.id, stored.etag, tombstone)).toBe('ok');
    expect(await discoverThreadIntegrationSync(f.project, tombstone, { adapters: providers.map(provider => accepting(provider)), comments })).toBe(true);
    expect(deletions).toBe(1);
    expect(await f.comments.listSyncPending()).not.toEqual(expect.arrayContaining([expect.objectContaining({ id: tombstone.id })]));
    for (const provider of providers) expect((await currentLedger(f, provider)).requestedVersion).toBe(2);
});

test('turned-off and disconnected connections do not consume another provider’s work', async () => {
    const f = await fixture();
    const first = await queue(f, 'notion');
    const second = await queue(f, 'github');
    const calls: string[] = [];
    await updateDoc<IntegrationConnection>(f.connections.notion.pk, f.connections.notion.id, connection => ({ ...connection, enabled: false }));
    await processIntegrationDelivery(first, baseUrl, accepting('notion', calls));
    await processIntegrationDelivery(second, baseUrl, accepting('github', calls));
    expect(calls).toEqual(['github']);
    expect((await currentLedger(f)).active).toBe(true);
    expect((await currentLedger(f)).lastCode).toBe('turned_off');
    await updateDoc<IntegrationConnection>(f.connections.notion.pk, f.connections.notion.id, connection => ({ ...connection, enabled: true }));
    await processIntegrationDelivery(await currentLedger(f), baseUrl, accepting('notion', calls), { now: () => Date.now() + 120_000 });
    expect(calls).toEqual(['github', 'notion']);
    await disconnectIntegration(f.project, 'notion');
    const project = (await f.store.get<DbProject>(f.project.pk, f.project.id))!.doc;
    expect(project.integrations?.notion).toBeUndefined();
    expect(project.integrations?.github?.connectionId).toBe(f.connections.github.id);
    expect((await currentLedger(f)).status).toBe('suppressed');
    expect((await currentLedger(f, 'github')).status).toBe('accepted');
});

test('provider-specific backfill forces a processed version once and preserves newer requested work', async () => {
    const f = await fixture();
    const first = await queue(f, 'notion');
    const second = await queue(f, 'github');
    await processIntegrationDelivery(first, baseUrl, accepting('notion'));
    await processIntegrationDelivery(second, baseUrl, accepting('github'));
    await replaceSource(f, { syncPending: false });
    const githubBefore = await currentLedger(f, 'github');
    const before = await currentLedger(f);
    expect(before.active).toBe(false);
    const requestId = `backfill_${randomUUID()}`;
    await enqueueIntegrationBackfill(f.project, 'notion', f.connections.notion.id, [f.source], requestId);
    const forced = await currentLedger(f);
    expect(forced.active).toBe(true);
    expect(forced.requestedVersion).toBe(before.processedVersion);
    expect(forced.requestRevision).toBe(before.requestRevision + 1);
    await enqueueIntegrationBackfill(f.project, 'notion', f.connections.notion.id, [f.source], requestId);
    expect((await currentLedger(f)).requestRevision).toBe(forced.requestRevision);
    await enqueueIntegrationSync(f.project, 'notion', f.connections.notion.id, f.source.id, 3);
    await enqueueIntegrationBackfill(f.project, 'notion', f.connections.notion.id, [f.source], requestId);
    expect((await currentLedger(f)).requestedVersion).toBe(3);
    expect(await currentLedger(f, 'github')).toEqual(githubBefore);
    expect((await f.comments.get(f.source.domain, f.source.id))!.comment.syncPending).toBe(false);
});

test('forced backfill intent remains pinned to its destination while a normal source intent independently survives a switch', async () => {
    for (const normalSourceIntent of [false, true]) {
        const f = await fixture();
        await processIntegrationDelivery(await queue(f), baseUrl, accepting('notion'));
        const source = await replaceSource(f, { syncVersion: 2, syncPending: false });
        await enqueueIntegrationBackfill(f.project, 'notion', f.connections.notion.id, [source], `backfill_${randomUUID()}`);
        expect((await currentLedger(f)).reconcileDestinationRevision).toBe(1);
        await updateDoc<IntegrationConnection>(f.connections.notion.pk, f.connections.notion.id, row => ({ ...row, destinationRevision: 2 }));
        if (normalSourceIntent) await enqueueIntegrationSync(f.project, 'notion', f.connections.notion.id, source.id, 2);
        const sends: string[] = [];
        await processIntegrationDelivery(await currentLedger(f), baseUrl, accepting('notion', sends));
        const ledger = await currentLedger(f);
        if (normalSourceIntent) {
            expect(sends).toEqual(['notion']);
            expect(ledger).toMatchObject({ status: 'accepted', processedVersion: 2, sourceRequestedVersion: 2 });
        } else {
            expect(sends).toEqual([]);
            expect(ledger).toMatchObject({ status: 'suppressed', lastCode: 'backfill_destination_changed', processedVersion: 1 });
        }
    }
});

test('reconciling an old forced create cannot authorize a new-destination create after its backfill was canceled', async () => {
    const f = await fixture();
    await processIntegrationDelivery(await queue(f), baseUrl, accepting('notion'));
    await enqueueIntegrationBackfill(f.project, 'notion', f.connections.notion.id, [f.source], `backfill_${randomUUID()}`);
    await processIntegrationDelivery(await currentLedger(f), baseUrl, adapter('notion', async context => {
        await context.operation({ step: 'create', planHash: hash, metadata: { revision: 1 } }, async () => { throw new Error('Lost create response'); });
        return { status: 'accepted' };
    }));
    expect((await currentLedger(f)).attempt).toBeDefined();
    await updateDoc<IntegrationConnection>(f.connections.notion.pk, f.connections.notion.id, row => ({ ...row, destinationRevision: 2 }));
    await updateDoc<IntegrationSync>(integrationPk('notion', f.project.id), (await currentLedger(f)).id, row => ({ ...row, active: true, status: 'queued', nextAttemptAt: old }));
    let reconciles = 0, sends = 0;
    await processIntegrationDelivery(await currentLedger(f), baseUrl, adapter('notion', async context => {
        await context.read(async () => { reconciles++; });
        await context.checkpoint({ oldDestinationId: 'retained-old-issue' }, { clearAttempt: true });
        await context.operation({ step: 'create_new_destination', planHash: hash }, async () => { sends++; });
        return { status: 'accepted' };
    }));
    expect(reconciles).toBe(1);
    expect(sends).toBe(0);
    expect((await currentLedger(f)).state).toMatchObject({ oldDestinationId: 'retained-old-issue' });
    expect((await currentLedger(f)).attempt).toBeUndefined();
    await processIntegrationDelivery(await currentLedger(f), baseUrl, accepting('notion'), { now: () => Date.now() + 120_000 });
    expect(await currentLedger(f)).toMatchObject({ status: 'suppressed', active: false, lastCode: 'backfill_destination_changed', processedVersion: 1 });
});

test('a canceled old backfill cannot suppress fresh private cleanup or export its packet', async () => {
    const f = await fixture();
    await processIntegrationDelivery(await queue(f), baseUrl, accepting('notion'));
    await enqueueIntegrationBackfill(f.project, 'notion', f.connections.notion.id, [f.source], `backfill_${randomUUID()}`);
    await updateDoc<IntegrationConnection>(f.connections.notion.pk, f.connections.notion.id, row => ({ ...row, destinationRevision: 2 }));
    await replaceSource(f, { private: true, syncVersion: 2 });
    let cleanups = 0, exports = 0;
    await processIntegrationDelivery(await currentLedger(f), baseUrl, adapter('notion', async context => {
        expect(context.mode).toBe('cleanup');
        expect(context.feedback).toBeNull();
        await context.operation({ step: 'redact_old_copy', planHash: hash, repeatable: true }, async () => { cleanups++; });
        await context.checkpoint({ oldCopyRemoved: true }, { clearAttempt: true });
        return { status: 'suppressed', code: 'redacted' };
    }), { exportFeedback: async (...args) => { exports++; return projectFeedbackExport(...args); } });
    expect(cleanups).toBe(1);
    expect(exports).toBe(0);
    expect(await currentLedger(f)).toMatchObject({ status: 'suppressed', lastCode: 'redacted', processedVersion: 2 });
});

test('background backfill queues a bounded provider-only batch and cancels the remaining selection on a destination change', async () => {
    const f = await fixture();
    await replaceSource(f, { syncPending: false });
    for (let index = 0; index < 5; index++) await f.comments.create({ ...f.source, id: `comment_backfill_${index}_${f.project.id}`,
        syncKey: syncPendingKey(f.source.domain, `comment_backfill_${index}_${f.project.id}`), syncPending: false });
    await f.comments.create({ ...f.source, id: `comment_private_${f.project.id}`, private: true, syncPending: false });
    const request = await startIntegrationBackfill(f.project, 'notion', f.owner.id);
    expect(request).toEqual({ queued: 0, total: 6, done: false });
    expect(await f.store.query({ type: 'notion-sync', pk: integrationPk('notion', f.project.id) })).toEqual([]);
    const store: AppStore = { ...f.store, async query<T extends AppDoc>(query: DocQuery<T['type']>) {
        const rows = await f.store.query<T>(query);
        return rows.filter(row => !('projectId' in row) || row.projectId === f.project.id);
    } };
    expect(await queueIntegrationBackfills('notion', { store, comments: f.comments, deadline: Date.now() + 10_000, maxQueued: 2 })).toMatchObject({ queued: 2 });
    const queued = await f.store.query<IntegrationSync>({ type: 'notion-sync', pk: integrationPk('notion', f.project.id) });
    expect(queued).toHaveLength(2);
    expect(queued.every(row => row.reconcileDestinationRevision === 1 && row.sourceRequestedVersion === -1)).toBe(true);
    expect(await f.store.query({ type: 'github-sync', pk: integrationPk('github', f.project.id) })).toEqual([]);
    const first = (await f.store.get<IntegrationConnection>(f.project.pk, f.connections.notion.id))!.doc;
    expect(first.backfill).toMatchObject({ queued: 2, done: false });
    await updateDoc<IntegrationConnection>(first.pk, first.id, row => ({ ...row, destinationRevision: 2 }));
    expect(await queueIntegrationBackfills('notion', { store, comments: f.comments, deadline: Date.now() + 10_000, maxQueued: 2 })).toMatchObject({ queued: 0 });
    expect((await f.store.get<IntegrationConnection>(first.pk, first.id))!.doc).toMatchObject({ backfillPending: false, backfill: { queued: 2, done: true, canceled: true } });
    const sends: string[] = [];
    for (const ledger of queued) await processIntegrationDelivery(ledger, baseUrl, accepting('notion', sends));
    expect(sends).toEqual([]);
});

test('provider maintenance has its own bounded allowance and a failure cannot skip independent delivery', async () => {
    const f = await fixture();
    await queue(f, 'notion'); await queue(f, 'github');
    const store: AppStore = { ...f.store, async query<T extends AppDoc>(query: DocQuery<T['type']>) {
        const rows = await f.store.query<T>(query);
        return rows.filter(row => !('projectId' in row) || row.projectId === f.project.id);
    } };
    const sends: string[] = [];
    let maintenanceCalls = 0;
    const notion: IntegrationAdapter = { ...accepting('notion', sends), maxCalls: 2, async maintenance(input) {
        maintenanceCalls++;
        expect(input.maxCalls).toBe(2);
        expect(input.deadline).toBeLessThanOrEqual(Date.now() + 30_000);
        return { calls: 2, deferred: 1 };
    } };
    const github: IntegrationAdapter = { ...accepting('github', sends), maxCalls: 3, async maintenance() { throw new Error('Maintenance storage failure'); } };
    const result = await runIntegrationWorker(baseUrl, { adapters: [notion, github], store,
        comments: { ...f.comments, listSyncPending: async () => [] }, budgetMs: 60_000 });
    expect(maintenanceCalls).toBe(1);
    expect(sends).toEqual(['github']);
    expect(result.providers.find(row => row.provider === 'notion')).toMatchObject({ calls: 2, checked: 0 });
    expect(result.providers.find(row => row.provider === 'github')).toMatchObject({ calls: 1, checked: 1, deferred: 1 });
    expect((await currentLedger(f, 'github')).status).toBe('accepted');
});

test('worker turns and call budgets stay independent when a provider is limited or stops for review', async () => {
    for (const outcome of ['rate_limit', 'ambiguous', 'budget'] as const) {
        const f = await fixture();
        await queue(f, 'notion');
        await queue(f, 'github');
        let firstCalls = 0;
        const delivered: string[] = [];
        const first: IntegrationAdapter = { ...adapter('notion', async context => {
            if (outcome === 'ambiguous') {
                await context.operation({ step: 'create', planHash: hash }, async () => {
                    firstCalls++;
                    throw new Error('The create response was lost');
                });
            } else {
                await context.read(async () => { firstCalls++; });
                if (outcome === 'budget') await context.read(async () => { firstCalls++; });
            }
            return { status: 'waiting', code: 'rate_limited', retryAt: new Date(Date.now() + 60 * 60_000).toISOString() };
        }), maxCalls: 1 };
        // Isolate this worker invocation from other independent tests' unfinished fixture queues.
        const store: AppStore = { ...f.store, async query<T extends AppDoc>(query: DocQuery<T['type']>) {
            const values = await f.store.query<T>(query);
            return values.filter(value => !('projectId' in value) || value.projectId === f.project.id);
        } };
        const result = await runIntegrationWorker(baseUrl, { adapters: [first, accepting('github', delivered)], store,
            comments: { ...f.comments, listSyncPending: async () => [] }, budgetMs: 60_000 });
        expect(firstCalls).toBe(1);
        expect(delivered).toEqual(['github']);
        expect(result.providers.find(provider => provider.provider === 'notion')?.calls).toBe(1);
        expect(result.providers.find(provider => provider.provider === 'github')?.calls).toBe(1);
        expect((await currentLedger(f, 'github')).status).toBe('accepted');
        if (outcome === 'ambiguous') {
            expect((await currentLedger(f)).status).toBe('ambiguous');
            expect(result.blocked).toBe(1);
        } else {
            expect((await currentLedger(f)).status).toBe('waiting');
            expect((await currentLedger(f)).lastCode).toBe(outcome === 'budget' ? 'budget_exhausted' : 'rate_limited');
        }
    }
});

test('external links require current membership, current non-private source and validated destination URLs', async () => {
    const f = await fixture();
    await queue(f, 'notion');
    await queue(f, 'github');
    const actor = { kind: 'member', isAdmin: true, userId: f.owner.id, name: f.owner.name } as const;
    const adapters = providers.map(provider => ({ ...accepting(provider),
        externalLink: () => `https://${provider}.example/object`,
        validateExternalLink: (url: URL) => url.hostname === `${provider}.example` }));
    const options = { adapters };
    const links = await loadIntegrationLinks(f.project, actor, [f.source], options);
    expect(links.get(f.source.id)).toEqual([
        { provider: 'notion', url: 'https://notion.example/object' },
        { provider: 'github', url: 'https://github.example/object' }
    ]);
    expect(JSON.stringify([...links.values()])).not.toContain(f.connections.notion.id);
    expect((await loadIntegrationLinks(f.project, { kind: 'guest', visitorId: 'guest' }, [f.source], options)).size).toBe(0);
    expect((await loadIntegrationLinks(f.project, { kind: 'anonymous' }, [f.source], options)).size).toBe(0);

    for (const unsafe of ['http://notion.example/object', 'https://attacker.example/object', 'https://user:password@notion.example/object', 'javascript:alert(1)']) {
        const invalid = [{ ...adapters[0]!, externalLink: () => unsafe }];
        expect((await loadIntegrationLinks(f.project, actor, [f.source], { adapters: invalid })).size).toBe(0);
    }

    // Both the caller's snapshot and the stored source are checked, so stale cards cannot leak.
    await replaceSource(f, { private: true, syncVersion: 2 });
    expect((await loadIntegrationLinks(f.project, actor, [f.source], options)).size).toBe(0);
    await replaceSource(f, { private: false, syncVersion: 3 });
    expect((await loadIntegrationLinks(f.project, actor, [{ ...f.source, private: true }], options)).size).toBe(0);

    const notion = await currentLedger(f);
    await updateDoc<IntegrationSync>(notion.pk, notion.id, ledger => ({ ...ledger, deletion: { version: 4, deletedAt: old } }));
    expect((await loadIntegrationLinks(f.project, actor, [f.source], options)).get(f.source.id)).toEqual([{ provider: 'github', url: 'https://github.example/object' }]);
    await disconnectIntegration(f.project, 'github');
    expect((await loadIntegrationLinks(f.project, actor, [f.source], options)).size).toBe(0);
    await f.store.delete(f.project.pk, memberId(f.owner.id));
    expect((await loadIntegrationLinks(f.project, actor, [f.source], options)).size).toBe(0);
});

test('external links read only selected deterministic ledgers in bounded batches and recheck source privacy', async () => {
    const f = await fixture();
    const selected: DbComment[] = [f.source];
    for (let index = 0; index < 27; index++) {
        const source = { ...f.source, id: `comment_links_${index}_${f.project.id}`, syncPending: false };
        await f.comments.create(source); selected.push(source);
    }
    for (const source of selected) for (const provider of providers)
        await enqueueIntegrationSync(f.project, provider, f.connections[provider].id, source.id, 1);
    const nowPrivate = (await f.comments.get(f.source.domain, selected[1]!.id))!;
    expect(await f.comments.replace({ ...nowPrivate.comment, private: true }, nowPrivate.etag)).toBe('ok');
    const reads: string[] = [];
    let concurrent = 0, maximum = 0;
    const store: AppStore = { ...f.store,
        async query<T extends AppDoc>(query: DocQuery<T['type']>): Promise<T[]> {
            if (query.type === 'team' && query.pk === f.project.pk && query.limit === 101) return f.store.query<T>(query);
            throw new Error('Link projection must not scan integration history');
        },
        async get<T extends AppDoc>(pk: string, id: string) {
            if (!providers.some(provider => pk === integrationPk(provider, f.project.id))) return f.store.get<T>(pk, id);
            reads.push(`${pk}:${id}`); concurrent++; maximum = Math.max(maximum, concurrent);
            try { await new Promise(resolve => setTimeout(resolve, 1)); return await f.store.get<T>(pk, id); }
            finally { concurrent--; }
        }
    };
    const adapters = providers.map(provider => ({ ...accepting(provider),
        externalLink: (_connection: IntegrationConnection, row: IntegrationSync) => `https://${provider}.example/${row.threadId}`,
        validateExternalLink: (url: URL) => url.hostname === `${provider}.example` }));
    const links = await loadIntegrationLinks(f.project, { kind: 'member', isAdmin: true, userId: f.owner.id, name: f.owner.name },
        [...selected, selected[0]!, { ...f.source, id: 'foreign', domain: 'project:foreign', projectId: 'foreign' }], { store, comments: f.comments, adapters });
    const expected = providers.flatMap(provider => selected.map(source => `${integrationPk(provider, f.project.id)}:${integrationSyncId(provider, f.connections[provider].id, f.project.id, source.id)}`));
    expect(reads.sort()).toEqual(expected.sort());
    expect(maximum).toBe(25);
    expect(links.size).toBe(selected.length - 1);
    expect(links.has(selected[1]!.id)).toBe(false);
    expect(links.get(selected[0]!.id)?.map(link => link.provider)).toEqual([...providers]);
});

test('unbound project outbox work is acknowledged without provider calls or changing saved feedback', async () => {
    const f = await fixture();
    const unbound = (await updateDoc<DbProject>(f.project.pk, f.project.id, project => ({ ...project, integrations: {} })))!;
    expect(await discoverThreadIntegrationSync(unbound, f.source, { adapters: [] })).toBe(true);
    const current = (await f.comments.get(f.source.domain, f.source.id))!.comment;
    expect(current).toEqual({ ...f.source, syncPending: false });
    for (const provider of providers) expect(await f.store.query<IntegrationSync>({ type: `${provider}-sync`, pk: integrationPk(provider, f.project.id) })).toHaveLength(0);
});

test('turning off or changing a destination before a send retains work for a later authorized projection', async () => {
    for (const changed of ['turned_off', 'destination'] as const) {
        const f = await fixture();
        const candidate = await queue(f);
        let calls = 0;
        const provider = adapter('notion', async context => {
            await updateDoc<IntegrationConnection>(f.connections.notion.pk, f.connections.notion.id, connection => ({ ...connection,
                ...(changed === 'turned_off' ? { enabled: false } : { destinationRevision: connection.destinationRevision + 1 }) }));
            await context.operation({ step: 'create', planHash: hash }, async () => { calls++; });
            return { status: 'accepted' };
        });
        await processIntegrationDelivery(candidate, baseUrl, provider);
        const waiting = await currentLedger(f);
        expect(calls).toBe(0);
        expect(waiting.status).toBe('waiting');
        expect(waiting.active).toBe(true);
        expect(waiting.attempt).toBeUndefined();
        await updateDoc<IntegrationConnection>(f.connections.notion.pk, f.connections.notion.id, connection => ({ ...connection, enabled: true }));
        await processIntegrationDelivery(waiting, baseUrl, accepting('notion'), { now: () => Date.now() + 120_000 });
        expect((await currentLedger(f)).status).toBe('accepted');
        expect((await currentLedger(f)).processedVersion).toBe(1);
    }
});

test('new privacy or deletion cleanup is not stranded behind a previous failed or ambiguous content delivery', async () => {
    for (const status of ['failed', 'ambiguous'] as const) for (const reason of ['private', 'deleted'] as const) {
        const f = await fixture();
        const candidate = await queue(f);
        await processIntegrationDelivery(candidate, baseUrl, accepting('notion'));
        await updateDoc<IntegrationSync>(candidate.pk, candidate.id, ledger => ({ ...ledger, status, active: false, lastCode: 'old_delivery_failure' }));
        if (reason === 'private') {
            const source = await replaceSource(f, { private: true, syncVersion: 2, syncPending: true });
            await discoverThreadIntegrationSync(f.project, source, { adapters: providers.map(provider => accepting(provider)) });
        } else {
            const deletion = { version: 2, deletedAt: old };
            await enqueueIntegrationSync(f.project, 'notion', f.connections.notion.id, f.source.id, 2, { deletion });
        }
        const pending = await currentLedger(f);
        expect(pending.active).toBe(true);
        let cleanupCalls = 0;
        await processIntegrationDelivery(pending, baseUrl, adapter('notion', async context => {
            expect(context.mode).toBe('cleanup');
            expect(context.feedback).toBeNull();
            expect(context.ledger.state.remoteId).toBe('remote_notion');
            await context.operation({ step: 'delete', planHash: hash, repeatable: true }, async () => { cleanupCalls++; });
            await context.checkpoint({ cleaned: true }, { clearAttempt: true });
            return { status: 'accepted' };
        }));
        expect(cleanupCalls).toBe(1);
        expect((await currentLedger(f)).active).toBe(false);
    }
});

test('one project lookup failure leaves its signal pending while discovery queues another project', async () => {
    const failed = await fixture();
    const healthy = await fixture();
    const store: AppStore = { ...failed.store, async get<T extends AppDoc>(pk: string, id: string) {
        if (pk === projectRefPk(failed.project.id)) throw new Error('Injected one-project lookup failure');
        return failed.store.get<T>(pk, id);
    } };
    const result = await discoverIntegrationSync({ store, comments: { ...failed.comments,
        listSyncPending: async () => [failed.source, healthy.source] }, adapters: providers.map(provider => accepting(provider)) });
    expect(result.deferred).toBe(1);
    expect(result.checked).toBe(1);
    expect((await failed.comments.get(failed.source.domain, failed.source.id))!.comment.syncPending).toBe(true);
    expect((await healthy.comments.get(healthy.source.domain, healthy.source.id))!.comment.syncPending).toBe(false);
    expect((await currentLedger(healthy, 'github')).requestedVersion).toBe(1);
});

test('a provider pending or review-count query failure does not skip another provider turn', async () => {
    for (const stage of ['pending', 'review_count'] as const) {
        const f = await fixture();
        await queue(f, 'notion');
        await queue(f, 'github');
        const clock = Math.ceil(Date.now() / 600_000) * 600_000;
        const delivered: string[] = [];
        const store: AppStore = { ...f.store, async query<T extends AppDoc>(query: DocQuery<T['type']>) {
            if (query.type === 'notion-sync' && query.where?.active === (stage === 'pending')) throw new Error(`Injected ${stage} query failure`);
            const values = await f.store.query<T>(query);
            return values.filter(value => !('projectId' in value) || value.projectId === f.project.id);
        } };
        const result = await runIntegrationWorker(baseUrl, { adapters: providers.map(provider => accepting(provider, delivered)), store,
            comments: { ...f.comments, listSyncPending: async () => [] }, budgetMs: 60_000, now: () => clock });
        expect(delivered).toContain('github');
        expect(result.providers.find(provider => provider.provider === 'github')?.calls).toBe(1);
        expect((await currentLedger(f, 'github')).status).toBe('accepted');
    }
});

test('bounded discovery advances past an unsupported source and returns to retry it after healthy work', async () => {
    const fixtures = [await fixture(), await fixture()].sort((a, b) => a.source.syncKey!.localeCompare(b.source.syncKey!));
    const unsupported = fixtures[0]!;
    const healthy = fixtures[1]!;
    await updateDoc<DbProject>(unsupported.project.pk, unsupported.project.id, project => ({ ...project,
        integrations: { slack: { connectionId: `unavailable_${project.id}`, since: old } } }));
    await unsupported.store.delete('integrations:worker', 'pending');
    const ids = new Set(fixtures.map(value => value.source.id));
    const pages: { limit?: number; after?: string }[] = [];
    const comments = { ...unsupported.comments, async listSyncPending(options: { limit?: number; after?: string } = {}) {
        pages.push({ ...options });
        return (await unsupported.comments.listSyncPending({ limit: 1000 }))
            .filter(source => ids.has(source.id) && (!options.after || source.syncKey! > options.after))
            .sort((a, b) => a.syncKey!.localeCompare(b.syncKey!)).slice(0, options.limit ?? 100);
    } };
    const options = { comments, adapters: providers.map(provider => accepting(provider)), maxSources: 1 };
    const first = await discoverIntegrationSync(options);
    expect(first).toEqual({ checked: 0, deferred: 1 });
    expect((await unsupported.comments.get(unsupported.source.domain, unsupported.source.id))!.comment.syncPending).toBe(true);
    expect(await unsupported.store.query<IntegrationSync>({ type: 'github-sync', pk: integrationPk('github', healthy.project.id) })).toHaveLength(0);
    const second = await discoverIntegrationSync(options);
    expect(second).toEqual({ checked: 1, deferred: 0 });
    expect((await healthy.comments.get(healthy.source.domain, healthy.source.id))!.comment.syncPending).toBe(false);
    expect((await currentLedger(healthy, 'github')).requestedVersion).toBe(1);
    const third = await discoverIntegrationSync(options);
    expect(third).toEqual({ checked: 0, deferred: 1 });
    expect(pages.every(page => page.limit === 1)).toBe(true);
    expect(pages[1]?.after).toBe(unsupported.source.syncKey);
    expect(pages[2]?.after).toBe(healthy.source.syncKey);
    expect(pages[3]?.after).toBeUndefined();
});

test('a binding attached during tombstone fan-out keeps the intent until the added target is queued', async () => {
    const f = await fixture();
    const initial = (await updateDoc<DbProject>(f.project.pk, f.project.id, project => ({ ...project,
        integrations: { notion: project.integrations!.notion } })))!;
    const tombstone: DbSyncTombstone = { type: 'tombstone', id: `$tombstone_${f.source.id}`, domain: f.source.domain,
        projectId: f.project.id, commentId: f.source.id, syncVersion: 2,
        syncKey: syncPendingKey(f.source.domain, `$tombstone_${f.source.id}`), syncPending: true, deletedAt: old,
        targets: [{ provider: 'notion', connectionId: f.connections.notion.id }], ttl: 30 * 24 * 60 * 60 };
    const stored = (await f.comments.get(f.source.domain, f.source.id))!;
    expect(await f.comments.deleteWithTombstone(f.source.domain, f.source.id, stored.etag, tombstone)).toBe('ok');
    let attached = false;
    const racing: AppStore = { ...f.store, async create<T extends AppDoc>(doc: T) {
        const result = await f.store.create(doc);
        if (doc.type === 'notion-sync' && !attached) {
            attached = true;
            await updateDoc<DbProject>(f.project.pk, f.project.id, project => ({ ...project,
                integrations: { ...project.integrations, github: f.project.integrations!.github } }));
        }
        return result;
    } };
    const adapters = providers.map(provider => accepting(provider));
    expect(await discoverThreadIntegrationSync(initial, tombstone, { adapters, store: racing })).toBe(false);
    expect((await f.comments.listSyncPending({ limit: 1000 })).some(source => source.id === tombstone.id)).toBe(true);
    expect(await f.store.query<IntegrationSync>({ type: 'github-sync', pk: integrationPk('github', f.project.id) })).toHaveLength(0);
    const currentProject = (await f.store.get<DbProject>(f.project.pk, f.project.id))!.doc;
    expect(await discoverThreadIntegrationSync(currentProject, tombstone, { adapters })).toBe(true);
    expect((await currentLedger(f, 'github')).deletion).toEqual({ version: 2, deletedAt: old });
    expect((await f.comments.listSyncPending({ limit: 1000 })).some(source => source.id === tombstone.id)).toBe(false);
});

test('a new operation proven unsent after persistence does not manufacture create ambiguity', async () => {
    const f = await fixture();
    const candidate = await queue(f);
    let interrupted = false;
    let calls = 0;
    const store: AppStore = { ...f.store, async replace<T extends AppDoc>(doc: T, etag: string) {
        const result = await f.store.replace(doc, etag);
        if (result === 'ok' && doc.type === 'notion-sync' && 'attempt' in doc && doc.attempt && !interrupted) {
            interrupted = true;
            await replaceSource(f, { private: true, syncVersion: 2, syncPending: true });
        }
        return result;
    } };
    await processIntegrationDelivery(candidate, baseUrl, adapter('notion', async context => {
        await context.operation({ step: 'create', planHash: hash }, async () => { calls++; });
        return { status: 'accepted' };
    }), { store });
    const saved = await currentLedger(f);
    expect(interrupted).toBe(true);
    expect(calls).toBe(0);
    expect(saved.status).toBe('waiting');
    expect(saved.active).toBe(true);
    expect(saved.lastCode).toBe('projection_changed');
    expect(saved.attempt).toBeUndefined();
    expect(saved.processedVersion).toBe(-1);
});

test('two-way polls preserve pending readiness on Open and close/reopen without reviewer evidence', async () => {
    const f = await fixture();
    await changeFixVerification(f.project, { kind: 'member', userId: f.otherOwner.id, name: f.otherOwner.name, isAdmin: true }, f.source.id,
        { action: 'request', reviewerId: 'author', expectedRevision: null, idempotencyKey: randomUUID() });
    // Deliver the request before polling; unacknowledged local work always wins.
    let source = (await f.comments.get(f.source.domain, f.source.id))!.comment;
    await enqueueIntegrationSync(f.project, 'github', f.connections.github.id, source.id, source.syncVersion!);
    await processIntegrationDelivery(await currentLedger(f, 'github'), baseUrl, accepting('github'));
    // The source signal is shared across providers; discovery acknowledges durable target ledgers.
    await discoverThreadIntegrationSync(f.project, source);
    await updateDoc<IntegrationConnection>(f.connections.github.pk, f.connections.github.id, row => ({ ...row, twoWaySync: true }));
    const target = (resolved: boolean): IntegrationAdapter => ({ provider: 'github', isConfigured: () => true, supportsStatusSync: true, async deliver(ctx) {
        await ctx.read(async () => {}); await ctx.receiveStatus!(resolved); return { status: 'accepted' };
    } });
    const revision = source.verification!.revision;
    await processIntegrationDelivery(await currentLedger(f, 'github'), baseUrl, target(false), { statusOnly: true });
    source = (await f.comments.get(f.source.domain, f.source.id))!.comment;
    expect(source.verification).toMatchObject({ outcome: 'pending', revision });
    await processIntegrationDelivery(await currentLedger(f, 'github'), baseUrl, target(true), { statusOnly: true });
    source = (await f.comments.get(f.source.domain, f.source.id))!.comment;
    expect(source).toMatchObject({ resolved: true, verification: { outcome: 'unconfirmed' } });
    expect(source.verification!.decision).toBeUndefined();
    await discoverThreadIntegrationSync(f.project, source);
    await processIntegrationDelivery(await currentLedger(f, 'github'), baseUrl, accepting('github'));
    await processIntegrationDelivery(await currentLedger(f, 'github'), baseUrl, target(false), { statusOnly: true });
    source = (await f.comments.get(f.source.domain, f.source.id))!.comment;
    expect(source).toMatchObject({ resolved: false, verification: { outcome: 'reopened' } });
    expect(source.verification!.decision).toBeUndefined();
});

test('connected services get "via Claude" as the author of a message an agent wrote, never its model or reasoning level', async () => {
    const f = await fixture();
    const reply = { id: `item_agent_${f.project.id}`, text: 'Fixed and deployed.', authorId: `user:${f.owner.id}`, createdAt: old,
        agent: { credentialId: 'cred_agent', name: 'Claude Code', kind: 'credential' as const }, writtenBy: { kind: 'claude' as const, model: 'claude-opus-5-5', reasoning: 'xhigh' } };
    const sessionUrl = 't3-thread://v2/private-env/private-thread';
    await replaceSource(f, { assigneeId: f.owner.id, assigneeIds: [f.owner.id], assigneeAgents: [{ id: 'agent-private', kind: 'claude',
        assigneeId: f.owner.id, setBy: f.owner.id, setAt: old, sessionId: 'private-thread', sessionUrl }],
        thread: { items: [...f.source.thread.items, reply] } });
    let delivered: Awaited<ReturnType<typeof projectFeedbackExport>> | null = null;
    await processIntegrationDelivery(await queue(f), baseUrl, adapter('notion', async context => {
        delivered = context.feedback;
        await context.checkpoint({ remoteId: 'page' }, { clearAttempt: true });
        return { status: 'accepted' };
    }));
    const message = delivered!.context.discussion.find(item => item.id === reply.id)!;
    expect(message.authorName).toMatch(/ via Claude$/);
    expect(message).not.toHaveProperty('agent');
    expect(delivered!.markdown).not.toContain('claude-opus-5-5');
    expect(delivered!.markdown).not.toContain('Written by agent');
    expect(JSON.stringify(delivered)).not.toContain(sessionUrl);
    expect(delivered!.context.assignee).not.toHaveProperty('agent');
    expect(delivered!.context.assignees?.[0]).not.toHaveProperty('agents');
});

test('file threads backfill a redacted permalink and clean copied context across privacy, deletion and transfer', async () => {
    const { proofStore } = await import('../src/lib/proofs/store');
    const { retireDeletedProofThreads } = await import('../src/lib/proofs/deletedThreads');
    const { syncTombstone, withSyncMark } = await import('../src/lib/integrations/syncSignal');
    const { githubIssueProjection } = await import('../src/lib/integrations/github/issue');
    const { notionBlocks } = await import('../src/lib/integrations/notion/page');
    const { slackRootMessage } = await import('../src/lib/integrations/slack/message');
    const f = await fixture();
    const proofs = proofStore(f.project.id);
    const assetId = randomUUID(), versionId = randomUUID().replaceAll('-', '');
    await f.store.create({ id: assetId, pk: proofs.pk, type: 'proof-asset', name: 'Internal artwork', currentVersionId: versionId });
    await f.store.create({ id: versionId, pk: proofs.pk, type: 'proof-version', assetId, status: 'published',
        manifest: { surfaces: [{ sourceUrl: 'https://source.example/?key=proof-source-secret' }] } });
    const proof = await replaceSource(f, {
        assetTarget: { assetId, authorShareId: 'guest-grant-id', source: { versionId, anchor: { kind: 'text', surfaceId: 'source-node', quote: 'private evidence' } } },
        path: '/private/source?token=proof-source-secret',
        authorId: 'guest-identifier',
        verification: {
            id: 'named-check', revision: 'private-check-revision', requester: `user:${f.owner.id}`,
            reviewer: 'named-proof-reviewer', requestedAt: old, outcome: 'confirmed',
            summary: 'Private approval rationale', fixUrl: 'https://source.example/?key=proof-source-secret',
            decision: { kind: 'confirm', actorId: 'named-proof-reviewer', at: old, override: false }
        },
        thread: { items: [{ id: 'item_original', text: 'Align the header', authorId: 'guest-identifier', authorName: 'Guest name', quotedText: 'private evidence' },
            { id: 'item_reply', text: 'I can take this', authorId: `user:${f.owner.id}` },
            { id: 'item_deleted', text: 'Deleted secret', deletedAt: old }] }
    });
    await f.comments.create({ ...proof, id: `private_${proof.id}`, private: true, syncPending: false,
        thread: { items: [{ id: 'item_note', text: 'Private staff note' }] } });
    const original = `${baseUrl}/proof/${f.project.id}/${assetId}?version=${versionId}&thread=${proof.id}`;
    const copies: string[] = [];
    const target = adapter('github', async context => {
        if (context.mode === 'cleanup') {
            expect(context.feedback).toBeNull();
            if (context.ledger.state.remoteId) {
                await context.operation({ step: 'cleanup', planHash: hash, repeatable: true }, async () => { copies.push('cleanup'); });
                await context.checkpoint({}, { clearAttempt: true });
            }
            return { status: 'suppressed' };
        }
        expect(context.feedback?.context.links).toEqual({ comment: original });
        expect(context.feedback?.context.feedback?.text).toBe('Align the header');
        expect(context.feedback?.context.discussion[0]?.text).toBe('I can take this');
        const notion = notionBlocks(context.feedback!.context);
        expect(notion).toEqual(expect.arrayContaining([expect.objectContaining({ key: 'file-review',
            block: { object: 'block', type: 'bookmark', bookmark: { url: original } } })]));
        const rendered = JSON.stringify([context.feedback, githubIssueProjection(context.feedback!.context, 'marker'), notion,
            slackRootMessage(context.feedback!.context, f.project.name, baseUrl)]);
        expect(rendered).toContain(original);
        for (const forbidden of ['proof-source-secret', 'Guest name', 'guest-identifier', 'guest-grant-id', 'source-node', 'private evidence',
            'Internal artwork', 'Deleted secret', '/media/', '/original', 'verification', 'named-proof-reviewer', 'Private approval rationale', 'Private staff note'])
            expect(rendered).not.toContain(forbidden);
        await context.operation({ step: 'upsert', planHash: hash, repeatable: true }, async () => { copies.push('sync'); });
        await context.checkpoint({ remoteId: 'proof-copy' }, { clearAttempt: true });
        return { status: 'accepted' };
    });
    expect(await startIntegrationBackfill(f.project, 'github', f.owner.id)).toMatchObject({ total: 1 });
    expect(await queueIntegrationBackfills('github', { deadline: Date.now() + 10_000 })).toMatchObject({ queued: 1 });
    const run = async () => processIntegrationDelivery(await currentLedger(f, 'github'), baseUrl, target);
    await run();
    await run();
    expect(copies).toEqual(['sync']);
    const transition = async (privateThread: boolean) => {
        const current = (await f.comments.get(proof.domain, proof.id))!;
        const change = withSyncMark(f.project, current.comment, { ...current.comment, private: privateThread });
        expect(await f.comments.replace(change, current.etag)).toBe('ok');
        expect(await discoverThreadIntegrationSync(f.project, change, { adapters: [target, accepting('notion')] })).toBe(true);
    };
    await transition(true);
    await run();
    expect(copies).toEqual(['sync', 'cleanup']);
    await transition(false);
    await run();
    expect(copies).toEqual(['sync', 'cleanup', 'sync']);
    const current = (await f.comments.get(proof.domain, proof.id))!;
    const asset = (await proofs.asset(assetId))!;
    expect(await f.store.replace({ ...asset.doc, deleted: true }, asset.etag)).toBe('ok');
    expect(await retireDeletedProofThreads(f.project, assetId)).toBe(true);
    expect(await f.comments.get(proof.domain, proof.id)).toBeNull();
    const intent = syncTombstone(f.project, current.comment);
    const deletion = (await f.comments.listSyncPending()).find(row => row.id === intent.id)!;
    expect(deletion).toMatchObject({ syncVersion: intent.syncVersion, commentId: proof.id });
    expect(await discoverThreadIntegrationSync(f.project, deletion, { adapters: [target, accepting('notion')] })).toBe(true);
    await run();
    expect(copies).toEqual(['sync', 'cleanup', 'sync', 'cleanup']);

    // The same old binding cannot send proof text after a transfer starts.
    const transferred = await fixture();
    const transferredProofs = proofStore(transferred.project.id);
    await transferred.store.create({ ...asset.doc, pk: transferredProofs.pk });
    await transferred.store.create({ id: versionId, pk: transferredProofs.pk, type: 'proof-version', assetId, status: 'published' });
    await replaceSource(transferred, { assetTarget: proof.assetTarget });
    const pending = await queue(transferred, 'github');
    await updateDoc<DbProject>(transferred.project.pk, transferred.project.id, project => ({ ...project, transfer: { from: project.workspaceId, to: 'destination' } }));
    await processIntegrationDelivery(pending, baseUrl, adapter('github', async context => {
        expect(context.mode).toBe('cleanup');
        expect(context.feedback).toBeNull();
        return { status: 'suppressed' };
    }));
    expect((await currentLedger(transferred, 'github')).status).toBe('suppressed');
});
