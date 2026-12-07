import type { z } from 'zod';
import { getProject } from '../app/projects';
import { sha256Hex } from '../app/tokens';
import { orderedStatuses, statusForComment, type StatusWorkflow } from '../app/statusWorkflow';
import { loadStatusWorkflow } from '../app/statusWorkflows';
import { authorNames } from '../comments/authorNames';
import { commentPath } from '../comments/dto';
import { ApiError, apiErrors, errorResponse, parseJsonBody, type ApiErrorCode } from '../comments/http';
import { listPage } from '../comments/listPage';
import { limitWindow } from '../comments/rateLimits';
import { idempotencyKeySchema, textSchema } from '../comments/validation';
import type { DbComment } from '../db/schema';
import { authenticateRestToken, type McpCredential } from '../mcp/credentials';
import { commentPageCursor, formatCommentPageCursor } from '../repo/commentPage';
import { getCommentsStore } from '../repo/commentsStore';
import { memberActor, workspaceMemberAccess } from '../review/actor';
import { getProjectComment, replyToProjectComment, setProjectCommentArchived, setProjectCommentWorkflowStatus } from '../review/comments';
import { listPublishedFeedback, publishedReviewReader, reviewSessionIdPattern } from '../review/publishedFeedback';
import { itemAuthorName } from '../review/dto';
import { apiPageLimit, apiRateLimitPolicy, apiRequestLimit, apiRequestWindowSeconds, operationScopes, replyBody, statusBody, type feedbackDetail } from './contract';

const resolutions: Record<ApiErrorCode, string> = {
    invalid_request: 'Correct the request using the operation in /api/v1/openapi.json.',
    forbidden: 'Check the operation permission and the token owner’s current project access.',
    bot_detected: 'Check the request and retry from an approved client.',
    not_found: 'Verify the resource ID and that the token owner can access it.',
    conflict: 'Check the current thread. Reuse an idempotency key only with its original input.',
    review_session_closed: 'Start a new review session before submitting more feedback.',
    review_session_full: 'Send the current review before starting a new one.',
    too_large: 'Reduce the request body to the stated size limit and retry.',
    unsupported_media_type: 'Send a valid JSON body with Content-Type: application/json.',
    rate_limited: 'Wait for the number of seconds in Retry-After before trying again.',
    unavailable: 'Retry later. Use the same idempotency key and input when retrying a write.',
    server_error: 'Retry later. Use the same idempotency key and input when retrying a write.',
    comments_disabled: 'Ask a project admin to check the project’s comment settings.',
    sign_in_required: 'Create a token in Account → API tokens, then send Authorization: Bearer <token>.'
};

const requestLimit = { key: 'requests', windowSeconds: apiRequestWindowSeconds, limit: apiRequestLimit,
    reason: 'too_fast', message: 'REST API request limit reached.' } as const;
const realm = 'Bearer realm="uier REST API"';

async function projectAccess(credential: McpCredential, id: string) {
    if (!credential.projectIds.includes(id)) return null;
    const project = await getProject(credential.workspaceId, id);
    if (!project || project.id !== id) return null;
    const actor = await memberActor(project, credential.userId);
    if (actor?.kind !== 'member') return null;
    return { project, actor: { ...actor, agent: { credentialId: credential.id, name: credential.name, kind: 'credential' as const } } };
}

function summary(comment: DbComment, workflow: StatusWorkflow, reviewSession?: Awaited<ReturnType<ReturnType<typeof publishedReviewReader>>>) {
    const first = comment.thread?.items?.[0];
    return {
        id: comment.id, path: commentPath(comment), statusId: statusForComment(workflow, comment).id,
        archivedAt: comment.archivedAt ?? null, ...(comment.archivedAt && comment.archiveStatusId ? { archiveStatusId: comment.archiveStatusId } : {}),
        createdAt: comment.createdAt ?? null, ...(reviewSession ? { reviewSession } : {}),
        excerpt: !first?.deletedAt && typeof first?.text === 'string' ? first.text.slice(0, 200) : null
    };
}

async function detail(comment: DbComment, workflow: StatusWorkflow): Promise<z.output<typeof feedbackDetail>> {
    const names = await authorNames([comment]);
    const items = Array.isArray(comment.thread?.items) ? comment.thread.items : [];
    const messages = items.filter(item => item?.id != null).map(item => ({
        id: String(item.id),
        createdAt: item.createdAt ?? null,
        deleted: Boolean(item.deletedAt),
        author: item.deletedAt ? null : itemAuthorName(item, names),
        text: item.deletedAt ? null : item.text ?? ''
    }));
    return { ...summary(comment, workflow, await publishedReviewReader()(comment)), messages };
}

