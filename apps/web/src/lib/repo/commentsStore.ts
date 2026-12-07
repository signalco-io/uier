import type { ProofThreadFilter } from './proofThreadFilter';
import type { ArchiveFilter } from './archiveFilter';
import type { OriginFilter } from './originFilter';
import type { RealtimeComment } from '../realtime/source';
import type { DbComment, DbCommentActivity, DbScreenshot, DbSubmission, DbSyncTombstone, DbThreadItem, DbRecordingUpload, RecordingAttachment, DbReviewRelease, DbReviewSession, DbReviewSessionRecord } from '../db/schema';
import type { VisibilityFilter } from './visibilityFilter';
import { isCosmosConfigured } from '../db/client';
import { isLocalRuntime } from '../comments/environment';
import { createCosmosCommentsStore } from './cosmosCommentsStore';
import { getMemoryCommentsStore } from './memoryCommentsStore';
import type { CommentCandidateOptions, CommentQueryCandidate } from './commentQuerySource';
import type { CommentPageOptions } from './commentPage';

export type StoredComment = {
    comment: DbComment;
    /** Opaque version used for optimistic concurrency (Cosmos `_etag`) */
    etag: string;
};

/** Result of a write that only applies to the version that was read (`etag`) */
export type ConditionalWriteResult = 'ok' | 'conflict' | 'not_found';
export type AppendResult = 'ok' | 'full' | 'not_found';
export type SyncPendingOptions = { limit?: number; after?: string };
export type StoredReviewRecord<T extends DbReviewSessionRecord = DbReviewSessionRecord> = { doc: T; etag: string };
export type ReviewSessionWrite =
    | { operation: 'create'; doc: DbReviewSessionRecord }
    | { operation: 'replace'; doc: DbReviewSessionRecord; etag: string }
    | { operation: 'delete'; id: string; etag: string };
export type ReviewReleaseOptions = { since?: number; limit?: number };
export type ReviewSessionSummaryRecord = Pick<DbReviewSession,
    'id' | 'type' | 'number' | 'authorId' | 'authorName' | 'pendingThreadIds' | 'threadCount' | 'revision' | 'draftId' | 'state' | 'submittedAt'>;

/** Callers cannot turn a worker page into an unbounded cross-partition fetch. */
export function syncPendingPageLimit(options: SyncPendingOptions = {}) {
    const requested = options.limit ?? 100;
    return Number.isFinite(requested) ? Math.max(1, Math.min(1000, Math.trunc(requested))) : 100;
}

/**
 * Persistence of comments. All operations are scoped to a single domain (the Cosmos partition key),
 * except the explicit worker discovery and orphan-image projections.
 */
