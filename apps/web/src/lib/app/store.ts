import type { Container, DeleteOperation, JSONObject, OperationInput, SqlParameter } from '@azure/cosmos';
import { cosmosDataContainerApp, isCosmosConfigured } from '../db/client';
import { isLocalRuntime } from '../comments/environment';
import type { AppDoc } from './model';
import { appPointOperation, cosmosPoint, cosmosQueryAll } from '../db/diagnostics';

export type StoredDoc<T> = {
    doc: T;
    /** Opaque version for optimistic concurrency (Cosmos `_etag`) */
    etag: string;
};

export type ReplaceResult = 'ok' | 'conflict' | 'not_found';
export type AppMutation =
    | { kind: 'create'; doc: AppDoc & Record<string, unknown> }
    | { kind: 'replace'; doc: AppDoc & Record<string, unknown>; etag: string }
    | { kind: 'delete'; pk: string; id: string; etag: string };

function mutationPartition(operations: AppMutation[]) {
    const docs = operations.map(op => op.kind === 'delete' ? op : op.doc);
    const pk = singlePartition(docs);
    if (operations.length > 100 || new Set(docs.map(doc => doc.id)).size !== docs.length
        || Buffer.byteLength(JSON.stringify(operations)) > 1_800_000)
        throw new Error('Invalid access transaction size');
    return pk;
}

type FieldValue = string | number | boolean;

export type DocQuery<TType extends string> = {
    type: TType;
    /** Partition key; without it the query spans all partitions */
    pk?: string;
    /** Equality filters on top-level fields */
    where?: Record<string, FieldValue>;
    /** Bounded worker scans; absent preserves existing callers' complete-list behavior. */
    limit?: number;
    orderBy?: 'id' | 'nextAttemptAt';
    /** Newest first for time-prefixed ids such as access events; only with `orderBy: 'id'`. */
    descending?: boolean;
    /** Exclusive cursor in the query's id order (ids below it when `descending`). */
    afterId?: string;
    nameContains?: string;
    targetId?: string;
    /** Only due delivery rows. Always parameterized, never raw query text. */
    dueBefore?: string;
    /** One-time adoption of expiry on old delivery rows; excludes already migrated records. */
    missingTtl?: boolean;
};

export type DocCount<TType extends string> = Pick<DocQuery<TType>, 'type' | 'pk' | 'where' | 'dueBefore' | 'missingTtl'>;

/**
 * Persistence of the app's own documents (`app` container, partition key `/pk`). Every document
 * has a `type`; related documents share a partition (e.g. a workspace with its members and
 * projects), so most queries are single-partition.
 */
export type AppStore = {
    get<T extends AppDoc>(pk: string, id: string): Promise<StoredDoc<T> | null>;
    /** Returns `false` when a document with the same id already exists in the partition */
    create<T extends AppDoc>(doc: T): Promise<boolean>;
    /**
     * Creates documents of one partition together (a transactional batch): all of them, or none and
     * `false` when one of them already exists
     */
    createAll(docs: AppDoc[]): Promise<boolean>;
    /** Atomically replaces a guard document and deletes a versioned document in its partition. */
    replaceAndDelete<T extends AppDoc>(guard: T, guardEtag: string, target: StoredDoc<AppDoc>): Promise<ReplaceResult>;
    /** Conditional mixed batch; any conflict rolls back the entire batch. */
    transact(operations: AppMutation[]): Promise<boolean>;
    /** Replaces the document only when it was not changed since it was read (`etag`) */
    replace<T extends AppDoc>(doc: T, etag: string): Promise<ReplaceResult>;
    /** Returns `false` when the document does not exist */
    delete(pk: string, id: string): Promise<boolean>;
    /** Identifiers only, for cleanup of a retired account or workspace partition. */
    partitionIds(pk: string): Promise<string[]>;
    query<T extends AppDoc>(query: DocQuery<T['type']>): Promise<T[]>;
    /** Exact count over the complete match set, without loading documents or a TOP cap. */
    count<T extends AppDoc>(query: DocCount<T['type']>): Promise<number>;
};

function errorCode(error: unknown): number | string | undefined {
    return typeof error === 'object' && error !== null && 'code' in error
        ? (error as { code?: number | string }).code
        : undefined;
}

