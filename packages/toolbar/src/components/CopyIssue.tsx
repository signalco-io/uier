import { useEffect, useState } from 'react';
import { Button } from '@uier/ui-primitives/Button';
import type { FeedbackExport } from '../feedbackContext';
import { apiRequest, required, currentReviewerRevision } from '../hooks/api';
import { commentUrl } from '../hooks/useComments';
import { useAnnounce } from './Announcer';
import { useMessages } from '../i18n';
import { CommentsErrorMessage } from './CommentsErrorMessage';

/** Fetch on every explicit copy, so removed/private items cannot be exported from a stale cache. */
export function useCopyIssue(commentId: string) {
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<unknown>();
    const [manual, setManual] = useState<string>();
    const [copied, setCopied] = useState(false);
    const announce = useAnnounce();
    const t = useMessages();
    useEffect(() => {
        if (!copied) return;
        const timeout = window.setTimeout(() => setCopied(false), 2000);
        return () => window.clearTimeout(timeout);
    }, [copied]);
    const copy = async () => {
        setPending(true); setError(undefined); setManual(undefined); setCopied(false);
        const revision = currentReviewerRevision();
        try {
            const packet = required(await apiRequest<FeedbackExport>(`${commentUrl(commentId)}/context`));
            if (revision !== currentReviewerRevision()) return;
            try {
                await navigator.clipboard.writeText(packet.markdown);
                setCopied(true); announce(t.copy.issueCopied);
            } catch {
                setManual(packet.markdown);
            }
        } catch (error) { setError(error); }
        finally { setPending(false); }
    };
    return { pending, error, manual, copied, copy, close: () => setManual(undefined) };
}

/**
 * "Issue copied." under Thread options for two seconds, after its Copy issue (uier #528); the shared announcer
 * reports it to screen readers once. Thread options also has Copy link (opens this page at the thread).
 */
export function CopiedNotice({ state }: { state: ReturnType<typeof useCopyIssue> }) {
    const t = useMessages();
    if (!state.copied) return null;
    return <span aria-hidden="true"
        className="pointer-events-none absolute right-0 top-full z-50 mt-1 whitespace-nowrap rounded-md border border-border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-sm animate-in fade-in-0 slide-in-from-top-2 duration-150 ease-out">
        {t.copy.issueCopiedVisible}
    </span>;
}

export function CopyIssueResult({ state }: { state: ReturnType<typeof useCopyIssue> }) {
    const { error, manual } = state;
    const t = useMessages();
    if (!error && manual === undefined) return null;
    return <div className="flex min-w-0 flex-col gap-2">
        <CommentsErrorMessage error={error} />
        {manual !== undefined && <>
            <p role="alert" className="m-0 text-xs text-muted-foreground">{t.copy.notCopied}</p>
            <label className="flex min-w-0 flex-col gap-1 text-xs text-muted-foreground">{t.copy.markdown}
                <textarea readOnly value={manual} onFocus={event => event.currentTarget.select()}
                    className="max-h-64 min-h-40 w-full rounded-md border border-input bg-background p-2 font-mono text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
            </label>
            <Button variant="plain" size="xs" className="self-start" onClick={state.close}>{t.copy.closeText}</Button>
        </>}
    </div>;
}
