import { commentPriority, priorities, MAX_FEEDBACK_SEARCH, type CommentPriority } from '@uier/toolbar/triage';
import type { CommentsView, PeopleFilter, StatusFilter } from './commentLabels';
import { commentDateParams, parseCommentDateFilter, type CommentDateFilter } from './commentDateFilter';

export type CommentsQuery = {
    q?: string;
    priority?: CommentPriority;
    label?: string;
    reviewSessionId?: string;
    groupBy?: 'reviewSession';
    environment?: string;
    author?: string;
    unread?: boolean;
    view: CommentsView;
    /** Active (not done, the default), Open, In progress, Ready to verify, Done or All in the list (the board shows every status side by side) */
    status: StatusFilter;
    archive?: 'only';
    people: PeopleFilter;
    /** A page (relative URL), a section (`/blog/*`) or every page */
    page?: string;
    date?: CommentDateFilter;
};

/** The comments query from the page's search params (unknown values fall back to the defaults) */
export function parseCommentsQuery(params: Record<string, string | string[] | undefined>): CommentsQuery {
    const value = (name: string) => {
        const raw = params[name];
        return typeof raw === 'string' ? raw : undefined;
    };
    const people = value('people');
    const status = value('status');
    const page = value('page');
    // Older toolbar and app links used Archive as the status filter.
    const archive = value('archive') === 'only' || status === 'archived' ? 'only' : undefined;
    return {
        q: value('q')?.slice(0, MAX_FEEDBACK_SEARCH) || undefined,
        priority: priorities.includes(value('priority') as CommentPriority) ? commentPriority(value('priority')) : undefined,
        label: /^label_[a-zA-Z0-9_-]{1,64}$/.test(value('label') ?? '') ? value('label') : undefined,
        reviewSessionId: /^[a-zA-Z0-9_-]{1,72}$/.test(value('reviewSessionId') ?? '') ? value('reviewSessionId') : undefined,
        groupBy: value('groupBy') === 'reviewSession' ? 'reviewSession' : undefined,
        environment: value('environment'),
        author: value('author'),
        unread: value('unread') === 'true',
        view: value('view') === 'board' ? 'board' : 'list',
        status: status === 'open' || status === 'in-progress' || status === 'ready' || status === 'done' || status === 'all' ? status : status === 'active' || !archive ? 'active' : 'all',
        archive,
        people: people === 'assigned' || people === 'unassigned' || people === 'mine' ? people : 'all',
        page: page?.startsWith('/') ? page : undefined,
        date: parseCommentDateFilter(params)
    };
}

/** The page endpoint and board actions use the same string parameters as the URL. */
export function serializeCommentsQuery({ date, ...query }: CommentsQuery): Record<string, string> {
    return Object.fromEntries(Object.entries({ ...query, ...commentDateParams(date) })
        .flatMap(([key, value]) => value === undefined ? [] : [[key, String(value)]]));
}