/** All documents share one partition key, which is returned */
function singlePartition(docs: Pick<AppDoc, 'id' | 'pk'>[]) {
    const pk = docs[0]?.pk;
    if (!pk || docs.some(doc => doc.pk !== pk))
        throw new Error('createAll needs documents of one partition');
    return pk;
}

/** Removes Cosmos system properties (`_rid`, `_self`, `_etag`, `_attachments`, `_ts`) */
function withoutSystemProperties<T>(resource: Record<string, unknown>): T {
    return Object.fromEntries(Object.entries(resource).filter(([key]) => !key.startsWith('_'))) as T;
}

const fieldPattern = /^[A-Za-z][A-Za-z0-9]*$/;

function validateQueryBounds(input: { limit?: number; orderBy?: string; dueBefore?: string; afterId?: string; descending?: boolean }) {
    if (input.limit !== undefined && (!Number.isSafeInteger(input.limit) || input.limit < 1 || input.limit > 1000))
        throw new Error('Invalid document query limit');
    if (input.orderBy !== undefined && input.orderBy !== 'id' && input.orderBy !== 'nextAttemptAt')
        throw new Error('Invalid document query order');
    if (input.descending && input.orderBy !== 'id') throw new Error('Invalid document query order');
    if (input.dueBefore !== undefined && !Number.isFinite(Date.parse(input.dueBefore))) throw new Error('Invalid document query deadline');
    if (input.afterId !== undefined && (input.orderBy !== 'id' || typeof input.afterId !== 'string'
        || input.afterId.length < 1 || input.afterId.length > 256 || /[\p{Cc}]/u.test(input.afterId))) throw new Error('Invalid document query cursor');
}

function appQueryOperation(kind: 'query' | 'count', input: DocQuery<string>) {
    return `app.${kind}.${input.type}.${[...Object.keys(input.where ?? {}).sort(),
        ...(input.dueBefore ? ['due'] : []), ...(input.missingTtl ? ['missingTtl'] : []),
        ...(input.afterId ? ['afterId'] : []), ...(input.descending ? ['descending'] : []), ...(input.nameContains !== undefined ? ['nameContains'] : []),
        ...(input.targetId !== undefined ? ['targetId'] : [])].join('-') || 'all'}`;
}

function appQuerySpec({ type, pk, where = {}, limit, orderBy, descending, dueBefore, afterId, missingTtl, nameContains, targetId }: DocQuery<string>, count = false) {
    validateQueryBounds({ limit, orderBy, dueBefore, afterId, descending });
    const conditions = ['c.type = @type'];
    if (missingTtl) conditions.push('NOT IS_DEFINED(c.ttl)');
    const parameters: SqlParameter[] = [{ name: '@type', value: type }];
    if (pk) {
        conditions.push('c.pk = @pk');
        parameters.push({ name: '@pk', value: pk });
    }
    Object.entries(where).forEach(([field, value], index) => {
        if (!fieldPattern.test(field))
            throw new Error(`Unsupported query field "${field}"`);
        conditions.push(`c.${field} = @p${index}`);
        parameters.push({ name: `@p${index}`, value });
    });
    if (dueBefore !== undefined) {
        conditions.push('c.nextAttemptAt <= @dueBefore');
        parameters.push({ name: '@dueBefore', value: dueBefore });
    }
    if (afterId !== undefined) {
        conditions.push(descending ? 'c.id < @afterId' : 'c.id > @afterId');
        parameters.push({ name: '@afterId', value: afterId });
    }
    if (targetId !== undefined) {
        conditions.push('ARRAY_CONTAINS(c.targetIds, @targetId)');
        parameters.push({ name: '@targetId', value: targetId });
    }
    if (nameContains !== undefined) {
        conditions.push('CONTAINS(c.nameKey, @nameContains)');
        parameters.push({ name: '@nameContains', value: nameContains.slice(0, 80).toLowerCase() });
    }
    if (limit !== undefined) parameters.push({ name: '@limit', value: limit });
    return {
        query: `SELECT ${count ? 'VALUE COUNT(1)' : `${limit === undefined ? '' : 'TOP @limit '}*`} FROM c WHERE ${conditions.join(' AND ')}${!count && orderBy ? ` ORDER BY c.${orderBy} ${descending ? 'DESC' : 'ASC'}` : ''}`,
        parameters
    };
}

