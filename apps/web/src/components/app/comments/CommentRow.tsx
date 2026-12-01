'use client';
import { ReviewSessionChip } from './ReviewSessionChip';
import { createContext, useContext } from 'react';

import { useAppI18n } from '@/src/lib/i18n/client';

import { useRef, type MouseEvent, type ReactNode } from 'react';
import { GitPullRequestIcon, LockIcon, ReplaceIcon } from 'lucide-react';
import { commentKindIcon, commentKindLabel } from '@uier/toolbar/feedback-types';
import { localizedKindLabel } from './kindLabel';
import { FeedbackTypeIcon } from '../FeedbackTypeIcon';
import { assigneeAgents, commentAssignees } from '@uier/toolbar/agents';
import { useAgentWorking } from '@uier/toolbar/agent-working';
import { markdownPlainText } from '@uier/toolbar/markdown';
import { cn } from '@/src/lib/utils';
import type { ProjectCommentView } from '../../../lib/app/projectComments';
import { ColorText } from './ColorText';
import { RelativeTime } from './DateTime';
import { SelectComment } from './TriageSelection';
import { AssigneeAvatars } from './AgentAvatar';
import { AssigneeCard } from './AssigneeCard';
import { AuthorAvatar } from './AuthorAvatar';
import { defaultStatusWorkflow, statusForComment, workflowStatusLabel } from '../../../lib/app/statusWorkflow';
import { commentStatus, StateDot } from './CommentStatus';
import { ThreadLabelBadge } from '../ThreadLabelBadge';
import { PriorityLabel } from './PriorityFlag';
import { commentPullRequestLinks, PullRequestCard } from './ThreadPullRequests';
import { ProjectMark } from '../projects/ProjectMark';
import { relativePagePath } from './pageFilter';


/** The row's title: the thread's AI title, else the first line of the first message */
export function commentTitle(comment: ProjectCommentView) {
    if (comment.deleted) return 'Comment deleted';
    if (comment.title) return comment.title;
    // The words without their Markdown: `**Fixed** in [abc1234](…)` reads "Fixed in abc1234"
    const line = markdownPlainText(comment.displayText, comment.displayMentions).split('\n').map(text => text.trim()).find(Boolean);
    return line ?? (comment.anchor.type === 'text' ? comment.anchor.text : '');
}

/** The id of a row's link, to give it the focus back */
export const BoardRowScope = createContext('');
export const commentRowId = (id: string) => `comment-row-${id}`;

/**
 * One comment in the inbox list or on the board. The title line: unread, who wrote it (`AuthorAvatar`: its tooltip
 * names them), number, title (`commentTitle`) and age. The meta line: the page path, private, a linked pull request (`PullRequestCard`: hovering or tapping it lists the thread's pull requests),
 * priority other than Normal (its flag, named for assistive tech), status (Open too; a board card leaves it to its
 * column), then at its right end who it is assigned to (`AssigneeCard`: each assignee's avatar with its agents' marks on
 * its edge; hovering them shows the assignees and their agents). The meta line starts under the title, so the path lines up
 * with "#12 …"; the selection box (`SelectComment`) sits before it, under the author. The box shows only while the row is
 * hovered, focused or selecting (a long press selects the row on a touch screen), but keeps its room, so nothing moves when it appears. The whole row opens the thread (a link to `?comment=<id>`, so it can also
 * open in a new tab).
 */
