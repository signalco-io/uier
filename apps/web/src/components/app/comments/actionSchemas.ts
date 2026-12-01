import { threadLabelIdsSchema, threadLabelModeSchema } from '../../../lib/app/threadLabelSchema';
import { workflowStatusIdSchema } from '../../../lib/app/statusWorkflowSchema';
import { MAX_SCREENSHOT_BYTES } from '../../../lib/comments/limits';
import { priorities } from '@uier/toolbar/triage';
import { reactionIds } from '@uier/toolbar/reactions';
import { feedbackStatusTargets } from '@uier/toolbar/verification';
import { z } from 'zod';
import { projectIdSchema, userIdSchema } from '../../../lib/app/validation';
import { editThreadItemSchema, idempotencyKeySchema, isValidId, textSchema } from '../../../lib/comments/validation';
import { mentionsSchema } from '../../../lib/review/participants';
import { bulkReadSchema } from '../../../lib/comments/bulkRead';
import { assigneeIdsSchema, assignmentModeSchema, agentIdSchema } from '../../../lib/review/assignments';
import { assigneeAgentInputSchema } from '../../../lib/review/assigneeAgentModel';
import { boardSortInputSchema } from '../../../lib/app/boardSortSchema';

export const pullRequestUrlSchema = z.string().trim().min(1).max(2048);
export const commentIdSchema = z.string().refine(isValidId);
export const commentActionSchema = z.object({ projectId: projectIdSchema, commentId: commentIdSchema });
export const sendProjectReviewSchema = z.object({ projectId: projectIdSchema,
    reviewSessionId: z.string().regex(/^[a-zA-Z0-9_-]{1,72}$/),
    draftId: z.string().regex(/^[a-zA-Z0-9_-]{1,72}$/), revision: z.number().int().nonnegative(), idempotencyKey: idempotencyKeySchema });
export const pullRequestCommentActionSchema = commentActionSchema.extend({ url: pullRequestUrlSchema, remove: z.boolean() });
/** Open, In progress or Done; Ready to verify is a fix check request (`verificationCommentAction`) */
export const statusCommentActionSchema = commentActionSchema.extend({ status: z.enum(feedbackStatusTargets) });
export const archiveCommentActionSchema = commentActionSchema.extend({ archived: z.boolean() });
export const privateCommentActionSchema = commentActionSchema.extend({ isPrivate: z.boolean() });
export const assignCommentActionSchema = commentActionSchema.extend({ assigneeId: userIdSchema.nullable() });
export const assignCommentsPeopleActionSchema = commentActionSchema.extend({ assigneeIds: assigneeIdsSchema, mode: assignmentModeSchema });
export const editCommentActionSchema = commentActionSchema.extend({ text: textSchema });
/** Cleaned and limited by `setProjectCommentTitle`; this only bounds the input */
export const titleCommentActionSchema = commentActionSchema.extend({ title: z.string().max(1000) });
export const replyCommentActionSchema = commentActionSchema.extend({ screenshot: z.string().max(Math.ceil(MAX_SCREENSHOT_BYTES / 3) * 4 + 64).optional(),
    recordingId: commentIdSchema.optional(), text: textSchema, mentions: mentionsSchema.optional(), idempotencyKey: idempotencyKeySchema });
export const deleteReplyActionSchema = commentActionSchema.extend({ itemId: commentIdSchema });
/** Add (`reacted`) or remove the member's own emoji reaction to one message, the first one or a reply */
export const reactionCommentActionSchema = deleteReplyActionSchema.extend({ emoji: z.enum(reactionIds), reacted: z.boolean() });
/** One message's new text, the saved text it was edited from and its mentions (the review API's edit) */
export const editReplyActionSchema = deleteReplyActionSchema.extend({ ...editThreadItemSchema.shape, mentions: mentionsSchema.optional() });
export const filterAuthorActionSchema = commentActionSchema.extend({ itemId: commentIdSchema.optional() });
export const readCommentActionSchema = commentActionSchema.extend({ sequence: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER) });
export const readCommentsActionSchema = bulkReadSchema.extend({ projectId: projectIdSchema });
export const notificationActionSchema = z.object({ projectId: projectIdSchema, threadId: commentIdSchema.optional(), enabled: z.boolean() });

export const priorityCommentActionSchema = commentActionSchema.extend({ priority: z.enum(priorities), idempotencyKey: idempotencyKeySchema });
export const agentCommentActionSchema = commentActionSchema.extend({ agent: assigneeAgentInputSchema.nullable(), idempotencyKey: idempotencyKeySchema, agentId: agentIdSchema.optional(), add: z.boolean().optional() });
/** A board column's sort: the column and one of the choices it offers (`boardSortOptions`) */
export const boardSortActionSchema = z.object({ projectId: projectIdSchema }).and(boardSortInputSchema);
/** Whether the board's Archive column is expanded */
export const boardGroupingActionSchema = z.object({ projectId: projectIdSchema, grouped: z.boolean() });
/** A board column under the board's filters (the comments page's query parameters), for Archive all (uier #357) */
export const boardColumnActionSchema = z.object({ projectId: projectIdSchema, params: z.record(z.string().max(100), z.string().max(2000)),
    lane: z.string().min(1).max(160).regex(/^[a-z][a-zA-Z0-9_~\-]*$/),
    dateAt: z.int().positive().refine(value => value <= Date.now()).optional() }).strict();

export const workflowCommentActionSchema = commentActionSchema.extend({ statusId: workflowStatusIdSchema });

export const labelsCommentActionSchema = commentActionSchema.extend({ labelIds: threadLabelIdsSchema, mode: threadLabelModeSchema, idempotencyKey: idempotencyKeySchema });