export function createCosmosAppStore(container: () => Container = cosmosDataContainerApp): AppStore {
    const point = <T>(operation: string, pk: string, call: () => Promise<T>, replaceDocumentType?: string) =>
        cosmosPoint(call, { operation: `app.${operation}.${appPointOperation(pk)}`, container: container().id, partition: 'single', replaceDocumentType });
    return {
        async get<T extends AppDoc>(pk: string, id: string) {
            try {
                const response = await cosmosPoint(() => container().item(id, pk).read<Record<string, unknown>>(),
                    { operation: `app.get.${appPointOperation(pk)}`, container: container().id, partition: 'single' });
                if (!response.resource || !response.etag)
                    return null;
                return { doc: withoutSystemProperties<T>(response.resource), etag: response.etag };
            } catch (error) {
                if (errorCode(error) === 404)
                    return null;
                throw error;
            }
        },
        async create(doc) {
            try {
                await point('create', doc.pk, () => container().items.create(doc));
                return true;
            } catch (error) {
                if (errorCode(error) === 409)
                    return false;
                throw error;
            }
        },
        async createAll(docs) {
            const pk = singlePartition(docs);
            const operations: OperationInput[] = docs.map(doc => ({ operationType: 'Create', resourceBody: doc }));
            try {
                const response = await point('batch', pk, () => container().items.batch(operations, pk));
                // A failed transaction reports the failing operation's status; the others are 424
                const codes = [response.code, ...(response.result ?? []).map(result => result.statusCode)]
                    .filter((code): code is number => typeof code === 'number');
                if (codes.includes(409))
                    return false;
                if (response.result?.length !== docs.length || codes.some(code => code < 200 || code >= 300))
                    throw new Error(`Creating ${docs.length} documents failed (${codes.join(', ')})`);
                return true;
            } catch (error) {
                // The SDK wraps transaction failures in Error.cause
                const code = errorCode(error) ?? (error instanceof Error ? errorCode(error.cause) : undefined);
                if (code === 409)
                    return false;
                throw error;
            }
        },
        async replaceAndDelete(guard, guardEtag, target) {
            const pk = singlePartition([guard, target.doc]);
            if (guard.id === target.doc.id) throw new Error('The guard and target must differ');
            // DeleteOperationInput omits ifMatch; the SDK's serialized DeleteOperation supports it.
            const deletion: DeleteOperation = { operationType: 'Delete', id: target.doc.id, ifMatch: target.etag };
            const operations: OperationInput[] = [
                { operationType: 'Replace', id: guard.id, resourceBody: guard, ifMatch: guardEtag },
                deletion
            ];
            try {
                const response = await point('batch', pk, () => container().items.batch(operations, pk));
                const codes = [response.code, ...(response.result ?? []).map(result => result.statusCode)]
                    .filter((code): code is number => typeof code === 'number');
                if (codes.includes(412)) return 'conflict';
                if (codes.includes(404)) return 'not_found';
                if (response.result?.length !== operations.length || codes.some(code => code < 200 || code >= 300))
                    throw new Error('Conditional member removal failed');
                return 'ok';
            } catch (error) {
                const code = errorCode(error) ?? (error instanceof Error ? errorCode(error.cause) : undefined);
                if (code === 412) return 'conflict';
                if (code === 404) return 'not_found';
                throw error;
            }
        },
        async transact(operations) {
            const pk = mutationPartition(operations);
            const batch: OperationInput[] = operations.map(op => op.kind === 'create'
                ? { operationType: 'Create', resourceBody: JSON.parse(JSON.stringify(op.doc)) as JSONObject }
                : op.kind === 'replace'
                    ? { operationType: 'Replace', id: op.doc.id, resourceBody: JSON.parse(JSON.stringify(op.doc)) as JSONObject, ifMatch: op.etag }
                    : { operationType: 'Delete', id: op.id, ifMatch: op.etag });
            try {
                const response = await point('batch', pk, () => container().items.batch(batch, pk));
                const codes = [response.code, ...(response.result ?? []).map(result => result.statusCode)];
                if (codes.some(code => code === 409 || code === 412 || code === 404)) return false;
                if (response.result?.length !== operations.length || codes.some(code => !code || code < 200 || code >= 300))
                    throw new Error('Access transaction failed');
                return true;
            } catch (error) {
                const code = errorCode(error) ?? (error instanceof Error ? errorCode(error.cause) : undefined);
                if (code === 409 || code === 412 || code === 404) return false;
                throw error;
            }
        },
        async replace(doc, etag) {
            try {
                await point('replace', doc.pk, () => container().item(doc.id, doc.pk).replace(doc, {
                    accessCondition: { type: 'IfMatch', condition: etag }
                }), doc.type);
                return 'ok';
            } catch (error) {
                const code = errorCode(error);
                if (code === 412)
                    return 'conflict';
                if (code === 404)
                    return 'not_found';
                throw error;
            }
        },
        async delete(pk, id) {
            try {
                await point('delete', pk, () => container().item(id, pk).delete());
                return true;
            } catch (error) {
                if (errorCode(error) === 404)
                    return false;
                throw error;
            }
        },
        async partitionIds(pk) {
            return cosmosQueryAll(container().items.query<string>('SELECT VALUE c.id FROM c', { partitionKey: pk }),
                { operation: 'app.partition-ids', container: container().id, partition: 'single' });
        },
        async query<T extends AppDoc>(input: DocQuery<T['type']>) {
            const { pk } = input;
            const resources = await cosmosQueryAll(container().items.query<Record<string, unknown>>(
                appQuerySpec(input), pk ? { partitionKey: pk } : undefined),
                { operation: appQueryOperation('query', input), container: container().id, partition: pk ? 'single' : 'cross' });
            return resources.map(resource => withoutSystemProperties<T>(resource));
        },
        async count<T extends AppDoc>(input: DocCount<T['type']>) {
            const { pk } = input;
            const counts = await cosmosQueryAll(container().items.query<number>(appQuerySpec(input, true), pk ? { partitionKey: pk } : undefined),
                { operation: appQueryOperation('count', input), container: container().id, partition: pk ? 'single' : 'cross' });
            const count = counts[0];
            if (counts.length !== 1 || typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0) throw new Error('Invalid document count response');
            return count;
        }
    };
}

