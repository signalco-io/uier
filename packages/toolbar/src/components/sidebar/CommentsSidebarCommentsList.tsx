import { useRecording } from '../../recordings';
import { ReactNode, RefObject, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { defaultRangeExtractor, useVirtualizer } from '@tanstack/react-virtual';
import { Stack } from '@uier/ui-primitives/Stack';
import { Button } from '@uier/ui-primitives/Button';
import { cx } from '@uier/ui-primitives/cx';
import { ArrowUpRight, File, MapPin } from '@uier/ui-icons';
import { CommentThread } from '../CommentThread';
import { stopProposalSession } from '../../proposalSession';
import { CommentErrorBoundary } from '../CommentErrorBoundary';
import { CommentsErrorMessage } from '../CommentsErrorMessage';
import { CommentsBootstrapperContext } from '../CommentsBootstrapperContext';
import { commentKey, useComments } from '../../hooks/useComments';
import { CommentComposer } from '../CommentComposer';
import { useAnnounce } from '../Announcer';
import { useCommentPlacement } from '../../hooks/useCommentItemRects';
import { commentLink } from '../../review';
import { CommentItem } from '../@types/Comments';
import { CommentsFilter } from './CommentsFilter';
import { pageLabel } from './LocationPicker';
import { useMessages, type Messages } from '../../i18n';
import type { useInboxComments } from './useInboxComments';

/** How long the search waits after the last keystroke before it announces the count */
const countAnnouncementDelayMs = 500;

/** A card's height until it is measured */
const estimatedCardHeight = 240;
/** The space between cards */
const cardGap = 8;
/** Cards rendered above and below the visible ones, so J and K always find the next one */
const overscan = 4;
/** How close to the last loaded card (in cards) the next page starts loading */
const loadMoreAhead = 5;

/** J and K ask the list for a card by its index (`data-uier-inbox-index`); it scrolls there and focuses it */
export const inboxFocusEvent = 'uier:inbox-focus';

function emptyText(filter: CommentsFilter, t: Messages) {
    const where = (filter.page ?? 'current') === 'current' ? t.inbox.onThisPage : '';
    if (filter.keywords?.trim()) {
        return t.inbox.noMatches(where);
    }
    if (filter.unread) return t.inbox.noUnread(where);
    if (filter.archived && filter.status === 'all') return t.inbox.noArchived(where);
    switch (filter.status) {
        case 'open': return t.inbox.noOpen(where);
        case 'in-progress': return t.inbox.noInProgress(where);
        case 'ready': return t.inbox.noReady(where);
        case 'resolved': return t.inbox.noDone(where);
        case 'all': return t.inbox.noComments(where);
        default: return t.inbox.noActive(where);
    }
}

/**
 * "Show on page" for an open comment of this page, only while its pin can be placed (the same
 * placement as the pin: nothing for an element that is gone or hidden on this device)
 */
function ShowOnPage({ comment, onShowOnPage }: { comment: CommentItem; onShowOnPage: (commentId: string) => void }) {
    const { rects } = useCommentPlacement(comment.position);
    const t = useMessages();
    if (!rects.length) {
        return null;
    }

    return (
        <Button
            size="xs"
            variant="plain"
            className="ml-auto shrink-0 text-muted-foreground hover:text-foreground pointer-coarse:min-h-11"
            startDecorator={<MapPin size={14} aria-hidden="true" />}
            onClick={() => onShowOnPage(comment.id)}>
            {t.inbox.showOnPage}
        </Button>
    );
}

/** A card's bottom row: Reply on the left, where the thread is on the right (uier #527); hidden with neither */
function CardFooter({ children }: { children: ReactNode }) {
    return <div className="flex min-w-0 items-center gap-2 border-t px-2 py-1 empty:hidden">{children}</div>;
}

/** A line of an outline: the avatars' grey, which shows on the card (the muted surface does not) */
const outlineLineClassName = 'h-3 rounded-sm bg-accent';

/**
 * A card's outline where a card is loading, with the card's own rows and their heights (the touch ones too): the
 * header (the status pill and the number), the author beside the avatar, two lines of text and Reply at the left of
 * the bottom row. Nothing that depends on the comment or on what the person may do with it. It pulses, and is
 * still with reduced motion. Decorative: the list's status says what is loading.
 */
function CardOutline() {
    return (
        <div data-slot="skeleton" className="rounded-xl border bg-card motion-safe:animate-pulse">
            <div className="flex flex-col gap-2 px-4 py-3">
                <div className="flex min-h-7 items-center gap-2 pointer-coarse:min-h-11">
                    <span className="h-6 w-16 rounded-full border pointer-coarse:h-11" />
                    <span className={cx(outlineLineClassName, 'w-6')} />
                </div>
                <div className="flex gap-2">
                    <span className="size-6 shrink-0 rounded-full border bg-accent" />
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                        <div className="flex h-6 items-center pointer-coarse:h-11"><span className={cx(outlineLineClassName, 'w-28')} /></div>
                        <span className={cx(outlineLineClassName, 'w-full')} />
                        <span className={cx(outlineLineClassName, 'w-3/5')} />
                    </div>
                </div>
            </div>
            <div className="border-t px-2 py-1">
                <div className="flex h-7 items-center px-2 pointer-coarse:h-11"><span className={cx(outlineLineClassName, 'w-14')} /></div>
            </div>
        </div>
    );
}

/** Card outlines where the cards go while they load: the first load, or one under the list for its next page */
function LoadingCards({ count }: { count: number }) {
    return (
        <div aria-hidden="true" data-uier-inbox-loading="" className="flex flex-col gap-2">
            {Array.from({ length: count }, (_, index) => <CardOutline key={index} />)}
        </div>
    );
}

/**
 * Share the target page's draft and send lock with its pin, even from another page. Close reply is a cross in the
 * text box, left of Send (uier #526); the draft stays.
 */
function InboxReply({ comment, onClose }: { comment: CommentItem; onClose: () => void }) {
    const { reply } = useComments();
    const recording = useRecording();
    const announce = useAnnounce();
    const t = useMessages();
    if (comment.pending) return null;
    return <div className="border-t">
        <CommentComposer commentId={comment.id} label={t.inbox.reply} placeholder={t.thread.replyPlaceholder} submitLabel={t.thread.postReply} draftKey={comment.id}
            autoFocus error={reply.error} recording={recording} onDiscard={recording.discard} close={{ label: t.inbox.closeReply, onClose }} onSubmit={async (text, mentions) => {
                const sentRecording = recording.current();
                await reply.mutateAsync({ commentId: comment.id, text, mentions, recording: sentRecording });
                recording.clear(sentRecording);
                announce(t.thread.replyPosted);
            }} />
    </div>;
}

/** Lucide's reply (the UI kit has none), drawn like the kit's icons; the app's Reply has the same icon */
function ReplyIcon({ size = 14 }: { size?: number }) {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
            <path d="M20 18v-2a4 4 0 0 0-4-4H4" />
            <path d="m9 17-5-5 5-5" />
        </svg>
    );
}

