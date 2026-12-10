import { z } from 'zod';
import { apiPageLimit, apiRateLimitPolicy, apiRequestLimit, apiRoot, operationScopes, replyBody, responses, restScopeDescriptions, statusBody } from './contract';

const documentSchema = (schema: z.ZodType) => z.toJSONSchema(schema, { target: 'draft-2020-12' });
const json = (schema: object) => ({ 'application/json': { schema } });
const feedback = '/projects/{projectId}/feedback';
const thread = feedback + '/{feedbackId}';
const parameter = (name: string, where: 'path' | 'query' | 'header', description: string, schema: object = { type: 'string' }) =>
    ({ name, in: where, description, required: where !== 'query', schema });
const projectId = parameter('projectId', 'path', 'Project ID returned by listProjects.');
const feedbackId = parameter('feedbackId', 'path', 'Feedback ID returned by listFeedback.');
const key = parameter('Idempotency-Key', 'header', 'Choose one key per intended write. Retry with the same token, project, key and input. Receipts last 30 days.',
    { type: 'string', pattern: '^[A-Za-z0-9_-]{16,128}$' });
const errors = {
    '400': 'Invalid input', '401': 'Missing, invalid, expired or revoked REST token', '403': 'Insufficient permission',
    '404': 'Resource is missing or inaccessible', '409': 'Conflicting write or idempotency key', '413': 'Request body too large',
    '415': 'Expected application/json', '429': 'Rate limit reached', '500': 'Unexpected server error', '503': 'Temporarily unavailable'
};
type ErrorStatus = keyof typeof errors;
const rateHeaders = {
    'RateLimit-Policy': { description: 'Fixed-window request quota per REST token. Parameters q and w give the quota and window length in seconds.',
        schema: { type: 'string' }, example: apiRateLimitPolicy },
    RateLimit: { description: 'Token budget after this request. Parameters a and w give the available requests and effective window in seconds. Present after the token quota is checked.',
        schema: { type: 'string' }, example: '"rest-token";a=119;w=42' }
};
const bearerChallenge = { schema: { type: 'string' }, description: 'Bearer authentication challenge. When a token lacks the operation permission, scope identifies the required permission.' };

function failure(status: ErrorStatus) {
    return { description: errors[status], content: json({ $ref: '#/components/schemas/Error' }), headers: {
        ...(status === '401' ? { 'RateLimit-Policy': rateHeaders['RateLimit-Policy'] } : rateHeaders),
        ...(['401', '403'].includes(status) ? { 'WWW-Authenticate': bearerChallenge } : {}),
        ...(status === '429' ? { 'Retry-After': { description: 'Seconds before retrying. Takes precedence over RateLimit.', schema: { type: 'integer', minimum: 0 } } } : {})
    } };
}
function operation(operationId: keyof typeof responses, summary: string, description: string, parameters: ReturnType<typeof parameter>[] = [], body?: z.ZodType) {
    const failures: ErrorStatus[] = ['401', '403', '429', '500', '503'];
    if (parameters.some(parameter => parameter.in === 'path')) failures.push('404');
    if (body || parameters.some(parameter => parameter.in === 'query')) failures.push('400');
    if (body) failures.push('409', '413', '415');
    return {
        operationId, summary, description, parameters, security: [{ bearerAuth: [operationScopes[operationId]] }],
        ...(body ? { requestBody: { required: true, content: json(documentSchema(body)) } } : {}),
        responses: {
            '200': { description: 'Success', content: json(documentSchema(responses[operationId])), headers: rateHeaders },
            ...Object.fromEntries(failures.map(status => [status, failure(status)]))
        }
    };
}

export const openapi = {
    openapi: '3.1.1',
    info: { title: 'uier REST API', version: '1.0.0',
        description: `Use a bearer token from [Account → API tokens](/app/account/api-tokens). Choose projects and permissions when creating it. Feedback endpoints operate on website threads. Access follows current project membership and thread visibility. Each token allows up to ${apiRequestLimit} requests per minute. Replies also use the project’s reply limits. Interactive requests act on real project data.` },
    servers: [{ url: apiRoot }],
    externalDocs: { description: 'REST API versioning and deprecation policy', url: 'https://uier.io/developers/api#deprecation-policy' },
    security: [{ bearerAuth: [] }],
    components: { securitySchemes: { bearerAuth: {
        type: 'http', scheme: 'bearer',
        description: 'Create a token in [Account → API tokens](/app/account/api-tokens). Select the projects and permissions required by your integration.',
        'x-uier-scopes': restScopeDescriptions
    } },
        schemas: { Error: { type: 'object', required: ['error', 'message', 'resolution'], properties: { error: { type: 'string' }, message: { type: 'string' },
            resolution: { type: 'string' }, reason: { type: 'string' }, usage: { type: 'string' } } } } },
    paths: {
        '/projects': { get: operation('listProjects', 'List projects', 'Requires feedback:read. Returns the selected projects you can still access.') },
        '/projects/{projectId}/statuses': { get: operation('listStatuses', 'List workflow statuses', 'Requires feedback:read. Use these IDs when updating feedback.', [projectId]) },
        [feedback]: { get: operation('listFeedback', 'List feedback', 'Requires feedback:read. Returns visible threads, newest first, including archived threads. Each thread has its workflow status ID and a separate archive timestamp. Pass next as before until next is null. Reading leaves the thread’s read state alone.', [
            projectId, parameter('limit', 'query', 'Number of threads per page.', { type: 'integer', minimum: 1, maximum: apiPageLimit, default: 25 }),
            parameter('before', 'query', 'Continuation token from the previous response.'),
            parameter('reviewSessionId', 'query', 'Only published feedback in this review session.')
        ]) },
        [thread]: { get: operation('getFeedback', 'Read a feedback thread', 'Requires feedback:read. Deleted messages have null text and author.', [projectId, feedbackId]),
            patch: operation('updateStatus', 'Update feedback status or archive state', 'Requires feedback:status. Send statusId to choose a workflow status or archived to archive or restore. Archive changes retain the workflow status. Returns the thread.', [projectId, feedbackId, key], statusBody) },
        [thread + '/replies']: { post: operation('reply', 'Reply to feedback', 'Requires feedback:reply. Posts a plain text or Markdown reply attributed to the named integration. Returns the thread.', [projectId, feedbackId, key], replyBody) }
    }
};