export type CommentsStore = {
    reviewSessionRecord<T extends DbReviewSessionRecord>(domain: string, id: string): Promise<StoredReviewRecord<T> | null>;
    listReviewSessions(domain: string, options: { limit: number; before?: string; authorId?: string }): Promise<DbReviewSession[]>;
    listReviewSessionRecords(domain: string, ids: readonly string[]): Promise<ReviewSessionSummaryRecord[]>;
    listReviewReleases(domain: string, options?: ReviewReleaseOptions): Promise<DbReviewRelease[]>;
    listReviewReleasesPending(kind: 'integrations' | 'email', limit?: number): Promise<DbReviewRelease[]>;
    listReviewDiscards(limit?: number): Promise<DbReviewSession[]>;
    writeReviewSessionBatch(domain: string, operations: ReviewSessionWrite[]): Promise<'ok' | 'conflict'>;
    deleteReviewSessions(domain: string): Promise<void>;
    /** All authorized compact candidates; budgets fail explicitly, never return a truncated match set. */
    queryCandidates(domain: string, options?: CommentCandidateOptions): Promise<CommentQueryCandidate[]>;
    /** Complete partition metadata for realtime detection, including hard deletions; no message text. */
    listRealtime(domain: string): Promise<RealtimeComment[]>;
    /** Indexed syncKey page, including deletion intents: default 100, maximum 1000, ascending. */
    listSyncPending(options?: SyncPendingOptions): Promise<(DbComment | DbSyncTombstone)[]>;
    /** Delete + deletion intent in one partition transaction under the comment etag. */
    deleteWithTombstone(domain: string, id: string, etag: string, tombstone: DbSyncTombstone): Promise<ConditionalWriteResult>;
    /** Shared discovery acknowledges only the deletion version it durably fanned out. */
    deleteTombstone(domain: string, commentId: string, expectedVersion?: number): Promise<ConditionalWriteResult>;
    /** Durable notification discovery, across projects, without the inbox's display cap. */
    listNotificationPending(): Promise<DbComment[]>;
    /** Canonical view, newest first. Only legacy records use a base-path query-string fallback. */
    list(domain: string, path: string, limit: number, originFilter?: OriginFilter, authorId?: string, archive?: ArchiveFilter): Promise<DbComment[]>;
    /** Website threads across all pages, or every stored thread during project deletion. */
    listAll(domain: string, limit: number, originFilter?: OriginFilter, authorId?: string, archive?: ArchiveFilter, options?: { includeProofs?: boolean }): Promise<DbComment[]>;
    /**
     * One keyset page, newest first by `createdAt` then id: the comments older than `before` that match every filter
     * (visibility included), at most `limit`. Cursor and filters apply before the limit (`commentPage.ts`).
     */
    listPage(domain: string, options: CommentPageOptions): Promise<DbComment[]>;
    /** Exact count over the same live proof predicate as listPage, before cursor and page limit. */
    countProofThreads(domain: string, filter: ProofThreadFilter): Promise<number>;
    /** All thread activity, without message text or images; authoritative badge counts. */
    listActivity(domain: string): Promise<DbCommentActivity[]>;
    /** Exact unfinished, unarchived thread count with visibility applied before aggregation. */
    countOpen(domain: string, visibleTo?: VisibilityFilter): Promise<number>;
    /**
     * The newest `updatedAt` among the partition's threads that `visibleTo` may see (every thread without it), or
     * `undefined`. One aggregate value, never a document list. Every write sets `updatedAt`, so only threads untouched
     * since before it existed are left out. The sidebar orders projects by it on every shell render.
     */
    latestActivity(domain: string, visibleTo?: VisibilityFilter): Promise<string | undefined>;
    /**
     * Comments of the partition last written at or after `since` (epoch milliseconds, compared at
     * Cosmos `_ts` second precision), oldest write first, at most `limit` (1–1000). `changedAt`
     * is that write time in milliseconds. MCP event discovery pages through it.
     */
    listChangedSince(domain: string, since: number, limit: number): Promise<{ comment: DbComment; changedAt: number }[]>;
    get(domain: string, id: string): Promise<StoredComment | null>;
    create(comment: DbComment): Promise<void>;
    getSubmission(domain: string, id: string): Promise<DbSubmission | null>;
    /** Receipt + create/conditional replacement + optional image reference: one partition transaction. */
    commitSubmission(receipt: DbSubmission, comment: DbComment, etag?: string, screenshot?: DbScreenshot, recording?: RecordingAttachment, reviewWrite?: ReviewSessionWrite): Promise<'ok' | 'conflict'>;
    getRecordingUpload(domain: string, id: string): Promise<{ doc: DbRecordingUpload; etag: string } | null>;
    createRecordingUpload(doc: DbRecordingUpload): Promise<void>;
    replaceRecordingUpload(doc: DbRecordingUpload, etag: string): Promise<ConditionalWriteResult>;
    deleteRecordingUpload(domain: string, id: string, etag: string): Promise<ConditionalWriteResult>;
    listRecordingUploads(after?: string): Promise<{ items: { domain: string; id: string }[]; continuation?: string }>;
    /** Replaces the comment only when it was not changed since it was read (`etag`) */
    replace(comment: DbComment, etag: string): Promise<ConditionalWriteResult>;
    /**
     * Deletes the comment only when it was not changed since it was read (`etag`), so a reply
     * appended in the meantime is never deleted with it
     */
    delete(domain: string, id: string, etag: string, reviewWrite?: ReviewSessionWrite): Promise<ConditionalWriteResult>;
    /** Atomically appends a thread item unless the thread already has `maxItems` items */
    appendThreadItem(domain: string, id: string, item: DbThreadItem, maxItems: number, updatedAt: string): Promise<AppendResult>;

    /**
     * Atomically adds one to the counter `id` unless it already reached `limit`. Returns `false`
     * (and changes nothing) when the limit is reached. The counter expires after `ttlSeconds`.
     */
    incrementCounter(domain: string, id: string, limit: number, ttlSeconds: number): Promise<boolean>;
    /** The same atomic increment, returning the new count or null when the limit is reached. */
    incrementCounterAndGet(domain: string, id: string, limit: number, ttlSeconds: number): Promise<number | null>;
    /** The counter `id`'s count, without changing it; 0 when it does not exist (or expired) */
    getCounter(domain: string, id: string): Promise<number>;

    /** The domain's next comment number (1, 2, 3, ...), atomically: its public id (`#12`) */
    nextCommentNumber(domain: string): Promise<number>;
    /** Only when the whole partition goes (project deletion); thread deletes keep the numbers. */
    deleteSequence(domain: string): Promise<void>;

    /** A bounded cross-partition metadata page for the scheduled orphan sweep; never loads pixels. */
    listScreenshotsBefore(before: string, continuation?: string): Promise<{
        items: { domain: string; commentId: string; itemId?: string; etag: string }[]; continuation?: string;
    }>;

    /** Bounded legacy backfill and Blob orphan sweep; absent on the local memory store. */
    migrateScreenshots?(): Promise<{ migrated: number; failed: number }>;
    sweepScreenshotBlobs?(now: number): Promise<{ removed: number; failed: number }>;

    /** Stores a comment's screenshot (a document of its own in the comment's partition) */
    createScreenshot(screenshot: DbScreenshot): Promise<void>;
    /** Atomically swaps image reference and comment metadata, conditional on the authorized comment version. */
    replaceScreenshot(comment: DbComment, etag: string, screenshot: DbScreenshot): Promise<ConditionalWriteResult>;
    getScreenshot(domain: string, commentId: string, itemId?: string): Promise<DbScreenshot | null>;
    /** Deletes a comment's screenshot; nothing when there is none */
    deleteScreenshot(domain: string, commentId: string, etag?: string, itemId?: string): Promise<void>;
};

let warnedAboutMemoryStore = false;

/**
 * Cosmos DB when `COSMOSDB_CONNECTION_STRING` or `COSMOSDB_ENDPOINT` is set (see `db/client.ts`).
 * Locally (`next dev`, e2e tests) without either, an in-memory store. Anywhere else that is an error.
 */
export function getCommentsStore(): CommentsStore {
    if (isCosmosConfigured())
        return createCosmosCommentsStore();

    if (!isLocalRuntime())
        throw new Error('COSMOSDB_CONNECTION_STRING or COSMOSDB_ENDPOINT is required outside local development.');

    if (!warnedAboutMemoryStore) {
        warnedAboutMemoryStore = true;
        console.warn('[comments] Cosmos DB is not configured - using an in-memory comments store (data is lost on restart).');
    }

    return getMemoryCommentsStore();
}