/** The card: the thread, then its bottom row with Reply on the left and `place` (Show on page, or its page) on the right */
function InboxThread({ comment, place }: { comment: CommentItem; place: ReactNode }) {
    // Mount the mutation/query hooks only after Reply is opened, keeping long lists light.
    const [replying, setReplying] = useState(false);
    const replyRef = useRef<HTMLButtonElement>(null);
    const closedRef = useRef(false);
    const t = useMessages();
    // Closing the reply gives the focus back to Reply
    useEffect(() => {
        if (replying || !closedRef.current) return;
        closedRef.current = false;
        replyRef.current?.focus();
    }, [replying]);
    return <>
        <CommentThread commentItem={comment}>
            {replying && <InboxReply comment={comment} onClose={() => { closedRef.current = true; setReplying(false); }} />}
        </CommentThread>
        <CardFooter>
            {!replying && <Button ref={replyRef} variant="plain" size="xs" disabled={comment.pending} onClick={() => { stopProposalSession(); setReplying(true); }}
                className="shrink-0 text-muted-foreground hover:text-foreground pointer-coarse:min-h-11"
                startDecorator={<ReplyIcon />}
                {...{ 'data-uier-reply': '' }}>{t.inbox.reply}</Button>}
            {place}
        </CardFooter>
    </>;
}

/** Where another page's comment is: a link that opens its thread there, in the review */
function OtherPage({ comment }: { comment: CommentItem }) {
    const { review } = useContext(CommentsBootstrapperContext);
    const t = useMessages();
    if (comment.source?.available === false) {
        return <p className="m-0 ml-auto min-w-0 truncate px-2 font-mono text-xs text-muted-foreground">{comment.path} · {t.thread.sourceUnavailable}</p>;
    }

    return (
        <>
            {/* Opens the thread on its original permitted origin, including grouped aliases */}
            <a
                href={commentLink(comment, review)}
                className="ml-auto flex min-w-0 items-center gap-1.5 rounded-md p-2 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11">
                <span className="sr-only">{t.inbox.openOn}</span>
                <File size={14} aria-hidden="true" className="shrink-0" />
                <span className="truncate font-mono">{comment.sourcePath ?? comment.path}</span>
                <ArrowUpRight size={14} aria-hidden="true" className="shrink-0" />
            </a>
        </>
    );
}

/**
 * Where the list starts in its scroll area: below the filters and the drafts, which can change their height
 * (wrapping, a draft added), so it is measured again whenever something above it or the area resizes
 */
