import { randomUUID } from 'node:crypto';
import type { Container, QueryIterator } from '@azure/cosmos';
import { expect, test } from '@playwright/test';
import type { AppDoc } from '../src/lib/app/model';
import { createCosmosAppStore, createMemoryAppStore } from '../src/lib/app/store';
import { cosmosPoint, cosmosQueryAll, withCosmosRequestUsage } from '../src/lib/db/diagnostics';
import { logScheduledAppReplacements, withScheduledReplacePhase } from '../src/lib/db/scheduledReplaceDiagnostics';
import { runIntegrationWorker } from '../src/lib/integrations/worker';
import { runNotificationWorker, type NotificationDelivery } from '../src/lib/notifications/delivery';
import { getMemoryCommentsStore } from '../src/lib/repo/memoryCommentsStore';
import { createCosmosCommentsStore } from '../src/lib/repo/cosmosCommentsStore';

test.beforeAll(() => { process.env.UIER_LOCAL = '1'; });

test('request accounting isolates concurrent calls, includes failed SDK charges and needs no diagnostic sampling', async () => {
    const previous = process.env.UIER_COSMOS_DIAGNOSTICS_SAMPLE_RATE;
    process.env.UIER_COSMOS_DIAGNOSTICS_SAMPLE_RATE = '0';
    const first = { requestCharge: 0, operations: 0 }, second = { requestCharge: 0, operations: 0 };
    let unblock!: () => void;
    const blocked = new Promise<void>(resolve => { unblock = resolve; });
    const label = { operation: 'app.get.user', container: 'app', partition: 'single' as const };
    try {
        await Promise.all([
            withCosmosRequestUsage(first, async () => {
                await cosmosPoint(async () => { await blocked; return { requestCharge: 4, resource: { id: 'private' } }; }, label);
                await expect(cosmosPoint(async () => { throw { code: 429, headers: { 'x-ms-request-charge': '2.5' } }; }, label)).rejects.toMatchObject({ code: 429 });
            }),
            withCosmosRequestUsage(second, async () => {
                await cosmosPoint(async () => ({ requestCharge: 9 }), label);
                unblock();
            })
        ]);
        expect(first).toEqual({ requestCharge: 6.5, operations: 2 });
        expect(second).toEqual({ requestCharge: 9, operations: 1 });
        await cosmosPoint(async () => ({ requestCharge: 100 }), label);
        expect(first.requestCharge).toBe(6.5);
        expect(second.requestCharge).toBe(9);
    } finally {
        if (previous === undefined) delete process.env.UIER_COSMOS_DIAGNOSTICS_SAMPLE_RATE;
        else process.env.UIER_COSMOS_DIAGNOSTICS_SAMPLE_RATE = previous;
    }
});

test('quota accounting uses the atomic counter result without an extra point read', async () => {
    const usage = { requestCharge: 0, operations: 0 };
    let patches = 0, creates = 0;
    const container = { id: 'comments', item() { return { async patch(input: unknown) {
        expect(input).toMatchObject({ condition: 'FROM c WHERE c.count < 120' });
        if (++patches === 1) throw { code: 404, headers: { 'x-ms-request-charge': '1' } };
        if (patches === 2) return { requestCharge: 5 };
        if (patches === 4) throw { code: 412, headers: { 'x-ms-request-charge': '1' } };
        return { resource: { count: 3 }, requestCharge: 5 };
    } }; }, items: { async create() { creates++; return { requestCharge: 6 }; } } } as unknown as Container;
    const store = createCosmosCommentsStore(() => container);
    await withCosmosRequestUsage(usage, async () => {
        expect(await store.incrementCounter('$mcp', 'private-counter', 120, 120)).toBe(true);
        expect(await store.incrementCounter('$mcp', 'private-counter', 120, 120)).toBe(true);
        expect(await store.incrementCounterAndGet('$mcp', 'private-counter', 120, 120)).toBe(3);
        expect(await store.incrementCounterAndGet('$mcp', 'private-counter', 120, 120)).toBeNull();
    });
    expect({ patches, creates }).toEqual({ patches: 4, creates: 1 });
    expect(usage).toEqual({ requestCharge: 18, operations: 5 });
});