function restRoute<P>(operation: keyof typeof operationScopes, run: (request: Request, params: P, token: McpCredential) => Promise<unknown>) {
    const scope = operationScopes[operation];
    return async (request: Request, context: { params: Promise<P> }) => {
        // Access request-time data outside the API error boundary so Next can defer prerendering.
        const authorization = request.headers.get('authorization');
        let response: Response;
        let remaining: number | undefined;
        let resetAt = 0;
        let missingScope = false;
        try {
            const token = await authenticateRestToken(authorization);
            const now = Math.floor(Date.now() / 1000);
            const { id, resetsInSeconds } = limitWindow(requestLimit, now);
            const count = await getCommentsStore().incrementCounterAndGet(`rest:${token.id}`, id, requestLimit.limit, requestLimit.windowSeconds + 300);
            resetAt = now + resetsInSeconds;
            remaining = count === null ? 0 : requestLimit.limit - count;
            if (count === null)
                throw apiErrors.rateLimited(requestLimit.message, Math.max(0, resetAt - Math.floor(Date.now() / 1000)), requestLimit.reason);
            missingScope = !token.scopes.includes(scope);
            if (missingScope) throw apiErrors.forbidden(`This operation requires ${scope}.`);
            response = Response.json(await run(request, await context.params, token));
        } catch (error) {
            response = errorResponse(error, resolutions[error instanceof ApiError ? error.code : 'server_error']);
            if (response.status === 401) response.headers.set('WWW-Authenticate', realm);
            if (missingScope) response.headers.set('WWW-Authenticate', `${realm}, error="insufficient_scope", scope="${scope}"`);
        }
        response.headers.set('RateLimit-Policy', apiRateLimitPolicy);
        if (remaining !== undefined) {
            const seconds = Math.max(0, resetAt - Math.floor(Date.now() / 1000));
            response.headers.set('RateLimit', `"rest-token";a=${remaining};w=${seconds}`);
        }
        response.headers.set('Cache-Control', 'private, no-store');
        return response;
    };
}

export const listProjects = restRoute('listProjects', async (_request, _params, token) => {
    const member = await workspaceMemberAccess(token.workspaceId, token.userId);
    if (!member) return { items: [] };
    const projects = await Promise.all(token.projectIds.map(id => getProject(token.workspaceId, id)));
    return { items: projects.flatMap(project => project && member.canAccess(project) ? [{ id: project.id, name: project.name }] : []) };
});

type ProjectParams = { projectId: string };
type ThreadParams = ProjectParams & { feedbackId: string };

async function requireProject(token: McpCredential, id: string) {
    const access = await projectAccess(token, id);
    if (!access) throw apiErrors.notFound('Project not found.');
    return access;
}

export const listStatuses = restRoute<ProjectParams>('listStatuses', async (_request, { projectId }, token) => {
    const { project } = await requireProject(token, projectId);
    return { items: orderedStatuses(await loadStatusWorkflow(project)).map(({ id, label, category, description }) => ({ id, label, category, description })) };
});

export const listFeedback = restRoute<ProjectParams>('listFeedback', async (request, { projectId }, token) => {
    const { project, actor } = await requireProject(token, projectId);
    const params = new URL(request.url).searchParams;
    if (!params.has('limit')) params.set('limit', '25');
    const page = listPage(params)!;
    if (page.limit > apiPageLimit) throw apiErrors.invalidRequest(`Maximum page size is ${apiPageLimit}.`);
    const reviewSessionId = params.get('reviewSessionId') ?? undefined;
    if (reviewSessionId !== undefined && !reviewSessionIdPattern.test(reviewSessionId)) throw apiErrors.invalidRequest('Invalid review session ID.');
    const [rows, workflow] = await Promise.all([
        listPublishedFeedback(project, actor, { ...page, limit: page.limit + 1, reviewSessionId }, request.signal), loadStatusWorkflow(project)
    ]);
    const last = rows.length > page.limit ? rows[page.limit - 1]?.comment : undefined;
    return {
        items: rows.slice(0, page.limit).map(({ comment, reviewSession }) => summary(comment, workflow, reviewSession)),
        next: last ? formatCommentPageCursor(commentPageCursor(last)) : null
    };
});

/** Resolve visibility before processing a write receipt. The mutation still checks access on each retry. */
async function requireWebsiteFeedback(token: McpCredential, projectId: string, feedbackId: string) {
    const access = await requireProject(token, projectId);
    const comment = await getProjectComment(access.project, access.actor, feedbackId);
    if (!comment) throw apiErrors.notFound();
    return { ...access, comment };
}

export const getFeedback = restRoute<ThreadParams>('getFeedback', async (_request, { projectId, feedbackId }, token) => {
    const { project, comment } = await requireWebsiteFeedback(token, projectId, feedbackId);
    return detail(comment, await loadStatusWorkflow(project));
});

function retryKey(request: Request, credential: McpCredential) {
    const key = idempotencyKeySchema.safeParse(request.headers.get('Idempotency-Key'));
    if (!key.success) throw apiErrors.invalidRequest('Supply an Idempotency-Key of 16 to 128 letters, digits, underscores or hyphens.');
    return sha256Hex(`rest:${credential.id}:${key.data}`);
}

export const reply = restRoute<ThreadParams>('reply', async (request, { projectId, feedbackId }, token) => {
    const { project, actor } = await requireWebsiteFeedback(token, projectId, feedbackId);
    const key = retryKey(request, token);
    const { text } = await parseJsonBody(request, replyBody.extend({ text: textSchema }), 16_384);
    const comment = await replyToProjectComment(request, project, actor, feedbackId, { text, idempotencyKey: key });
    return detail(comment, await loadStatusWorkflow(project));
});

export const updateStatus = restRoute<ThreadParams>('updateStatus', async (request, { projectId, feedbackId }, token) => {
    const { project, actor } = await requireWebsiteFeedback(token, projectId, feedbackId);
    const key = retryKey(request, token);
    const input = await parseJsonBody(request, statusBody, 16_384);
    const comment = 'archived' in input
        ? await setProjectCommentArchived(project, actor, feedbackId, input.archived, key)
        : await setProjectCommentWorkflowStatus(project, actor, feedbackId, input.statusId, key);
    return detail(comment, await loadStatusWorkflow(project));
});