function useScrollMargin(listRef: RefObject<HTMLElement | null>, scrollRef: RefObject<HTMLElement | null>) {
    const [margin, setMargin] = useState(0);
    useLayoutEffect(() => {
        const list = listRef.current;
        const scroller = scrollRef.current;
        if (!list || !scroller) return;
        const measure = () => setMargin(Math.round(list.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop));
        measure();
        const observer = new ResizeObserver(measure);
        for (let node: Element | null = list; node && node !== scroller; node = node.parentElement) {
            observer.observe(node);
            for (let sibling = node.previousElementSibling; sibling; sibling = sibling.previousElementSibling) observer.observe(sibling);
        }
        observer.observe(scroller);
        return () => observer.disconnect();
    }, [listRef, scrollRef]);
    return margin;
}

/**
 * The cards, virtualized: only those in view (and a few around them) are rendered, measured as they render, so a
 * long inbox stays light. The card with the focus stays rendered while it scrolls away (a reply being written, menus).
 * Near the end the next page of the list loads (`useMoreSiteComments`, or `useMorePageComments` for This page).
 */
function VirtualCards({ comments, scrollRef, more, renderCard }: {
    comments: CommentItem[];
    scrollRef: RefObject<HTMLElement | null>;
    more: ReturnType<typeof useInboxComments>['more'];
    renderCard: (comment: CommentItem, position: { index: number; setSize: number }) => ReactNode;
}) {
    const listRef = useRef<HTMLDivElement>(null);
    const scrollMargin = useScrollMargin(listRef, scrollRef);
    const [focused, setFocused] = useState<string>();
    const focusedIndex = focused === undefined ? -1 : comments.findIndex(comment => commentKey(comment) === focused);
    const virtualizer = useVirtualizer({
        count: comments.length,
        getScrollElement: () => scrollRef.current,
        estimateSize: () => estimatedCardHeight,
        gap: cardGap,
        overscan,
        scrollMargin,
        getItemKey: index => commentKey(comments[index]!),
        rangeExtractor: range => {
            const indexes = defaultRangeExtractor(range);
            return focusedIndex >= 0 && !indexes.includes(focusedIndex) ? [...indexes, focusedIndex].sort((a, b) => a - b) : indexes;
        }
    });
    const items = virtualizer.getVirtualItems();
    const last = items.at(-1)?.index ?? -1;

    // The next page, once the reader is near the end of what is loaded
    const nearEnd = last >= comments.length - 1 - loadMoreAhead;
    useEffect(() => {
        if (nearEnd && more.hasMore && !more.loading && !more.error) more.loadMore();
    }, [nearEnd, more.hasMore, more.loading, more.error, comments.length]);

    // J and K (`CommentsGlobal`): the card at an index, scrolled to first when it is not rendered
    const [pendingFocus, setPendingFocus] = useState<number>();
    const cardAt = (index: number) => listRef.current?.querySelector<HTMLElement>(`[data-uier-inbox-index="${index}"]`);
    useEffect(() => {
        const list = listRef.current;
        if (!list) return;
        const focusCard = (event: Event) => {
            const index = (event as CustomEvent<number>).detail;
            const card = cardAt(index);
            if (card) {
                card.focus({ preventScroll: true });
                card.scrollIntoView({ block: 'nearest' });
                return;
            }
            virtualizer.scrollToIndex(index, { align: 'auto' });
            setPendingFocus(index);
        };
        list.addEventListener(inboxFocusEvent, focusCard);
        return () => list.removeEventListener(inboxFocusEvent, focusCard);
    }, [virtualizer]);
    useEffect(() => {
        if (pendingFocus === undefined) return;
        const card = cardAt(pendingFocus);
        if (!card) return;
        card.focus({ preventScroll: true });
        card.scrollIntoView({ block: 'nearest' });
        setPendingFocus(undefined);
    });

    const setSize = more.hasMore ? -1 : comments.length;
    return (
        <div ref={listRef} role="feed" aria-busy={more.loading} data-uier-inbox-list="" data-count={comments.length}
            className="relative w-full" style={{ height: virtualizer.getTotalSize() }}
            onFocus={event => {
                const card = (event.target as Element).closest<HTMLElement>('[data-uier-card-key]');
                if (card) setFocused(card.dataset.uierCardKey);
            }}>
            {items.map(item => {
                const comment = comments[item.index]!;
                return (
                    <div key={item.key} data-index={item.index} data-uier-card-key={item.key as string} ref={virtualizer.measureElement}
                        className="absolute top-0 left-0 w-full" style={{ transform: `translateY(${item.start - scrollMargin}px)` }}>
                        {renderCard(comment, { index: item.index, setSize })}
                    </div>
                );
            })}
        </div>
    );
}