export function CommentRow({ comment, href, selected, onOpen, card = false, preview = false, actions, describedBy, keyShortcuts, project, projectId, projectUrl, tabbable = true }: {
    comment: ProjectCommentView;
    href: string;
    /** Its thread is open (`opened`), or shown beside the list until another is chosen (`beside`, wide layouts only) */
    selected?: 'opened' | 'beside';
    /** Opens the thread in place; without it, the link navigates */
    onOpen?: (event: MouseEvent<HTMLAnchorElement>) => void;
    /** A board card: bordered, a title of up to two lines, no status (its column says it); its link is not dragged on its own */
    card?: boolean;
    /** The copy of a card that follows the pointer while it is dragged: its link has no id */
    preview?: boolean;
    /**
     * Controls at the end of the first line (the board card's Move). They place themselves above the link that
     * covers the row (`relative z-10`) and take no room while visually hidden (`sr-only`).
     */
    actions?: ReactNode;
    /** The id of what else assistive tech reads for the link (a board card's keyboard shortcut) */
    describedBy?: string;
    /** The keys that act on the focused link (`aria-keyshortcuts`) */
    keyShortcuts?: string;
    /** The project's name, where rows of several projects are listed together (My work) */
    project?: string;
    /** The thread's project: with it, the linked pull request mark shows the pull requests on hover or tap */
    projectId?: string;
    /** The project's first address, for its icon beside `project` (`ProjectMark`; its initial without one) */
    projectUrl?: string;
    /**
     * Its link and selection box are in the Tab order. The inbox list keeps only one row there (a roving
     * tab stop) and moves between rows with the arrow keys.
     */
    tabbable?: boolean;
}) {
    const rowScope = useContext(BoardRowScope);
    const { t } = useAppI18n();
    const people = commentAssignees(comment);
    // An attached AI agent is working on the thread now: the same live state as the avatars' spinner
    const working = useAgentWorking(people.flatMap(person => assigneeAgents(person).map(agent => agent.workingUntil)));
    const userId = comment.assignedUserId;
    const status = commentStatus(comment);
    const unread = Boolean(comment.activity?.unread);
    const title = comment.deleted ? t("Comment deleted") : commentTitle(comment);
    const pullRequests = commentPullRequestLinks(comment);
    // The row's buttons repeat on every row: their names end with the thread they act on (and its project in My work)
    const subject = comment.number === undefined ? t("comment “{title}”", { title }) : t("comment #{number}", { number: comment.number });
    const fullSubject = project ? t("{subject} in {project}", { subject, project }) : subject;
    const link = useRef<HTMLAnchorElement>(null);
    // A click on the author's or a mouse click on the assignee's avatars or the pull request mark opens the thread like the rest of the row, modifier keys and all
    const openFromAvatars = (event: MouseEvent) => link.current?.dispatchEvent(new window.MouseEvent('click', {
        bubbles: true, cancelable: true, view: window, button: event.button,
        ctrlKey: event.ctrlKey, metaKey: event.metaKey, shiftKey: event.shiftKey, altKey: event.altKey
    }));
    return (
        <div data-comment-row="" className={cn('group/row relative flex min-w-0 gap-2.5 rounded-lg px-3 py-2.5 transition-colors hover:bg-muted/60 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring',
            selected === 'opened' && 'bg-muted hover:bg-muted',
            selected === 'beside' && '@3xl/comments:bg-muted @3xl/comments:hover:bg-muted',
            // On dark the surface is as dark as the column: the page's black sets a card apart from it
            card && 'border bg-card hover:bg-muted/40 dark:bg-background dark:hover:bg-muted/40',
            // Selected for a bulk action
            'has-[[data-slot=checkbox][data-checked]]:bg-muted/60',
            // A long press selects a row that has a box on a touch screen: no text selection or link menu there
            'pointer-coarse:has-[[data-slot=checkbox]]:select-none pointer-coarse:has-[[data-slot=checkbox]]:[-webkit-touch-callout:none]')}>
            {working && <WorkingBorder card={card} />}
            {/* The unread dot overlays the row's top right corner, above its age (uier #330, #360): it takes no room, so
                reading the row moves nothing and the padding is the same on both sides (uier #354) */}
            {/* It fades and scales in and out as the thread is marked unread or read, rather than blinking (uier #371) */}
            {(unread || Boolean(comment.activity?.lastOtherSequence)) && (
                <span aria-hidden="true" data-unread-dot={unread ? '' : undefined}
                    className={cn('pointer-events-none absolute top-1 right-1 size-2 rounded-full bg-[hsl(var(--brand-accent))] transition-[opacity,scale] duration-150 ease-out motion-reduce:transition-none',
                        unread ? 'scale-100 opacity-100' : 'scale-50 opacity-0')} />
            )}
            {/* Two columns: the author over the selection box, then the title over the meta line, so the page path lines up with "#12 …" */}
            <div className="grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1">
                {/* Who wrote it starts the title line, before "#12 …"; centred on its first line */}
                <span className="relative flex h-5 shrink-0 items-center">
                    <AuthorAvatar author={comment.author} deleted={comment.deleted} onPress={openFromAvatars} />
                </span>
                <div className="flex min-w-0 items-baseline gap-2">
                    <a ref={link} id={preview ? undefined : commentRowId(rowScope + comment.id)} href={href} onClick={onOpen} aria-current={selected === 'opened' ? 'true' : undefined} draggable={card ? false : undefined}
                        aria-describedby={describedBy} aria-keyshortcuts={keyShortcuts}
                        tabIndex={tabbable ? undefined : -1}
                        className={cn('min-w-0 flex-1 text-sm outline-none after:absolute after:inset-0 after:rounded-lg', card ? 'line-clamp-2 break-words' : 'truncate',
                            unread ? 'font-semibold' : 'font-medium', comment.deleted && 'text-muted-foreground')}>
                        {comment.number !== undefined && <>
                            <span className="font-mono text-xs font-normal text-muted-foreground tabular-nums">
                                <span className="sr-only">{t("Comment ")}</span>#{comment.number}
                            </span>{' '}
                        </>}
                        {comment.number === undefined && <span className="sr-only">{t("Comment: ")}</span>}
                        {comment.deleted ? title : <ColorText text={title} />}
                        {unread && <span className="sr-only">{t(", unread")}</span>}
                    </a>
                    <span className="shrink-0 text-xs whitespace-nowrap text-muted-foreground tabular-nums"><RelativeTime value={comment.createdAt} short /></span>
                    {actions}
                </div>
                {Boolean(comment.labels?.length) && <div className="col-start-2 flex min-w-0 flex-wrap gap-1" role="group" aria-label={t('Labels')}>
                    {comment.labels!.map(label => <ThreadLabelBadge key={label.id} label={label} />)}
                </div>}
                {/* The selection box, under the author's own avatar. The slot stays when the box is hidden or absent, so the
                    path never moves */}
                <span className="col-start-1 flex h-5 w-5 items-center justify-center self-center"><SelectComment comment={comment} tabbable={tabbable} /></span>
                <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
                    <p className="m-0 flex min-w-0 flex-1 items-center gap-1.5">
                        {comment.kind !== 'comment' && <span role="img" aria-label={localizedKindLabel(comment.kind, comment.feedbackType, t)} title={localizedKindLabel(comment.kind, comment.feedbackType, t)} className="flex shrink-0">
                            {comment.kind === 'rewrite' ? <ReplaceIcon aria-hidden="true" className="size-3.5" /> : <FeedbackTypeIcon icon={commentKindIcon(comment.kind, comment.feedbackType)} className="size-3.5" />}
                        </span>}
                        {/* Its project's icon beside the project's name, where rows of several projects are listed together (uier #339) */}
                        {project && <ProjectMark name={project} projectId={projectId} url={projectUrl} />}
                        <span className="truncate">
                            {project && <><span className="font-medium text-foreground">{project}</span><span aria-hidden="true"> · </span></>}
                            <span className="sr-only">{t("Page ")}</span>
                            {/* Relative to the base path of the project's address (`/articles` under `https://example.com/cms`) */}
                            <span className="font-mono">{relativePagePath(comment.path, comment.source.base)}</span>
                        </span>
                    </p>
                    <div className="flex min-h-5 shrink-0 items-center gap-2">
                        <ReviewSessionChip review={comment.reviewSession} interactive={Boolean(projectId) && !project && !preview} />
                        {comment.private && <LockIcon aria-label={t("Private")} className="size-3 shrink-0" />}
                        {/* Hovering or tapping the mark shows the pull requests; the dragged copy of a card and a row without its project keep the plain mark */}
                        {pullRequests.length > 0 && (preview || !projectId
                            ? <GitPullRequestIcon aria-label={t("Linked pull request")} className="size-3.5" />
                            : <PullRequestCard projectId={projectId} comment={comment} links={pullRequests} subject={fullSubject} tabbable={tabbable} onPress={openFromAvatars} />)}
                        {/* Normal is the default: only a priority that differs gets its flag */}
                        {comment.priority !== 'normal' && <PriorityLabel priority={comment.priority} />}
                        {/* Every row says its status (Active mixes them); a board card's column (named for assistive tech) already does */}
                        {!card && (
                            <span className="inline-flex items-center gap-1 whitespace-nowrap text-foreground">
                                <StateDot status={status} />
                                <span className="sr-only">{t("Status: ")}</span>
                                {workflowStatusLabel(statusForComment(comment.workflow ?? defaultStatusWorkflow, comment), t)}
                            </span>
                        )}
                        {/* The right end: the assignees. The dragged copy of a card is inert: its avatars need no card */}
                        {people.length > 0 && (preview
                            ? <AssigneeAvatars assignees={people} userId={userId} />
                            : <AssigneeCard assignees={people} userId={userId} subject={fullSubject} tabbable={tabbable} onPress={openFromAvatars} />)}
                    </div>
                </div>
            </div>
        </div>
    );
}

