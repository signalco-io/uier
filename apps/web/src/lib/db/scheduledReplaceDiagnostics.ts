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
type Group = { phase: string; documentType: string; attempts: number; failed: number; requestCharge: number; missingCharge: number };
type Context = { phase: string; groups: Map<string, Group> };
const context = new AsyncLocalStorage<Context>();

/** One aggregate per native schedule invocation, independent of opt-in Cosmos sampling. */
export async function logScheduledAppReplacements<T>(scheduledAt: string, action: () => Promise<T>): Promise<T> {
    const groups = new Map<string, Group>();
    try {
        return await context.run({ phase: 'other', groups }, action);
    } finally {
        console.info('[cosmos-scheduled-app-replace]', JSON.stringify({ scheduledAt, groups: [...groups.values()] }));
    }
}

export function withScheduledReplacePhase<T>(phase: string, action: () => T): T {
    const active = context.getStore();
    return active ? context.run({ ...active, phase: phases.has(phase) ? phase : 'other' }, action) : action();
}

export function scheduledReplaceGroup(container: string, type: string): Group | undefined {
    const active = context.getStore();
    if (!active || container !== 'app') return;
    const { phase, groups } = active;
    const documentType = documentTypes.has(type) ? type : 'other';
    const key = `${phase}:${documentType}`;
    const existing = groups.get(key);
    if (existing) return existing;
    // Keep counting after the group cap so the sum of attempts still covers the invocation.
    const overflow = groups.size >= MAX_GROUPS;
    if (overflow && groups.has('overflow')) return groups.get('overflow');
    const group = { phase: overflow ? 'overflow' : phase, documentType: overflow ? 'other' : documentType,
        attempts: 0, failed: 0, requestCharge: 0, missingCharge: 0 };
    groups.set(overflow ? 'overflow' : key, group);
    return group;
}