type CommentsSidebarCommentsListProps = {
    inbox: ReturnType<typeof useInboxComments>;
    filter: CommentsFilter;
    /** The inbox's scroll area, which the list is virtualized in */
    scrollRef: RefObject<HTMLElement | null>;
    onShowOnPage: (commentId: string) => void;
    /** Lists every page (from "this page" with nothing to show) */
    onShowAllPages: () => void;
};

/**
 * The inbox's comments for the chosen pages, newest first. A comment of this page can be shown
 * on its pin; another page's links to its thread there. With nothing on this page, it offers the
 * other pages' matching comments.
 */
export function CommentsSidebarCommentsList({ inbox, filter, scrollRef, onShowOnPage, onShowAllPages }: CommentsSidebarCommentsListProps) {
    const { comments, state, scope, otherCount, siteCapped, isCurrentPage, loading, more } = inbox;
    const t = useMessages();
    const searching = Boolean(filter.keywords?.trim());

    // Nothing listed yet, but older pages may have some: load them (a filter that matches only older comments)
    const empty = !state.isPending && !(state.error && !comments) && !comments?.length;
    useEffect(() => {
        if (empty && more.hasMore && !more.loading && !more.error) more.loadMore();
    }, [empty, more.hasMore, more.loading, more.error]);

    // The count is announced once the typing stopped and the lists have loaded, so screen readers
    // don't hear a count for every keystroke
    const countMessage = searching ? t.inbox.found(comments?.length ?? 0) : '';
    const [announcedCount, setAnnouncedCount] = useState('');
    useEffect(() => {
        if (loading) {
            return;
        }
        const timeout = window.setTimeout(() => setAnnouncedCount(countMessage), countAnnouncementDelayMs);
        return () => window.clearTimeout(timeout);
    }, [countMessage, filter.keywords, loading]);

    // Cards on their way: the first load and the older pages of a list with nothing yet, or the next page under the list
    const firstLoading = state.isPending || (empty && more.hasMore && !more.error);
    const moreLoading = Boolean(comments?.length) && more.loading;

    let content: ReactNode;
    if (firstLoading) {
        content = <LoadingCards count={3} />;
    } else if (state.error && !comments) {
        content = (
            <Stack spacing={1} alignItems="start" className="p-1 text-sm">
                <CommentsErrorMessage error={state.error} />
                <Button variant="outlined" size="sm" onClick={() => state.refetch()}>{t.common.retry}</Button>
            </Stack>
        );
    } else if (!comments?.length) {
        content = (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
                <p className="m-0">{emptyText(filter, t)}</p>
                {scope === 'current' && otherCount > 0 && (
                    <Button size="sm" variant="outlined" onClick={onShowAllPages}>
                        {t.inbox.showOnOtherPages(otherCount)}
                    </Button>
                )}
            </div>
        );
    } else {
        content = (
            <VirtualCards comments={comments} scrollRef={scrollRef} more={more} renderCard={(comment, { index, setSize }) => (
                <CommentErrorBoundary commentId={comment.id}>
                    {/* J and K move between the cards (focusable for that), R, S and A act on the one with the focus */}
                    <article aria-label={comment.number !== undefined ? t.inbox.commentNumber(comment.number) : t.inbox.comment} tabIndex={-1} data-uier-thread-scope=""
                        aria-posinset={index + 1} aria-setsize={setSize} data-uier-inbox-index={index}
                        className="scroll-my-3 overflow-hidden rounded-xl border bg-card outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        <InboxThread comment={comment} place={isCurrentPage(comment)
                            ? !comment.archivedAt && !comment.resolved && comment.position.type !== 'page' && <ShowOnPage comment={comment} onShowOnPage={onShowOnPage} />
                            : <OtherPage comment={comment} />} />
                    </article>
                </CommentErrorBoundary>
            )} />
        );
    }

    return (
        <section aria-label={pageLabel(scope, t)}>
            <Stack spacing={2}>
                {content}
                {/* The next page on its way, or why it did not come */}
                {moreLoading && <LoadingCards count={1} />}
                {more.error && (
                    <Stack spacing={1} alignItems="start" className="p-1 text-sm">
                        <CommentsErrorMessage error={more.error} />
                        <Button variant="outlined" size="sm" onClick={() => more.loadMore()}>{t.common.retry}</Button>
                    </Stack>
                )}
                {siteCapped && <div className="px-1 text-xs text-muted-foreground">{t.inbox.olderNotListed}</div>}
            </Stack>
            {/* What is loading, once for all the outlines; always there, so the next page is announced too */}
            <div role="status" className="sr-only">
                {firstLoading || moreLoading ? t.inbox.loading : ''}
            </div>
            {/* Always there, so screen readers announce the count when a search changes it */}
            <div role="status" className="sr-only">
                {announcedCount}
            </div>
        </section>
    );
}
