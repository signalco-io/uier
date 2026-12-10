'use client';

import { useId, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { Popper } from '@uier/ui-primitives/Popper';
import { IconButton } from '@uier/ui-primitives/IconButton';
import { Button } from '@uier/ui-primitives/Button';
import { Stack } from '@uier/ui-primitives/Stack';
import { cx } from '@uier/ui-primitives/cx';
import { Row } from '@uier/ui-primitives/Row';
import { ArrowDownToLine, ArrowUp, Check, Delete, Edit, ExternalLink, FileText, Link, Mail, MoreHorizontal, Mute, MyLocation, Paperclip, Pin, PinOff, Undo, User, Verified, Volume2 } from '@uier/ui-icons';
import type { AttachMenu } from './CommentAttach';
import { useToolbarPortalContainer } from './CommentsBootstrapperContext';
import { destructiveTextClassName, floatingShadowClassName } from './@types/Comments';
import { useIconTooltip } from './IconTooltip';
import { commentPriority, priorities, type CommentPriority } from '../triage';
import { keepMovedFocus, toolbarSurface, usePopoverTriggerPress } from '../toolbarReview';
import { moveFocusInMenu } from '../focusKeys';
import { useMessages } from '../i18n';
import { useInkContainer } from './InkScope';

/** The first message's own options: the first message is the thread, so they share its menu (uier #470) */
export type FirstMessageActions = {
    /** Edit, Reattach comment and Delete wait while the message is saving or being deleted */
    disabled?: boolean;
    onEdit?: () => void;
    /** Pick the thread's element or text again (a thread on its own page) */
    onReattach?: () => void;
    /** Deleting asks first, with `confirmText` (e.g. "Delete this comment and your 2 replies?") */
    delete?: { confirmText: string; onDelete: () => void };
    /** Attach: what may still be added to it (`CommentAttach`), shown under the item (uier #528) */
    attach?: AttachMenu;
};

export type ThreadMenuActions = {
    message?: FirstMessageActions;
    /** "Unassigned" / "Assigned to Ana": opens the people under the header */
    assign?: { label: string; onAssign: () => void };
    priority?: { value: CommentPriority | undefined; pending: boolean; onChange: (priority: CommentPriority) => void };
    /** Request verification (or a new check) opens the form in the thread */
    verify?: { label: string; onRequest: () => void };
    follow?: { following: boolean; pending: boolean; onToggle: () => void };
    mute?: { muted: boolean; pending: boolean; onToggle: () => void };
    archive?: { archived: boolean; pending: boolean; onToggle: () => void;
        destinations?: { id: string; label: string; description: string; selected: boolean; onChoose: () => void }[] };
    markUnread?: { pending: boolean; onMarkUnread: () => void };
    /** Copy issue and Copy link (uier #528); the link waits for an available source */
    copy?: { pending: boolean; onCopyIssue: () => void; linkAvailable: boolean; onCopyLink: () => void };
    /** The thread in the signed-in uier app (`/app/projects/<code>?comment=<id>`), opened in a new tab; members only */
    openInApp?: { href: string };
};

/** An item with a line under its name: as tall as its two lines, the icon beside the first */
const describedItemClassName = 'h-auto items-start py-1.5 text-left [&>span:first-child]:mt-0.5';

function MenuButton({ icon, buttonRef, onClick, disabled, label, href, title, className, children, ...rest }: { icon?: ReactNode; buttonRef?: Ref<HTMLButtonElement>; onClick: () => void; disabled?: boolean; label?: string; href?: string; title?: string; className?: string; children: ReactNode; 'aria-expanded'?: boolean; 'aria-controls'?: string; 'data-uier-attach-evidence'?: string; 'data-uier-copy'?: string }) {
    return (
        <Button {...rest} ref={buttonRef} variant="plain" size="sm" fullWidth className={cx('justify-start gap-2.5', className)}
            startDecorator={icon && <span className="flex size-4 shrink-0 items-center justify-center" aria-hidden="true">{icon}</span>}
            aria-label={label} title={title} disabled={disabled} onClick={onClick}
            // A link opens in a new tab, like Options → View project
            {...href ? { href, target: '_blank', rel: 'noopener noreferrer' } : {}}>
            {children}
        </Button>
    );
}

/**
 * Thread options, the last of the header's actions: the first message's Edit and Reattach comment, the
 * triage and email controls, then Delete, so an opened thread shows its messages and reply box first and
 * its top has one menu (uier #470). Each item is there only for those who may use it (the API's
 * permissions); with none, there is no menu. Delete asks first, in the menu. A popover inside the
 * toolbar's shadow root, like `CommentThreadItemMenu` (a reply's More options); in the inbox it opens in
 * the ink scope, so it stays dark like the thread it belongs to.
 */
export function CommentThreadMenu({ className, actions, triggerRef }: { className?: string; actions: ThreadMenuActions; triggerRef?: Ref<HTMLButtonElement> }) {
    const container = useToolbarPortalContainer(useInkContainer());
    const t = useMessages();
    const [open, setOpen] = useState(false);
    const [choosingPriority, setChoosingPriority] = useState(false);
    const [choosingAttach, setChoosingAttach] = useState(false);
    const attachGroupId = useId();
    const [confirming, setConfirming] = useState(false);
    const firstRef = useRef<HTMLButtonElement>(null);
    const confirmRef = useRef<HTMLButtonElement>(null);
    const triggerPress = usePopoverTriggerPress();
    // The edit form and reattachment panel take focus as they open.
    const leaveFocus = useRef(false);
    const requestVerification = useRef<(() => void) | undefined>(undefined);
    useLayoutEffect(() => () => { requestVerification.current = undefined; }, []);
    const { triggerProps, tooltip } = useIconTooltip(t.thread.options);
    const { message, assign, priority, verify, follow, mute, markUnread, archive, openInApp, copy } = actions;
    const edit = message?.onEdit, reattach = message?.onReattach, remove = message?.delete;
    const attach = message?.attach?.items.length ? message.attach : undefined;
    if (!edit && !reattach && !attach && !remove && !assign && !priority && !verify && !follow && !mute && !markUnread && !archive && !openInApp && !copy) return null;
    const close = () => { setOpen(false); setChoosingPriority(false); setChoosingAttach(false); setConfirming(false); };
    const run = (action: () => void) => { close(); action(); };
    const current = commentPriority(priority?.value);

    // Radix props passed through the Popper to the popover content
    const contentProps = {
        onOpenAutoFocus: (event: Event) => {
            event.preventDefault();
            const target = event.target;
            const first = firstRef.current;
            if (first && !first.disabled) first.focus();
            else if (target instanceof HTMLElement) target.querySelector<HTMLElement>('button:not(:disabled), a[href]')?.focus();
        },
        onCloseAutoFocus: (event: Event) => {
            const request = requestVerification.current;
            requestVerification.current = undefined;
            if (!leaveFocus.current && !request) {
                keepMovedFocus(event);
                return;
            }
            leaveFocus.current = false;
            event.preventDefault();
            // As with Ready to verify in the status menu, open the form after the menu closes.
            request?.();
        }
    };
    let first = true;
    const takeFirst = () => { const ref = first ? firstRef : undefined; first = false; return ref; };

    return <>
        <Popper
            container={container}
            open={open}
            onOpenChange={next => { if (next) setOpen(true); else close(); }}
            align="end"
            aria-label={t.thread.options}
            // Like a menu: ↑ and ↓ move between its buttons
            onKeyDown={event => { if (event.key === 'Escape') event.stopPropagation(); else moveFocusInMenu(event); }}
            // Bounded by the window's room on its side and scrolling inside, so every item (Delete last) stays reachable on a short screen
            {...toolbarSurface('uier-thread-menu', cx('z-[70] max-h-[var(--radix-popover-content-available-height)] w-60 max-w-[calc(100vw-1rem)] overflow-y-auto overscroll-contain rounded-xl p-1', floatingShadowClassName))}
            trigger={(
                <IconButton
                    ref={triggerRef}
                    size="xs"
                    variant="plain"
                    className={className}
                    aria-label={t.thread.options}
                    data-uier-thread-control=""
                    // Saved anchors on the old Copy button open this menu instead (`legacyToolbarAnchors.ts`)
                    data-uier-thread-options=""
                    onPointerDownCapture={triggerPress.onPointerDown}
                    {...triggerProps}>
                    <MoreHorizontal size={16} />
                </IconButton>
            )}
            {...contentProps}
            {...{ onPointerDownOutside: triggerPress.onPointerDownOutside }}>
            {confirming && remove ? (
                <Stack spacing={1} className="p-2">
                    <p className="m-0 text-sm text-foreground">{remove.confirmText}</p>
                    <Row spacing={1} justifyContent="end">
                        <Button variant="plain" size="sm" onClick={close}>{t.common.cancel}</Button>
                        <Button ref={confirmRef} variant="outlined" size="sm" className={destructiveTextClassName} onClick={() => run(remove.onDelete)}>
                            {t.common.delete}
                        </Button>
                    </Row>
                </Stack>
            ) : <Stack>
                {edit && (
                    <MenuButton buttonRef={takeFirst()} icon={<Edit size={16} />} disabled={message?.disabled} onClick={() => { leaveFocus.current = true; run(edit); }}>{t.common.edit}</MenuButton>
                )}
                {reattach && (
                    <MenuButton buttonRef={takeFirst()} icon={<MyLocation size={16} />} label={t.thread.reattach} disabled={message?.disabled} onClick={() => { leaveFocus.current = true; run(reattach); }}>{t.thread.reattachMenu}</MenuButton>
                )}
                {/* An image pasted with the keyboard on it or its items attaches it. Its items are a layer of their own
                    (`aria-controls`), so a comment on one of them opens them again; each names itself (`data-anchor`).
                    Attach and Copy are in spans, so the other items keep their places among the menu's buttons and
                    divs, and comments saved on them before keep their items (docs/toolbar-review.md) */}
                {attach && <span className="contents" onPaste={attach.onPaste}>
                    <MenuButton buttonRef={takeFirst()} icon={<Paperclip size={16} />} disabled={message?.disabled}
                        aria-expanded={choosingAttach} aria-controls={choosingAttach ? attachGroupId : undefined} data-uier-attach-evidence=""
                        onClick={() => setChoosingAttach(!choosingAttach)}>
                        {t.thread.attachMenu}
                    </MenuButton>
                    {choosingAttach && (
                        <span id={attachGroupId} role="group" aria-label={t.thread.attachMenu} data-uier-attach-evidence="" className="flex flex-col pl-6">
                            {attach.items.map(item => (
                                <Button key={item.key} data-anchor={`attach-${item.key}`} variant="plain" size="sm" fullWidth className="justify-start gap-2 font-normal"
                                    aria-describedby={item.describedBy} disabled={item.disabled || message?.disabled}
                                    startDecorator={<span className="flex size-4 shrink-0 items-center justify-center" aria-hidden="true">{item.icon}</span>}
                                    // The file picker and the browser's capture prompt open from the same press
                                    onClick={() => run(item.onChoose)}>
                                    {item.label}
                                </Button>
                            ))}
                        </span>
                    )}
                </span>}
                {assign && (
                    // The visible words are part of the name: "Assigned to you. Change assignee"
                    <MenuButton buttonRef={takeFirst()} icon={<User size={16} />} label={t.thread.changeAssignee(assign.label)} onClick={() => run(assign.onAssign)}>
                        <span className="flex w-full items-baseline justify-between gap-2">
                            <span>{assign.label}</span>{' '}
                            <span className="text-xs font-normal text-muted-foreground">{t.thread.change}</span>
                        </span>
                    </MenuButton>
                )}
                {priority && <>
                    <MenuButton buttonRef={takeFirst()} icon={<ArrowUp size={16} />} label={t.thread.priorityChange(t.priority[current])} disabled={priority.pending}
                        onClick={() => setChoosingPriority(!choosingPriority)}>
                        {t.thread.priorityValue(t.priority[current])}
                    </MenuButton>
                    {choosingPriority && (
                        <div role="group" aria-label={t.thread.setPriority} className="flex flex-col pl-6">
                            {priorities.map(value => (
                                <Button key={value} variant="plain" size="sm" fullWidth className="justify-start" aria-pressed={value === current}
                                    disabled={priority.pending} endDecorator={value === current ? <Check size={14} /> : undefined}
                                    onClick={() => run(() => priority.onChange(value))}>
                                    {t.priority[value]}
                                </Button>
                            ))}
                        </div>
                    )}
                </>}
                {verify && (
                    <MenuButton buttonRef={takeFirst()} icon={<Verified size={16} />}
                        onClick={() => run(() => { requestVerification.current = verify.onRequest; })}>{verify.label}</MenuButton>
                )}
                {follow && (
                    <MenuButton buttonRef={takeFirst()} icon={follow.following ? <PinOff size={16} /> : <Pin size={16} />} disabled={follow.pending} onClick={() => run(follow.onToggle)}>
                        {follow.following ? t.thread.unfollow : t.thread.follow}
                    </MenuButton>
                )}
                {mute && (
                    <MenuButton buttonRef={takeFirst()} icon={mute.muted ? <Volume2 size={16} /> : <Mute size={16} />} disabled={mute.pending} onClick={() => run(mute.onToggle)}>
                        {mute.muted ? t.thread.unmute : t.thread.mute}
                    </MenuButton>
                )}
                {archive && (
                    <MenuButton buttonRef={takeFirst()} icon={archive.archived ? <Undo size={16} /> : <ArrowDownToLine size={16} />} label={archive.archived ? t.thread.restore : t.thread.archive}
                        disabled={archive.pending} onClick={() => run(archive.onToggle)}>
                        {archive.archived ? t.thread.restoreMenu : t.thread.archiveMenu}
                    </MenuButton>
                )}
                {archive?.destinations?.map(destination => (
                    <MenuButton key={destination.id} icon={<ArrowDownToLine size={16} />} title={destination.description || undefined}
                        disabled={archive.pending || destination.selected} onClick={() => run(destination.onChoose)}>
                        {destination.label}
                    </MenuButton>
                ))}
                {markUnread && (
                    <MenuButton buttonRef={takeFirst()} icon={<Mail size={16} />} disabled={markUnread.pending} onClick={() => run(markUnread.onMarkUnread)}>
                        {t.thread.markUnread}
                    </MenuButton>
                )}
                {copy && <span className="contents">
                    {/* Each says what it copies, as the app's Copy menu does */}
                    <MenuButton buttonRef={takeFirst()} icon={<FileText size={16} />} className={describedItemClassName} data-uier-copy="issue" disabled={copy.pending} onClick={() => run(copy.onCopyIssue)}>
                        <span className="flex flex-col whitespace-normal">
                            {t.copy.issue}
                            <span className="text-xs font-normal text-muted-foreground">{t.copy.issueDescription}</span>
                        </span>
                    </MenuButton>
                    <MenuButton icon={<Link size={16} />} className={describedItemClassName} data-uier-copy="link" disabled={!copy.linkAvailable} onClick={() => run(copy.onCopyLink)}>
                        <span className="flex flex-col whitespace-normal">
                            {t.copy.link}
                            <span className="text-xs font-normal text-muted-foreground">{copy.linkAvailable ? t.copy.linkDescription : t.copy.linkUnavailable}</span>
                        </span>
                    </MenuButton>
                </span>}
                {openInApp && (
                    <MenuButton buttonRef={takeFirst()} icon={<ExternalLink size={16} />} href={openInApp.href} onClick={() => run(() => undefined)}>
                        {t.thread.openInApp}
                    </MenuButton>
                )}
                {remove && (
                    <MenuButton buttonRef={takeFirst()} icon={<Delete size={16} />} disabled={message?.disabled} className={destructiveTextClassName}
                        // After the question renders
                        onClick={() => { setConfirming(true); window.setTimeout(() => confirmRef.current?.focus(), 0); }}>
                        {t.thread.deleteMenu}
                    </MenuButton>
                )}
            </Stack>}
        </Popper>
        {tooltip}
    </>;
}