type MemoryEntry = {
    doc: AppDoc;
    version: number;
    /** Milliseconds; emulates Cosmos `_ts` (last modification) for TTL */
    modifiedAt: number;
};

type MemoryState = {
    partitions: Map<string, Map<string, MemoryEntry>>;
    version: number;
};

// Kept on globalThis so the data survives module reloads in `next dev`
const globalForStore = globalThis as typeof globalThis & { __uierAppMemoryStore?: MemoryState };

function memoryState() {
    return globalForStore.__uierAppMemoryStore ??= { partitions: new Map(), version: 0 };
}

function isExpired(entry: MemoryEntry, now: number) {
    const ttl = entry.doc.ttl;
    return typeof ttl === 'number' && ttl > 0 && entry.modifiedAt + ttl * 1000 <= now;
}

function partition(pk: string) {
    const partitions = memoryState().partitions;
    let entries = partitions.get(pk);
    if (!entries) {
        entries = new Map();
        partitions.set(pk, entries);
    }

    const now = Date.now();
    for (const [id, entry] of entries) {
        if (isExpired(entry, now))
            entries.delete(id);
    }
    return entries;
}

function setEntry(doc: AppDoc) {
    partition(doc.pk).set(doc.id, { doc: structuredClone(doc), version: ++memoryState().version, modifiedAt: Date.now() });
}