test('scheduled replacement summaries isolate invocations, count failures and keep private values out of the logs', async () => {
    const info = console.info;
    const logs: unknown[][] = [];
    console.info = (...values) => { logs.push(values); };
    const container = { id: 'app', item() {
        return { async replace(doc: AppDoc) {
            if (doc.id === 'private-conflict') throw { code: 412, headers: { 'x-ms-request-charge': '1.5' }, message: 'private-error' };
            if (doc.id === 'private-missing-charge') return {};
            return { requestCharge: 7 };
        } };
    } } as unknown as Container;
    const store = createCosmosAppStore(() => container);
    const cursor = { type: 'mcp-event-cursor', pk: 'private-partition', id: 'private-cursor' };
    try {
        await Promise.all([
            logScheduledAppReplacements('2026-12-07T14:00:00.000Z', async () => {
                await withScheduledReplacePhase('mcp-events', async () => {
                    await expect(store.replace(cursor, 'private-etag')).resolves.toBe('ok');
                    await expect(store.replace({ ...cursor, id: 'private-conflict' }, 'private-etag')).resolves.toBe('conflict');
                });
            }),
            logScheduledAppReplacements('2026-12-07T14:05:00.000Z', async () => {
                await withScheduledReplacePhase('private-phase', () => store.replace(
                    { ...cursor, type: 'private-type', id: 'private-missing-charge' }, 'private-etag'));
                await cosmosPoint(async () => ({ requestCharge: 15 }), { operation: 'app.get.other', container: 'app', partition: 'single' });
                await cosmosPoint(async () => ({ requestCharge: 15 }),
                    { operation: 'app.replace.other', container: 'app-preview', partition: 'single', replaceDocumentType: cursor.type });
            }),
            store.replace(cursor, 'private-etag')
        ]);
        const summaries = logs.filter(([tag]) => tag === '[cosmos-scheduled-app-replace]').map(([, json]) => JSON.parse(String(json)));
        expect(summaries).toHaveLength(2);
        expect(summaries).toEqual(expect.arrayContaining([
            { scheduledAt: '2026-12-07T14:00:00.000Z', groups: [
                { phase: 'mcp-events', documentType: 'mcp-event-cursor', attempts: 2, failed: 1, requestCharge: 8.5, missingCharge: 0 }
            ] },
            { scheduledAt: '2026-12-07T14:05:00.000Z', groups: [
                { phase: 'other', documentType: 'other', attempts: 1, failed: 0, requestCharge: 0, missingCharge: 1 }
            ] }
        ]));
        expect(JSON.stringify(logs)).not.toContain('private-');
    } finally { console.info = info; }
});

test('complete queries drain empty continuation pages and accumulate safe diagnostics once', async () => {
    const previous = process.env.UIER_COSMOS_DIAGNOSTICS_SAMPLE_RATE;
    const original = console.info;
    const logs: unknown[][] = [];
    process.env.UIER_COSMOS_DIAGNOSTICS_SAMPLE_RATE = '1';
    console.info = (...values) => { logs.push(values); };
    let index = 0;
    // Equal ids in different partitions must survive; telemetry must not retain either value.
    const pages = [
        { resources: [{ id: 'same-secret-id', pk: 'secret-one' }], requestCharge: 4 },
        { resources: [], requestCharge: 2 },
        { resources: [{ id: 'same-secret-id', pk: 'secret-two' }], requestCharge: 3,
            diagnostics: { clientSideRequestStatistics: { retryDiagnostics: { failedAttempts: [{ statusCode: 429 }, { statusCode: 503 }] } }, secret: 'never-log' } }
    ];
    try {
        const rows = await cosmosQueryAll({ hasMoreResults: () => index < pages.length,
            fetchNext: async () => pages[index++] } as unknown as QueryIterator<unknown>,
        { operation: 'app.query.member.all', container: 'app-preview', partition: 'cross' });
        expect(rows).toHaveLength(2);
        expect(logs).toHaveLength(1);
        expect(JSON.parse(String(logs[0]?.[1]))).toMatchObject({ requestCharge: 9, rows: 2, pages: 3, retries: 2, throttles: 1, failed: false });
        expect(JSON.stringify(logs)).not.toMatch(/secret|never-log/);
        await expect(cosmosPoint(async () => { throw null; }, { operation: 'app.get.user', container: 'app', partition: 'single' })).rejects.toBeNull();
        expect(JSON.parse(String(logs[1]?.[1]))).toMatchObject({ failed: true, requestCharge: 0 });
    } finally {
        console.info = original;
        if (previous === undefined) delete process.env.UIER_COSMOS_DIAGNOSTICS_SAMPLE_RATE;
        else process.env.UIER_COSMOS_DIAGNOSTICS_SAMPLE_RATE = previous;
    }
});

