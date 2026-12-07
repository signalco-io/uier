import type { AppDoc } from '../app/model';
import { getAppStore, updateDoc } from '../app/store';
import { withCosmosRequestUsage } from '../db/diagnostics';
import { startScheduledSlackPoll } from '../db/scheduledReplaceDiagnostics';
import { processIntegrationDelivery, type DeliveryOptions } from './delivery';
import type { IntegrationAdapter, IntegrationSync } from './model';

type StatusCursor = AppDoc & { type: 'integration-status-cursor'; afterId?: string };

/** Rotating bounded scan. Polling shares each ledger's outbound lease and provider call budget. */
export async function pollIntegrationStatuses(baseUrl: string, adapter: IntegrationAdapter, options: DeliveryOptions = {}) {
    if ((!adapter.supportsStatusSync && !adapter.supportsReplySync) || !adapter.isConfigured()) return { checked: 0, calls: 0 };
    const slackPoll = adapter.provider === 'slack' ? startScheduledSlackPoll() : undefined;
    if (!slackPoll) return poll(baseUrl, adapter, options);
    const started = performance.now();
    try {
        return await withCosmosRequestUsage(slackPoll.cosmos, () => poll(baseUrl, adapter, { ...options, slackPoll }));
    } finally {
        slackPoll.elapsedMs = Math.round(performance.now() - started);
    }
}

async function poll(baseUrl: string, adapter: IntegrationAdapter, options: DeliveryOptions) {
    const store = options.store ?? getAppStore();
    const now = options.now ?? Date.now;
    const pk = 'integration-status'; const id = adapter.provider;
    await store.create<StatusCursor>({ type: 'integration-status-cursor', pk, id });
    const cursor = (await store.get<StatusCursor>(pk, id))!.doc;
    const rows = await store.query<IntegrationSync>({ type: `${adapter.provider}-sync`, where: { status: 'accepted', active: false },
        limit: 100, orderBy: 'id', ...(cursor.afterId ? { afterId: cursor.afterId } : {}) });
    let checked = 0; let calls = 0; let afterId = cursor.afterId;
    const maxCalls = options.maxCalls ?? 20;
    const minCalls = adapter.minStatusPollCalls ?? 1;
    for (const row of rows) {
        if (now() >= (options.deadline ?? Infinity)) break;
        const remainingCalls = maxCalls - calls;
        if (remainingCalls < minCalls) {
            if (options.slackPoll) options.slackPoll.remainingCallsOnBudgetStop = remainingCalls;
            break;
        }
        try {
            await processIntegrationDelivery(row, baseUrl, adapter, { ...options, statusOnly: true,
                maxCalls: remainingCalls, onRequest: () => { calls++; options.onRequest?.(); } });
        } catch { /* A failed row must not starve later projects. Its cursor cycles back. */ }
        afterId = row.id; checked++;
    }
    if (options.slackPoll) {
        options.slackPoll.checked = checked;
        options.slackPoll.calls = calls;
    }
    if (checked === rows.length && rows.length < 100) afterId = undefined;
    if (afterId !== cursor.afterId) await updateDoc<StatusCursor>(pk, id, current => ({ ...current, afterId }), store);
    return { checked, calls };
}
