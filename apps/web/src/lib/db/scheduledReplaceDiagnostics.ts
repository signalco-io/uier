import { AsyncLocalStorage } from 'node:async_hooks';

const phases = new Set([
    'lease-acquire', 'lease-release', 'review-sessions', 'production-images', 'preview-maintenance',
    'account-deletions', 'project-deletions', 'project-transfers', 'comment-cleanup', 'recording-cleanup',
    'proof-cleanup', 'notifications', 'integrations', 'integration-status', 'mcp-events'
]);
const documentTypes = new Set([
    'worker-lease', 'account-deletion', 'project-deletion', 'project-transfer', 'thread-cleanup',
    'notification-delivery', 'notification-preference', 'proof-approval-mail', 'proof-asset', 'proof-version',
    'integration-discovery-cursor', 'integration-status-cursor', 'notion-probe-cursor',
    'github-sync', 'linear-sync', 'notion-sync', 'slack-sync', 'azure-devops-sync',
    'github-session-sync', 'linear-session-sync', 'notion-session-sync', 'slack-session-sync', 'azure-devops-session-sync',
    'mcp-event-cursor', 'mcp-event-delivery', 'mcp-event-subscription'
]);
const MAX_GROUPS = 24;
type Purpose = 'lease-acquire' | 'lease-release' | 'progress';
type Group = { phase: string; documentType: string; purpose?: Purpose; attempts: number; failed: number; requestCharge: number; missingCharge: number };
export type ScheduledSlackPoll = {
    checked: number; calls: number; elapsedMs: number; cooldownChecks: number; cooldownSkipped: number;
    remainingCallsOnBudgetStop?: number;
    imported: number; unchanged: number;
    cosmos: { operations: number; requestCharge: number };
};
type Context = {
    phase: string; groups: Map<string, Group>; purpose?: Purpose;
    summary: { slackPoll?: ScheduledSlackPoll };
};
const context = new AsyncLocalStorage<Context>();

/** One aggregate per native schedule invocation, independent of opt-in Cosmos sampling. */
export async function logScheduledAppReplacements<T>(scheduledAt: string, action: () => Promise<T>): Promise<T> {
    const groups = new Map<string, Group>();
    const summary: Context['summary'] = {};
    try {
        return await context.run({ phase: 'other', groups, summary }, action);
    } finally {
        console.info('[cosmos-scheduled-app-replace]', JSON.stringify({ scheduledAt, groups: [...groups.values()], ...summary }));
    }
}

export function withScheduledReplacePhase<T>(phase: string, action: () => T): T {
    const active = context.getStore();
    return active ? context.run({ ...active, phase: phases.has(phase) ? phase : 'other' }, action) : action();
}

export function startScheduledSlackPoll(): ScheduledSlackPoll | undefined {
    const active = context.getStore();
    if (!active) return;
    return active.summary.slackPoll = {
        checked: 0, calls: 0, elapsedMs: 0, cooldownChecks: 0, cooldownSkipped: 0, imported: 0, unchanged: 0,
        cosmos: { operations: 0, requestCharge: 0 }
    };
}

export function withScheduledSlackPollPurpose<T>(purpose: Purpose, action: () => T): T {
    const active = context.getStore();
    return active?.summary.slackPoll && active.phase === 'integration-status' ? context.run({ ...active, purpose }, action) : action();
}

export function scheduledReplaceGroup(container: string, type: string): Group | undefined {
    const active = context.getStore();
    if (!active || container !== 'app') return;
    const { phase, groups } = active;
    const documentType = documentTypes.has(type) ? type : 'other';
    const purpose = phase === 'integration-status' && documentType === 'slack-sync' ? active.purpose : undefined;
    const key = purpose ? `${phase}:${documentType}:${purpose}` : `${phase}:${documentType}`;
    const existing = groups.get(key);
    if (existing) return existing;
    // Keep counting after the group cap so the sum of attempts still covers the invocation.
    const overflow = groups.size >= MAX_GROUPS;
    if (overflow && groups.has('overflow')) return groups.get('overflow');
    const group = { phase: overflow ? 'overflow' : phase, documentType: overflow ? 'other' : documentType,
        ...(!overflow && purpose ? { purpose } : {}),
        attempts: 0, failed: 0, requestCharge: 0, missingCharge: 0 };
    groups.set(overflow ? 'overflow' : key, group);
    return group;
}
