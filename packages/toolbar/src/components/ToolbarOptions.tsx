'use client';

import { Fragment, useContext, useEffect, useRef, useState, type ComponentProps, type PointerEvent, type ReactNode, type Ref } from 'react';
import { useIconTooltip } from './IconTooltip';
import { Popper } from '@uier/ui-primitives/Popper';
import { IconButton } from '@uier/ui-primitives/IconButton';
import { Button } from '@uier/ui-primitives/Button';
import { Stack } from '@uier/ui-primitives/Stack';
import { Row } from '@uier/ui-primitives/Row';
import { Divider } from '@uier/ui-primitives/Divider';
import { cx } from '@uier/ui-primitives/cx';
import { ArrowLeft, Check, Close, ExternalLink, Globe, Info, Layers, LayoutList, ListTodo, LogIn, LogOut, MoreHorizontal, Reset } from '@uier/ui-icons';
import { BRAND_URL, Mark } from '@uier/brand';
import { useDrafts } from '../hooks/useDrafts';
import { useVisitor } from '../hooks/useVisitor';
import { CommentsBootstrapperContext } from './CommentsBootstrapperContext';
import { useInkContainer } from './InkScope';
import { CommentsErrorMessage } from './CommentsErrorMessage';
import { useAnnounce } from './Announcer';
import { floatingShadowClassName } from './@types/Comments';
import { toolbarConfig } from '../config';
import { setShortcutsEnabled, toolbarShortcuts, useKeyboardLikely, useShortcutsEnabled } from '../shortcuts';
import { moveFocusInMenu } from '../focusKeys';
import { keepMovedFocus, toolbarSurface, usePopoverTriggerPress } from '../toolbarReview';
import { AccessibilityIcon, SeoIcon, ConsentIcon } from './checks/ChecksIcons';
import type { ChecksAttention, ChecksPanelId } from './checks/PageChecks';
import { AttentionDot, checksButtonLabel } from './checks/ChecksAttention';
import { DrawIcon } from './canvas/CanvasIcons';
import { ProfileSummary } from './ToolbarProfile';
import { useMessages, type Messages } from '../i18n';
import { useLanguageChoice } from '../hooks/useLanguageChoice';
import { toolbarLanguageNames, toolbarLanguages } from '../languages';
import { useProjectViewer } from '../project/ProjectGate';
import { useReviewSessionCommand } from '../project/reviewSessions';
import { environmentLink, switchableEnvironments } from '../review';

type ToolbarOptionsProps = {
    /** The reviewed project in the uier app (a review of a project's site, or a link with a project code) */
    projectUrl?: string;
    onResetPosition?: () => void;
    /** Ends the review (`review` mode) or closes the toolbar (`feedback` mode) */
    onExitReview?: () => void;
    /** `?` was pressed: the options open on the keyboard shortcuts */
    shortcutsRequested?: boolean;
    onShortcutsRequestHandled?: () => void;
    triggerRef?: Ref<HTMLButtonElement>;
    /** A narrow screen: the Accessibility (where it can load) and SEO panels open from here, not from the pill */
    pageChecks?: { accessibility: boolean; seo: boolean; consent: boolean; attention?: ChecksAttention; onOpen: (panel: ChecksPanelId) => void };
    /** The pill has no room for Profile: who the visitor comments as shows at the top here */
    profile?: boolean;
    /** The pill has no room for About uier: it opens the first-run hint from here */
    about?: { open: boolean; controls?: string; onClick: () => void };
    /** The pill has no room for Draw on the page: it is a row here, pressed in canvas mode */
    draw?: { pressed: boolean; onClick: () => void };
};