export function createMemoryAppStore(): AppStore {
    const store: AppStore = {
        async get<T extends AppDoc>(pk: string, id: string) {
            const entry = partition(pk).get(id);
            return entry ? { doc: structuredClone(entry.doc) as T, etag: String(entry.version) } : null;
        },
        async create(doc) {
            if (partition(doc.pk).has(doc.id))
                return false;
            setEntry(doc);
            return true;
        },
        async createAll(docs) {
            const entries = partition(singlePartition(docs));
            if (docs.some(doc => entries.has(doc.id)))
                return false;
            docs.forEach(setEntry);
            return true;
        },
        async replaceAndDelete(guard, guardEtag, target) {
            const entries = partition(singlePartition([guard, target.doc]));
            if (guard.id === target.doc.id) throw new Error('The guard and target must differ');
            const guardEntry = entries.get(guard.id);
            const targetEntry = entries.get(target.doc.id);
            if (!guardEntry || !targetEntry) return 'not_found';
            if (String(guardEntry.version) !== guardEtag || String(targetEntry.version) !== target.etag) return 'conflict';
            // No await between the two writes: the memory transaction has the same atomicity.
            setEntry(guard);
            entries.delete(target.doc.id);
            return 'ok';
        },
        async transact(operations) {
            const entries = partition(mutationPartition(operations));
            for (const op of operations) {
                const entry = entries.get(op.kind === 'delete' ? op.id : op.doc.id);
                if (op.kind === 'create' ? !!entry : !entry || String(entry.version) !== op.etag) return false;
            }
            for (const op of operations) {
                if (op.kind === 'delete') entries.delete(op.id);
                else setEntry(op.doc);
            }
            return true;
        },
        async replace(doc, etag) {
            const entry = partition(doc.pk).get(doc.id);
            if (!entry)
                return 'not_found';
            if (String(entry.version) !== etag)
                return 'conflict';
            setEntry(doc);
            return 'ok';
        },
        async delete(pk, id) {
            return partition(pk).delete(id);
        },
        async partitionIds(pk) { return [...partition(pk).keys()]; },
        async count(input) { return (await this.query(input)).length; },
        async query<T extends AppDoc>({ type, pk, where = {}, limit, orderBy, descending, dueBefore, afterId, missingTtl, nameContains, targetId }: DocQuery<T['type']>) {
            validateQueryBounds({ limit, orderBy, dueBefore, afterId, descending });
            const pks = pk ? [pk] : [...memoryState().partitions.keys()];
            let docs = pks
                .flatMap(key => [...partition(key).values()].map(entry => entry.doc))
                .filter(doc => doc.type === type && (!missingTtl || doc.ttl === undefined) && (afterId === undefined || (descending ? doc.id < afterId : doc.id > afterId))
                    && (targetId === undefined || (Array.isArray((doc as Record<string, unknown>).targetIds) && ((doc as Record<string, unknown>).targetIds as string[]).includes(targetId)))
                    && (nameContains === undefined || String((doc as Record<string, unknown>).nameKey ?? '').includes(nameContains.slice(0, 80).toLowerCase()))
                    && Object.entries(where).every(([field, value]) => (doc as Record<string, unknown>)[field] === value)
                    && (dueBefore === undefined || (typeof (doc as Record<string, unknown>).nextAttemptAt === 'string'
                        && ((doc as Record<string, unknown>).nextAttemptAt as string) <= dueBefore)));
            if (orderBy) docs = docs.sort((a, b) => {
                const left = String((a as Record<string, unknown>)[orderBy] ?? '');
                const right = String((b as Record<string, unknown>)[orderBy] ?? '');
                return orderBy === 'id' ? (left < right ? -1 : left > right ? 1 : 0) : left.localeCompare(right);
            });
            if (descending) docs.reverse();
            return (limit === undefined ? docs : docs.slice(0, limit)).map(doc => structuredClone(doc) as T);
        }
    };
    return store;
}

let warnedAboutMemoryStore = false;

/**
 * Cosmos DB when `COSMOSDB_CONNECTION_STRING` is set. Locally (`next dev`, e2e tests) without it,
 * an in-memory store. Anywhere else a missing connection string is an error.
 */
export function getAppStore(): AppStore {
    if (isCosmosConfigured())
        return createCosmosAppStore();

    if (!isLocalRuntime())
        throw new Error('COSMOSDB_CONNECTION_STRING is required outside local development.');

    if (!warnedAboutMemoryStore) {
        warnedAboutMemoryStore = true;
        console.warn('[app] COSMOSDB_CONNECTION_STRING is not set - using an in-memory app store (data is lost on restart).');
    }
    return createMemoryAppStore();
}

const MAX_UPDATE_ATTEMPTS = 8;

/**
 * Read-modify-write with optimistic concurrency, retried on conflicts. `update` may throw to abort;
 * returns `null` when the document does not exist.
 */
export async function updateDoc<T extends AppDoc>(pk: string, id: string, update: (doc: T) => T, store = getAppStore()): Promise<T | null> {
    for (let attempt = 0; attempt < MAX_UPDATE_ATTEMPTS; attempt++) {
        const stored = await store.get<T>(pk, id);
        if (!stored)
            return null;

        const updated = update(stored.doc);
        const result = await store.replace(updated, stored.etag);
        if (result === 'ok')
            return updated;
        if (result === 'not_found')
            return null;

        await new Promise(resolve => setTimeout(resolve, 10 * (attempt + 1) + Math.random() * 25));
    }
    throw new Error(`Document ${id} changed too often while saving`);
}