test('Cosmos exact counts use the same parameterized filters and known partition without TOP', async () => {
    const captured: { input: { query: string; parameters: unknown[] }; options: unknown }[] = [];
    const container = { id: 'app-preview', items: { query(input: { query: string; parameters: unknown[] }, options: unknown) {
        captured.push({ input, options });
        let pending = true;
        return { hasMoreResults: () => pending, async fetchNext() { pending = false; return { resources: [1201], requestCharge: 3 }; } };
    } } } as unknown as Container;
    expect(await createCosmosAppStore(() => container).count({ type: 'github-sync', pk: 'github:private-project',
        where: { active: false, status: 'failed' } })).toBe(1201);
    expect(captured[0]?.options).toEqual({ partitionKey: 'github:private-project' });
    expect(captured[0]?.input.query).toBe('SELECT VALUE COUNT(1) FROM c WHERE c.type = @type AND c.pk = @pk AND c.active = @p0 AND c.status = @p1');
    expect(captured[0]?.input.parameters).toContainEqual({ name: '@p1', value: 'failed' });
    await expect(createCosmosAppStore(() => container).count({ type: 'member', where: { 'id OR true': 'bad' } })).rejects.toThrow('Unsupported query field');
});

test('counts are complete across partitions and notification due work has no new truncation', async () => {
    const store = createMemoryAppStore();
    const prefix = `cost-test:${randomUUID()}`;
    const docs = [];
    for (let index = 0; index < 1201; index++) {
        const doc = { type: 'github-sync', pk: `${prefix}:${index % 12}`, id: String(Math.floor(index / 12)), active: false, status: 'failed' };
        docs.push(doc); await store.create(doc);
    }
    // A filter on the unique fixture keeps independent in-process tests out of this invocation.
    const isolated = { ...store, async count(input: Parameters<typeof store.count>[0]) {
        return (await store.query(input)).filter(row => row.pk.startsWith(prefix)).length;
    } };
    try {
        expect(await isolated.count({ type: 'github-sync', where: { active: false, status: 'failed' } })).toBe(1201);
        expect((await runIntegrationWorker('https://example.test', { store: isolated, comments: { ...getMemoryCommentsStore(), listSyncPending: async () => [] },
            adapters: [{ provider: 'github', isConfigured: () => false, deliver: async () => ({ status: 'accepted' }) }] })).blocked).toBe(1201);
        for (const [index, time] of ['2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z', '2099-01-01T00:00:00.000Z'].entries()) {
            const doc = { type: 'notification-delivery', pk: `${prefix}:notifications:${index}`, id: 'equal-id', active: true, nextAttemptAt: time };
            docs.push(doc); await store.create(doc);
        }
        const selected: NotificationDelivery[] = [];
        const notificationStore = { ...store, async query<T extends AppDoc>(input: Parameters<typeof store.query>[0]) {
            const rows = (await store.query<T>(input)).filter(row => row.pk.startsWith(prefix));
            if (input.where?.active === true) {
                expect(input.dueBefore).toBeDefined(); expect(input.limit).toBeUndefined();
                selected.push(...rows as unknown as NotificationDelivery[]);
                // Change/delete on the selection boundary: the existing leased point recheck must win.
                for (const row of rows) {
                    if (row.pk === `${prefix}:notifications:1`) {
                        const current = (await store.get(row.pk, row.id))!;
                        await store.replace({ ...current.doc, nextAttemptAt: '2099-01-01T00:00:00.000Z' }, current.etag);
                    } else await store.delete(row.pk, row.id);
                }
            }
            return rows;
        } };
        await runNotificationWorker('https://example.test', async () => { throw new Error('Deleted delivery must not send'); }, notificationStore);
        expect(selected).toHaveLength(2);
        expect((await store.get(`${prefix}:notifications:1`, 'equal-id'))?.doc).toMatchObject({ active: true, nextAttemptAt: '2099-01-01T00:00:00.000Z' });
        expect((await store.get(`${prefix}:notifications:2`, 'equal-id'))?.doc).toMatchObject({ active: true });
    } finally { for (const doc of docs) await store.delete(doc.pk, doc.id); }
});