/** The keyboard shortcuts, by what they do (`toolbarShortcuts`); the single keys are marked off while they are */
function ShortcutList({ enabled, t }: { enabled: boolean; t: Messages }) {
    return (
        <dl className="m-0 flex flex-col gap-1 px-2 text-sm text-foreground">
            {toolbarShortcuts.map(shortcut => (
                <div key={shortcut.label} className="flex min-h-6 items-center justify-between gap-4">
                    <dt className={cx(shortcut.letter && !enabled && 'text-muted-foreground')}>
                        {t.shortcutList[shortcut.label]}
                        {shortcut.letter && !enabled && <span className="sr-only">{t.common.off}</span>}
                    </dt>
                    <dd className="m-0 flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                        {shortcut.keys.map((key, index) => (
                            <Fragment key={index}>
                                {index > 0 && shortcut.join && <span>{t.common[shortcut.join]}</span>}
                                {/* Mono means machine (BRAND.md) */}
                                <kbd className="min-w-5 rounded-sm border px-1 text-center font-mono text-foreground">
                                    {typeof key === 'string' ? key : <><span aria-hidden="true">{key.print}</span><span className="sr-only">{t.shortcutList[key.name]}</span></>}
                                </kbd>
                            </Fragment>
                        ))}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

/**
 * One row of the options: its 16 px icon first, so every row's icon (and the mark in
 * "Powered by uier") lines up in one column, 8 px from its label.
 */
function OptionButton({ icon, className, ...props }: ComponentProps<typeof Button> & { icon: ReactNode }) {
    return (
        <Button
            {...props}
            variant="plain"
            size="sm"
            fullWidth
            className={cx('justify-start gap-2', className)}
            startDecorator={<span className="flex size-4 shrink-0 items-center justify-center" aria-hidden="true">{icon}</span>} />
    );
}

/**
 * A row that turns something on or off: one fixed label and a switch at its end with the current state
 * (`role="switch"`, so it is announced as on or off; Enter and Space toggle it). The menu stays open, so
 * the new state shows in place.
 */
function OptionSwitch({ checked, onClick, children }: { checked: boolean; onClick: () => void; children: ReactNode }) {
    return (
        <OptionButton
            // No icon of its own: the switch shows the state, the label stays in the icons' column
            icon={null}
            onClick={onClick}
            role="switch"
            aria-checked={checked}
            endDecorator={(
                <span
                    aria-hidden="true"
                    className={cx(
                        'ml-auto flex h-4 w-7 shrink-0 items-center rounded-full border p-px',
                        checked ? 'border-primary bg-primary' : 'border-muted-foreground bg-transparent')}>
                    <span className={cx(
                        'size-3 rounded-full motion-safe:transition-transform',
                        checked ? 'translate-x-3 bg-primary-foreground' : 'bg-muted-foreground')} />
                </span>
            )}>
            <span className="mr-3">{children}</span>
        </OptionButton>
    );
}

/**
 * One language of the Language view: a check marks the chosen one (`aria-pressed`). `lang` names the
 * language of its label, so a screen reader reads "Deutsch" in German.
 */
function LanguageOption({ selected, disabled, lang, onClick, children }: { selected: boolean; disabled?: boolean; lang?: string; onClick: () => void; children: ReactNode }) {
    return (
        <OptionButton icon={selected ? <Check size={16} /> : null} aria-pressed={selected} disabled={disabled} onClick={onClick}>
            <span lang={lang}>{children}</span>
        </OptionButton>
    );
}

/**
 * One of the project's environments in the Environment view: a link to this page there, in this tab (the UI kit
 * opens another origin in a new one), or, for the one being reviewed, a check (`aria-current`) that only closes
 * the options. The host follows a label of its own.
 */
function EnvironmentOption({ origin, label, href, current, onCurrent }: { origin: string; label: string; href?: string; current: boolean; onCurrent: () => void }) {
    const host = new URL(origin).host;
    const content = <>
        <span className="truncate">{label}</span>
        {label !== origin && <span className="ml-auto max-w-40 shrink-0 truncate pl-3 font-normal text-muted-foreground">{host}</span>}
    </>;
    return current
        ? <OptionButton icon={<Check size={16} />} aria-current="true" onClick={onCurrent}>{content}</OptionButton>
        : <OptionButton icon={null} href={href} target="_self">{content}</OptionButton>;
}

/**
 * The toolbar's options: the switches (single-key shortcuts on or off) in their own group, then the actions
 * (the keyboard shortcuts' list, also on `?`, view the project, exit the review, sign out; only the ones that
 * apply), and always a link to uier.io, since the toolbar shows on other people's sites. ↑ and ↓ move
 * between its buttons.
 */
export function ToolbarOptions({ projectUrl, onExitReview, onResetPosition, shortcutsRequested = false, onShortcutsRequestHandled, triggerRef, pageChecks, profile = false, about, draw }: ToolbarOptionsProps) {
    const { rootElement, mode, review } = useContext(CommentsBootstrapperContext);
    const t = useMessages();
    const languages = useLanguageChoice();
    // Dark like the pill it opens from
    const container = useInkContainer() ?? rootElement;
    const drafts = useDrafts();
    const { query: visitor, signOut } = useVisitor({ onSignedOut: () => drafts.clear() });
    const announce = useAnnounce();
    const [open, setOpen] = useState(false);
    const [confirmingSignOut, setConfirmingSignOut] = useState(false);
    // The keyboard shortcuts in place of the options (Keyboard shortcuts, or `?`)
    const [showingShortcuts, setShowingShortcuts] = useState(false);
    // The languages in place of the options (Language)
    const [showingLanguage, setShowingLanguage] = useState(false);
    // The project's environments in place of the options (Environment), when there is another to open
    const [showingEnvironment, setShowingEnvironment] = useState(false);
    const { environments: projectEnvironments, reviewSession, reviewSessionsAvailable, signIn } = useProjectViewer();
    const sessionCommand = useReviewSessionCommand();
    const environments = switchableEnvironments(projectEnvironments);
    const currentEnvironment = environments.find(item => item.origin === window.location.origin);
    const confirmRef = useRef<HTMLButtonElement>(null);
    const shortcutsHeadingRef = useRef<HTMLHeadingElement>(null);
    const shortcutsButtonRef = useRef<HTMLButtonElement>(null);
    const languageHeadingRef = useRef<HTMLHeadingElement>(null);
    const languageButtonRef = useRef<HTMLButtonElement>(null);
    const environmentHeadingRef = useRef<HTMLHeadingElement>(null);
    const environmentButtonRef = useRef<HTMLButtonElement>(null);
    // The button that showed a view is gone: the view's heading takes the focus, and its button again after
    // it (opened on the shortcuts, `onOpenAutoFocus` does it once the popover is there)
    const shownRef = useRef<'shortcuts' | 'language' | 'environment' | null>(null);
    useEffect(() => {
        if (!open) {
            shownRef.current = null;
            return;
        }
        if (showingShortcuts) shortcutsHeadingRef.current?.focus();
        else if (showingLanguage) languageHeadingRef.current?.focus();
        else if (showingEnvironment) environmentHeadingRef.current?.focus();
        else if (shownRef.current === 'shortcuts') shortcutsButtonRef.current?.focus();
        else if (shownRef.current === 'language') languageButtonRef.current?.focus();
        else if (shownRef.current === 'environment') environmentButtonRef.current?.focus();
        shownRef.current = showingShortcuts ? 'shortcuts' : showingLanguage ? 'language' : showingEnvironment ? 'environment' : null;
    }, [open, showingShortcuts, showingLanguage, showingEnvironment]);
    const name = visitor.data?.name;
    // Account sessions on uier's own pages are managed by the app's account menu. Clearing a
    // guest cookie here would leave that account signed in while claiming to have signed it out.
    const canSignOut = Boolean(name && (!visitor.data?.member || toolbarConfig.project));
    // A guest on a project open to anyone with the link who has an account (project mode only)
    const canSignIn = Boolean(signIn && !visitor.data?.member);

    const handleOpenChange = (next: boolean) => {
        setOpen(next);
        if (!next) {
            setConfirmingSignOut(false);
            setShowingShortcuts(false);
            setShowingLanguage(false);
            setShowingEnvironment(false);
            signOut.reset();
        }
    };

    useEffect(() => {
        if (!shortcutsRequested) return;
        setConfirmingSignOut(false);
        setShowingLanguage(false);
        setShowingEnvironment(false);
        setShowingShortcuts(true);
        setOpen(true);
        onShortcutsRequestHandled?.();
    }, [shortcutsRequested, onShortcutsRequestHandled]);

    const handleAskSignOut = () => {
        setConfirmingSignOut(true);
        // After the confirmation renders
        window.setTimeout(() => confirmRef.current?.focus(), 0);
    };

    const handleSignOut = async () => {
        try {
            await signOut.mutateAsync();
            handleOpenChange(false);
            announce(t.options.signedOut);
        } catch {
            // Shown below
        }
    };

    // The panel's Close has the focus: closing the options leaves it there
    const openingPanelRef = useRef(false);
    const handleOpenPanel = (panel: ChecksPanelId) => {
        openingPanelRef.current = true;
        handleOpenChange(false);
        pageChecks?.onOpen(panel);
    };

    const handleAbout = () => {
        handleOpenChange(false);
        about?.onClick();
    };

    const handleDraw = () => {
        handleOpenChange(false);
        draw?.onClick();
    };

    const handleExitReview = () => {
        handleOpenChange(false);
        onExitReview?.();
    };

    const hasActions = Boolean(projectUrl || onExitReview || canSignIn || canSignOut || onResetPosition);

    // One-letter shortcuts can be turned off (WCAG 2.1.4): speech input or the page's own keys may need the letters
    const shortcutsEnabled = useShortcutsEnabled();
    // Where a keyboard is likely (composers use the same check); always while they are off
    const showShortcutSwitch = useKeyboardLikely() || !shortcutsEnabled;
    // The switch announces its new state; the menu stays open
    const shortcutSwitch = (
        <OptionSwitch
            checked={shortcutsEnabled}
            onClick={() => setShortcutsEnabled(!shortcutsEnabled)}>
            {t.options.shortcuts}
        </OptionSwitch>
    );

    const tip = useIconTooltip(t.options.label);
    // A tap that opens Options is not a press outside it (the focus may already be on its button: it closes canvas mode)
    const triggerPress = usePopoverTriggerPress();
    return (
        <>{tip.tooltip}<Popper
            container={container}
            open={open}
            onOpenChange={handleOpenChange}
            side="top"
            sideOffset={12}
            align="end"
            aria-label={showingShortcuts ? t.options.keyboardShortcuts : showingLanguage ? t.options.language : showingEnvironment ? t.options.environment : t.options.label}
            onKeyDown={moveFocusInMenu}
            // Opened on the shortcuts (`?`): their heading has the focus, not the switch that turns them off.
            // Radix props passed through the Popper to the popover content.
            {...{ onOpenAutoFocus: (event: Event) => {
                if (!showingShortcuts) return;
                event.preventDefault();
                shortcutsHeadingRef.current?.focus();
            } }}
            {...toolbarSurface('uier-options', cx('max-h-[var(--radix-popover-content-available-height)] w-auto min-w-48 max-w-80 overflow-y-auto overscroll-contain rounded-xl p-1', floatingShadowClassName))}
            {...{ onCloseAutoFocus: (event: Event) => {
                if (openingPanelRef.current) {
                    openingPanelRef.current = false;
                    event.preventDefault();
                } else keepMovedFocus(event);
            }, onPointerDownOutside: triggerPress.onPointerDownOutside }}
            trigger={(
                <IconButton
                    ref={triggerRef}
                    variant="plain"
                    className="rounded-full"
                    {...tip.triggerProps}
                    onPointerDown={(event: PointerEvent) => { tip.triggerProps.onPointerDown(event); triggerPress.onPointerDown(event); }}
                    aria-label={t.options.label}>
                    <MoreHorizontal />
                </IconButton>
            )}>
            {showingShortcuts ? (
                <Stack spacing={1} className="pt-2">
                    <h2 ref={shortcutsHeadingRef} tabIndex={-1} className="m-0 rounded-md px-2 text-sm font-semibold text-foreground outline-none">{t.options.keyboardShortcuts}</h2>
                    <ShortcutList enabled={shortcutsEnabled} t={t} />
                    <Divider role="separator" className="my-1" />
                    <Stack>
                        {shortcutSwitch}
                        <Divider role="separator" className="my-1" />
                        <OptionButton icon={<ArrowLeft size={16} />} onClick={() => setShowingShortcuts(false)}>
                            {t.options.allOptions}
                        </OptionButton>
                    </Stack>
                </Stack>
            ) : showingLanguage ? (
                <Stack spacing={1} className="pt-2">
                    <h2 ref={languageHeadingRef} tabIndex={-1} className="m-0 rounded-md px-2 text-sm font-semibold text-foreground outline-none">{t.options.language}</h2>
                    {/* Default first: it follows the project (Account → Toolbar language has the same choice) */}
                    <Stack role="group" aria-label={t.options.language}>
                        <LanguageOption disabled={languages.saving} selected={languages.state.preference === null} onClick={() => languages.choose(null)}>
                            {t.options.languageDefault(toolbarLanguageNames[languages.state.defaultLanguage])}
                        </LanguageOption>
                        {toolbarLanguages.map(language => (
                            <LanguageOption disabled={languages.saving} key={language} lang={language} selected={languages.state.preference === language} onClick={() => languages.choose(language)}>
                                {toolbarLanguageNames[language]}
                            </LanguageOption>
                        ))}
                    </Stack>
                    <p className="m-0 px-2 text-xs text-muted-foreground">
                        {t.options.languageSource[languages.state.source]}{' '}
                        {languages.state.account ? t.options.languageSavedAccount : t.options.languageSavedBrowser}
                    </p>
                    {languages.failed && <p role="alert" className="m-0 px-2 text-xs text-destructive">{t.options.languageNotSaved}</p>}
                    {languages.state.failed && <p role="alert" className="m-0 px-2 text-xs text-destructive">{t.options.languageNotLoaded}</p>}
                    <Divider role="separator" className="my-1" />
                    <OptionButton icon={<ArrowLeft size={16} />} onClick={() => setShowingLanguage(false)}>
                        {t.options.allOptions}
                    </OptionButton>
                </Stack>
            ) : showingEnvironment ? (
                <Stack spacing={1} className="pt-2">
                    <h2 ref={environmentHeadingRef} tabIndex={-1} className="m-0 rounded-md px-2 text-sm font-semibold text-foreground outline-none">{t.options.environment}</h2>
                    <Stack role="group" aria-label={t.options.environment}>
                        {environments.map(item => (
                            <EnvironmentOption key={item.origin} origin={item.origin} label={item.label} current={item === currentEnvironment}
                                href={environmentLink(item.origin, review)} onCurrent={() => handleOpenChange(false)} />
                        ))}
                    </Stack>
                    <p className="m-0 px-2 text-xs text-muted-foreground">{t.options.environmentHint}</p>
                    <Divider role="separator" className="my-1" />
                    <OptionButton icon={<ArrowLeft size={16} />} onClick={() => setShowingEnvironment(false)}>
                        {t.options.allOptions}
                    </OptionButton>
                </Stack>
            ) : confirmingSignOut ? (
                <Stack spacing={1} className="p-2">
                    <p className="m-0 text-sm text-foreground">
                        {t.options.signOutConfirm(name ?? '')}
                    </p>
                    <CommentsErrorMessage error={signOut.error} />
                    <Row spacing={1} justifyContent="end">
                        <Button variant="plain" size="sm" onClick={() => handleOpenChange(false)}>
                            {t.common.cancel}
                        </Button>
                        <Button
                            ref={confirmRef}
                            variant="outlined"
                            size="sm"
                            loading={signOut.isPending}
                            onClick={handleSignOut}>
                            {t.common.signOut}
                        </Button>
                    </Row>
                </Stack>
            ) : (
                <Stack>
                    {profile && <>
                        <ProfileSummary className="p-2" />
                        <Divider role="separator" className="my-1" />
                    </>}
                    {reviewSessionsAvailable && !reviewSession && <>
                        <OptionButton icon={<ListTodo size={16} />} disabled={sessionCommand.isPending} onClick={async () => {
                            try {
                                await sessionCommand.mutateAsync({ action: 'start' });
                                handleOpenChange(false);
                                announce(t.reviewSessions.started);
                            } catch { /* Keep Options open with the failure. */ }
                        }}>{t.reviewSessions.start}</OptionButton>
                        <CommentsErrorMessage error={sessionCommand.error} className="px-2" />
                        <Divider role="separator" className="my-1" />
                    </>}
                    {/* Switches first, in their own group */}
                    {showShortcutSwitch && <>
                        {shortcutSwitch}
                        <Divider role="separator" className="my-1" />
                        <OptionButton ref={shortcutsButtonRef} icon={<LayoutList size={16} />} onClick={() => setShowingShortcuts(true)}>
                            {t.options.keyboardShortcuts}
                            {shortcutsEnabled && <kbd aria-hidden="true" className="ml-auto pl-3 font-mono font-normal text-muted-foreground">?</kbd>}
                        </OptionButton>
                    </>}
                    {/* The language in its own words, whatever the toolbar shows */}
                    <OptionButton ref={languageButtonRef} icon={<Globe size={16} />} onClick={() => setShowingLanguage(true)}>
                        {t.options.language}
                        <span lang={languages.state.language} className="ml-auto pl-3 font-normal text-muted-foreground">{toolbarLanguageNames[languages.state.language]}</span>
                    </OptionButton>
                    {/* Only with another environment to open; the one being reviewed is named */}
                    {environments.length > 1 && (
                        <OptionButton ref={environmentButtonRef} icon={<Layers size={16} />} onClick={() => setShowingEnvironment(true)}>
                            {t.options.environment}
                            {currentEnvironment && <span className="ml-auto max-w-40 truncate pl-3 font-normal text-muted-foreground">{currentEnvironment.label}</span>}
                        </OptionButton>
                    )}
                    <Divider role="separator" className="my-1" />
                    {(about || draw) && <>
                        {draw && (
                            <OptionButton icon={<DrawIcon size={16} />} aria-pressed={draw.pressed} onClick={handleDraw}>
                                {t.toolbar.draw}
                            </OptionButton>
                        )}
                        {about && (
                            <OptionButton icon={<Info size={16} />} aria-expanded={about.open} aria-controls={about.controls} onClick={handleAbout}>
                                {t.toolbar.about}
                            </OptionButton>
                        )}
                        <Divider role="separator" className="my-1" />
                    </>}
                    {pageChecks && (pageChecks.accessibility || pageChecks.seo || pageChecks.consent) && <>
                        {pageChecks.accessibility && (
                            <OptionButton icon={<AccessibilityIcon size={16} />} onClick={() => handleOpenPanel('accessibility')}
                                aria-label={checksButtonLabel('accessibility', pageChecks.attention)}>
                                {t.toolbar.accessibility}
                                <AttentionDot panel="accessibility" attention={pageChecks.attention} className="ml-auto ring-0" />
                            </OptionButton>
                        )}
                        {pageChecks.seo && <OptionButton icon={<SeoIcon size={16} />} onClick={() => handleOpenPanel('seo')}
                            aria-label={checksButtonLabel('seo', pageChecks.attention)}>
                            {t.toolbar.seo}
                            <AttentionDot panel="seo" attention={pageChecks.attention} className="ml-auto ring-0" />
                        </OptionButton>}
                        {pageChecks.consent && <OptionButton icon={<ConsentIcon size={16} />} onClick={() => handleOpenPanel('consent')}
                            aria-label={checksButtonLabel('consent', pageChecks.attention)}>
                            {t.toolbar.consent}
                            <AttentionDot panel="consent" attention={pageChecks.attention} className="ml-auto ring-0" />
                        </OptionButton>}
                        <Divider role="separator" className="my-1" />
                    </>}
                    {onResetPosition && (
                        <OptionButton icon={<Reset size={16} />} onClick={() => { handleOpenChange(false); onResetPosition(); }}>
                            {t.options.resetPosition}
                        </OptionButton>
                    )}
                    {projectUrl && (
                        <OptionButton
                            icon={<ExternalLink size={16} />}
                            href={projectUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => handleOpenChange(false)}>
                            {t.options.viewProject}
                        </OptionButton>
                    )}
                    {onExitReview && (
                        <OptionButton icon={<Close size={16} />} onClick={handleExitReview}>
                            {mode === 'feedback' ? t.options.closeToolbar : t.options.exitReview}
                        </OptionButton>
                    )}
                    {canSignIn && (
                        <OptionButton icon={<LogIn size={16} />} onClick={() => { handleOpenChange(false); signIn?.(); }}>
                            {t.common.signIn}
                        </OptionButton>
                    )}
                    {canSignOut && (
                        <OptionButton icon={<LogOut size={16} />} onClick={handleAskSignOut}>
                            {t.options.signOutMenu}
                        </OptionButton>
                    )}
                    {hasActions && <Divider role="separator" className="my-1" />}
                    {/* The referrer (the reviewed site's origin) tells uier.io where people came from */}
                    <OptionButton
                        icon={<Mark size={16} />}
                        className="text-muted-foreground hover:text-foreground"
                        href={BRAND_URL}
                        target="_blank"
                        rel="noopener"
                        onClick={() => handleOpenChange(false)}>
                        {t.options.poweredBy}
                    </OptionButton>
                </Stack>
            )}
        </Popper></>
    );
}
