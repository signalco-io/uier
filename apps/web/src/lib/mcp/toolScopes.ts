import { z } from 'zod';
import { createAccessTokenSchema } from './createAccessToken';
import { proofAssetId } from './proofThreads';
import type { McpScope } from './scopes';

const websiteRead = ['feedback:read'] as const;
const proofRead = ['proofs:read'] as const;
const feedbackRead = [websiteRead, proofRead] as const;
const projectAssign = ['feedback:read', 'feedback:assign'] as const;
const projectStatus = ['feedback:read', 'feedback:status'] as const;

const proofUpload = [
    ['proofs:read', 'proofs:upload'], ['feedback:read', 'proofs:upload']
] as const;

// Each list is one OAuth grant option. The account grant requires website or file read access.
export const toolScopes = {
    create_access_token: [['feedback:read', 'tokens:create']],
    list_proof_files: [proofRead, ...proofUpload],
    begin_proof_upload: proofUpload,
    finalize_proof_upload: proofUpload,
    list_proof_threads: [proofRead],
    list_projects: feedbackRead,
    list_feedback_labels: [websiteRead],
    set_feedback_labels: [projectAssign],
    list_feedback_statuses: [websiteRead],
    list_feedback: [websiteRead],
    get_feedback_batch: feedbackRead,
    get_feedback: feedbackRead,
    show_feedback: feedbackRead,
    list_feedback_events: [websiteRead],
    list_assignees: [projectAssign, ['proofs:read', 'feedback:assign']],
    reply_to_feedback: [['feedback:read', 'feedback:reply'], ['proofs:read', 'feedback:reply']],
    set_feedback_archived: [projectStatus],
    set_feedback_status: [projectStatus, ['proofs:read', 'feedback:status']],
    request_feedback_verification: [projectStatus],
    cancel_feedback_verification: [projectStatus],
    link_feedback_pull_request: [projectAssign],
    assign_feedback: [projectAssign, ['proofs:read', 'feedback:assign']],
    set_feedback_agent: [projectAssign],
    set_feedback_agent_working: [projectAssign],
    clear_feedback_agent: [projectAssign]
} as const satisfies Record<string, readonly (readonly McpScope[])[]>;

const toolCall = z.object({
    method: z.literal('tools/call'),
    params: z.object({ name: z.string(), arguments: z.unknown() })
});
const proofTarget = z.object({ assetId: proofAssetId });

/** Anonymous callers get an initial grant for the requested operation, with no account or project lookup. */
export function initialToolScopes(body: unknown): readonly McpScope[] {
    const call = toolCall.safeParse(body);
    if (!call.success || !Object.hasOwn(toolScopes, call.data.params.name)) return websiteRead;
    const name = call.data.params.name as keyof typeof toolScopes;
    const args = call.data.params.arguments;
    if (name === 'create_access_token') {
        const delegated = createAccessTokenSchema.safeParse(args);
        if (delegated.success) return [...new Set<McpScope>(['feedback:read', ...delegated.data.scopes, 'tokens:create'])];
    }
    const options: readonly (readonly McpScope[])[] = toolScopes[name];
    if (proofTarget.safeParse(args).success)
        return options.find(scopes => scopes.includes('proofs:read')) ?? options[0]!;
    return options[0]!;
}
