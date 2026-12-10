import { z } from 'zod';
import { MAX_TEXT_LENGTH } from '../comments/limits';
import { workflowStatusIdSchema } from '../app/statusWorkflowSchema';
import { statusCategories } from '../app/statusWorkflow';
import type { restScopes } from '../mcp/scopes';

export const apiRoot = '/api/v1';
export const apiPageLimit = 100;
export const apiRequestLimit = 120;
export const apiRequestWindowSeconds = 60;
export const apiRateLimitPolicy = `"rest-token";q=${apiRequestLimit};w=${apiRequestWindowSeconds}`;
export const replyBody = z.strictObject({ text: z.string().min(1).max(MAX_TEXT_LENGTH) });
export const statusBody = z.union([z.strictObject({ statusId: workflowStatusIdSchema }), z.strictObject({ archived: z.boolean() })]);
const project = z.object({ id: z.string(), name: z.string() });
const status = z.object({ id: z.string(), label: z.string(), category: z.enum(statusCategories), description: z.string() });
const summary = z.object({
    id: z.string(), path: z.string(), statusId: z.string(), createdAt: z.string().nullable(),
    excerpt: z.string().nullable(), archivedAt: z.string().nullable(), archiveStatusId: z.string().optional(),
    reviewSession: z.object({ id: z.string(), number: z.number().int().positive(), revision: z.number().int().positive() }).optional()
});
const message = z.object({
    id: z.string(), createdAt: z.string().nullable(), author: z.string().nullable(),
    text: z.string().nullable(), deleted: z.boolean()
});
export const feedbackDetail = summary.extend({ messages: z.array(message) });
export const responses = {
    listProjects: z.object({ items: z.array(project) }),
    listStatuses: z.object({ items: z.array(status) }),
    listFeedback: z.object({ items: z.array(summary), next: z.string().nullable() }),
    getFeedback: feedbackDetail, reply: feedbackDetail, updateStatus: feedbackDetail
};

export const restScopeDescriptions = {
    'feedback:read': 'List projects and workflow statuses, and read website feedback.',
    'feedback:reply': 'Post replies to website feedback.',
    'feedback:status': 'Change workflow status, archive feedback or restore archived feedback.'
} satisfies Record<typeof restScopes[number], string>;

export const operationScopes = {
    listProjects: 'feedback:read',
    listStatuses: 'feedback:read',
    listFeedback: 'feedback:read',
    getFeedback: 'feedback:read',
    reply: 'feedback:reply',
    updateStatus: 'feedback:status'
} as const satisfies Record<keyof typeof responses, typeof restScopes[number]>;
