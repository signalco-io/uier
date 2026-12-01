import { randomUUID } from 'node:crypto';
import { mock } from 'node:test';
import { expect, test } from '@playwright/test';
import { parseCommentsQuery, serializeCommentsQuery } from '../src/components/app/comments/commentsQuery';
import { loadAppCommentsSnapshot } from '../src/lib/app/appCommentsSnapshot';
import type { AppContext } from '../src/lib/app/context';
import type { DbProject } from '../src/lib/app/model';
import type { ProjectCommentPageInput } from '../src/lib/app/projectCommentPaging';
import { appActor } from '../src/lib/app/projectComments';
import type { DbComment } from '../src/lib/db/schema';
import { getCommentsStore } from '../src/lib/repo/commentsStore';
import { triageProjectComments } from '../src/lib/review/bulkTriage';
import { persistProjectAccess } from './support/projectAccess';

async function fixture() {
    process.env.UIER_LOCAL = '1';
    const id = randomUUID().replaceAll('-', '').slice(0, 12);
    const user = { id: `admin_${id}`, name: 'Admin' };
    const project = await persistProjectAccess({ id, aiTitles: 'off' } as DbProject, [{ userId: user.id, name: user.name, isAdmin: true }]);
    const context = { user, workspace: { id: project.workspaceId, aiTitles: false }, isAdmin: true } as AppContext;
    const domain = `project:${id}`;
    const authorId = `user:${user.id}`;
    return {
        async seed(number: number, dates: Pick<DbComment, 'createdAt' | 'updatedAt' | 'completedAt' | 'archivedAt' | 'resolved'>) {
            await getCommentsStore().create({ id: `thread-${number}`, number, domain, projectId: id, path: '/pricing', origin: project.urls[0],
                position: { type: 'page' }, authorId, ...dates,
                thread: { items: [{ id: 'opener', text: `Feedback ${number}`, authorId, createdAt: dates.createdAt }] } });
        },
        async load(params: Record<string, string>, input?: ProjectCommentPageInput) {
            const query = parseCommentsQuery({ status: 'all', ...params });
            expect(parseCommentsQuery(serializeCommentsQuery(query))).toEqual(query);
            return (await loadAppCommentsSnapshot(context, project, query, undefined, undefined, input))!;
        },
        archive: (ids: string[]) => triageProjectComments(project, appActor(context), {
            kind: 'archive', items: ids.map(id => ({ id, idempotencyKey: randomUUID() }))
        })
    };
}

test('calendar date filters use the chosen timestamp and time zone, including in Archive', async () => {
    const { seed, load } = await fixture();
    const before = '2026-03-28T22:59:59.999Z';
    const start = '2026-03-28T23:00:00.000Z';
    const last = '2026-03-29T21:59:59.999Z';
    const after = '2026-03-29T22:00:00.000Z';
    await seed(1, { createdAt: start, updatedAt: after });
    await seed(2, { createdAt: before, updatedAt: last, resolved: true }); // Legacy Done.
    await seed(3, { createdAt: before, updatedAt: after, completedAt: last, resolved: false }); // Reopened.
    await seed(4, { createdAt: last, updatedAt: last });
    await seed(5, { createdAt: before, updatedAt: after, completedAt: start, archivedAt: after, resolved: true });
    await seed(6, { createdAt: after, updatedAt: after, archivedAt: after });

    const range = { dateRange: 'custom', dateFrom: '2026-03-29', dateTo: '2026-03-29', dateZone: 'Europe/Zagreb' };
    const created = await load({ ...range, dateField: 'created' });
    expect(created.paging.lanes.list?.ids).toEqual(['thread-4', 'thread-1']);
    const activity = await load({ ...range, dateField: 'updated' });
    expect(activity.paging.lanes.list?.ids).toEqual(['thread-4', 'thread-2']);
    const complete = await load({ ...range, dateField: 'completed', view: 'board' });
    expect(complete.paging.statusCounts).toMatchObject({ active: 1, done: 1, all: 2 });
    expect(complete.paging.archiveCount).toBe(1);
    expect(complete.comments.map(comment => comment.id).sort()).toEqual(['thread-2', 'thread-3']);
    const doneLane = Object.keys(complete.paging.lanes).find(id => complete.paging.lanes[id]?.ids.includes('thread-2'))!;
    const archiveAll = await load({ ...range, dateField: 'completed', view: 'board' }, { lane: doneLane, allIds: true, revisionOnly: true });
    expect(archiveAll.paging.lanes[doneLane]?.ids).toEqual(['thread-2']);
    const archive = await load({ ...range, dateField: 'completed', archive: 'only' });
    expect(archive.paging.lanes.list?.ids).toEqual(['thread-5']);
    expect(archive.paging.statusCounts).toMatchObject({ done: 1, all: 1 });
    expect(archive.paging.scopeTotal).toBe(6);
});