/**
 * The working border's ray, as dash patterns on an edge 100 long. A stroke cannot take a gradient along its path, so
 * the ray is 16 equally faint strokes, each longer than the one before and all ending at its head: where more of them
 * overlap it is brighter, so it fades out along its tail. The shorter ones stop just short of the tip, which softens it.
 */
const ray = { length: 24, tip: 1, strokes: 16 };
const rayDashes = Array.from({ length: ray.strokes }, (_, index) => {
    const part = (index + 1) / ray.strokes;
    const length = ray.length * part * part;
    const tip = ray.tip * (1 - part * part);
    // Two decimals, so the server and every browser write the same attribute
    const fixed = (value: number) => Math.round(value * 100) / 100;
    return `0 ${fixed(ray.length - length - tip)} ${fixed(length)} ${fixed(100 - ray.length + tip)}`;
});

/**
 * While an AI agent works on the thread, a ray of light travels around the row's or card's edge over a faint full
 * outline, so active work stands out in a long list or column without shouting (uier #514, #515): a short In progress
 * (sky) highlight that fades out along its tail. It is the one moving gradient the brand allows (BRAND.md, "Motion"),
 * so use it for nothing else; with reduced motion the outline is a still, full border. The strokes stay within the
 * outer 2px (over a card's 1px border), so no scroller clips them: their centre line is the padding edge on a card
 * and 1px in on a list row.
 */
function WorkingBorder({ card }: { card: boolean }) {
    return (
        <svg aria-hidden="true" focusable="false" data-agent-working-border=""
            className={cn('pointer-events-none absolute overflow-visible fill-none stroke-[hsl(var(--brand-in-progress))]',
                card ? 'inset-0 size-full' : 'inset-px size-[calc(100%-2px)]')}>
            <rect width="100%" height="100%" rx="9" strokeWidth="1" className="opacity-15 motion-reduce:opacity-100 motion-reduce:[stroke-width:2px]" />
            {/* The strokes inherit the group's moving dash offset: one animation for the whole ray */}
            <g data-agent-working-ray="" strokeWidth="1.5" strokeOpacity="0.07"
                className="animate-[agent-working-border_5s_linear_infinite] motion-reduce:hidden">
                {rayDashes.map(dashes => <rect key={dashes} width="100%" height="100%" rx="9" pathLength="100" strokeDasharray={dashes} />)}
            </g>
        </svg>
    );
}