test('relative date presets filter full totals and bind the cutoff and query to the cursor', async () => {
    const { seed, load } = await fixture();
    const now = Date.now();
    const ago = (days: number) => new Date(now - days * 86_400_000).toISOString();
    for (let number = 1; number <= 26; number++) await seed(number, { createdAt: ago(2), updatedAt: ago(2) });
    for (const [index, days] of [10, 45, 120].entries()) await seed(27 + index, { createdAt: ago(days), updatedAt: ago(days) });
    const recent = { dateField: 'created', dateRange: 'last-7' };
    const first = await load(recent);
    const lane = first.paging.lanes.list!;
    expect(lane.ids).toHaveLength(25);
    expect(lane.total).toBe(26);
    expect(first.paging.statusCounts.all).toBe(26);
    const next = await load(recent, { lane: 'list', cursor: lane.nextCursor! });
    expect(next.paging.lanes.list).toEqual({ ids: ['thread-1'], total: 26, nextCursor: null });
    expect(next.paging.dateBounds).toEqual(first.paging.dateBounds);
    expect(next.paging.dateAt).toBe(first.paging.dateAt);
    await expect(load({ ...recent, dateRange: 'last-30' }, { lane: 'list', cursor: lane.nextCursor! })).rejects.toThrow('cursor');

    for (const [dateRange, total] of [['last-30', 27], ['last-90', 28], ['older-30', 2], ['older-90', 1]] as const) {
        const snapshot = await load({ dateField: 'created', dateRange });
        expect(snapshot.paging.statusCounts.all).toBe(total);
    }
});

test('Archive all keeps the board cutoff when a Done thread ages into a rolling preset', async () => {
    const { seed, load, archive } = await fixture();
    const loadedAt = Date.now();
    const cutoff = loadedAt - 30 * 86_400_000;
    await seed(1, { createdAt: new Date(cutoff - 1).toISOString(), resolved: true });
    await seed(2, { createdAt: new Date(cutoff + 1).toISOString(), resolved: true });
    const params = { view: 'board', dateField: 'created', dateRange: 'older-30' };
    let now = loadedAt;
    const clock = mock.method(Date, 'now', () => now);
    try {
        const shown = await load(params);
        expect(shown.paging.lanes.done?.ids).toEqual(['thread-1']);
        now += 2;
        const fresh = await load(params);
        expect(fresh.paging.lanes.done?.ids).toHaveLength(2);

        const archiveAll = await load(params, { lane: 'done', allIds: true, revisionOnly: true, dateAt: shown.paging.dateAt });
        const archived = await archive(archiveAll.paging.lanes.done!.ids);
        expect(archived.counts.success).toBe(1);
        expect((await load(params)).paging.lanes.done?.ids).toEqual(['thread-2']);
        expect((await load({ ...params, archive: 'only' })).paging.lanes.list?.ids).toEqual(['thread-1']);
    } finally { clock.mock.restore(); }
});
