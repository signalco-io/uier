import { useEffect, useState } from 'react';
import { ExternalLink } from '@uier/ui-icons';
import { Button } from '@uier/ui-primitives/Button';
import { useMessages } from '../../i18n';
import type { TlsReport } from '../../checks/lazy/security';
import { tlsCheckDomain, tlsCheckerUrl } from '../../checks/tlsCheckDomain';
import type { CheckState } from '../../checks/types';
import { ChecksPanel } from './ChecksPanel';
import { CheckFilterContext, CheckSection, ChecksSummary, checkStates } from './ChecksParts';
import { ChecksTabs } from './ChecksTabs';
import { GuestNameField } from './GuestName';
import { defineSection, ReportSection, type SectionState, usePageLayerVisible, usePanelSectionChecks, useSection } from './sections/sections';

export const consentSnapshot = defineSection({
    id: 'consent-snapshot', panel: 'consent', when: 'panel',
    run: (checks, context) => checks.consent.checkConsent(context)
});
export const consentObservation = defineSection({
    id: 'consent-observation', panel: 'consent', when: 'manual',
    run: (checks, context) => checks.consent.observeConsent(context)
});

export const securitySnapshot = defineSection({
    id: 'security-snapshot', panel: 'consent', when: 'panel',
    run: (checks, context) => checks.security.checkSecurity(context)
});
export const securityHeaders = defineSection({
    id: 'security-headers', panel: 'consent', when: 'manual',
    run: (checks, context) => checks.security.checkSecurityHeaders(context)
});
export const securityTls = defineSection({
    id: 'security-tls', panel: 'consent', when: 'manual',
    run: (checks, context) => checks.security.checkTls(context)
});

/** Page evidence on open. Headers, TLS and consent observation run on request. */
export function SecurityPanel({ onCheck, onClose }: { onCheck: () => void; onClose: () => void }) {
    const t = useMessages().consentPanel;
    const snapshot = useSection(consentSnapshot);
    const observation = useSection(consentObservation);
    const security = useSection(securitySnapshot);
    const headers = useSection(securityHeaders);
    const tls = useSection(securityTls);
    const visible = usePageLayerVisible();
    const cancel = observation.cancel;
    useEffect(() => { if (!visible) cancel(); return cancel; }, [visible, cancel]);
    const cancelHeaders = headers.cancel;
    const cancelSecurity = security.cancel;
    const cancelTls = tls.cancel;
    useEffect(() => {
        if (!visible) { cancelHeaders(); cancelSecurity(); cancelTls(); }
        return () => { cancelHeaders(); cancelSecurity(); cancelTls(); };
    }, [visible, cancelHeaders, cancelSecurity, cancelTls]);
    const checks = usePanelSectionChecks('consent');
    const [selected, setSelected] = useState<CheckState>();
    const count = (state: CheckState) => checks.filter(check => check.state === state).length;
    const filter = selected && count(selected) ? selected : undefined;
    return <ChecksPanel id="consent" title={t.title} checking={snapshot.status === 'checking' || observation.status === 'checking' || security.status === 'checking' || headers.status === 'checking' || tls.status === 'checking'} onCheckAgain={onCheck} onClose={onClose}>
        <ChecksSummary tiles={[
            { key: 'pass', label: t.passed, count: count('pass'), ...checkStates.pass },
            { key: 'warn', label: t.toReview, count: count('warn'), ...checkStates.warn },
            { key: 'none', label: t.notes, count: count('none'), ...checkStates.none }
        ]} selected={filter} onSelect={key => setSelected(key as CheckState | undefined)} />
        <GuestNameField panel="consent" />
        <CheckFilterContext value={filter}>
            {/* Each tab's limits are behind the info button at the end of the tab row; its sections' headings would repeat the
                tab's name, so they are for screen readers only, and the inventory's names are grouped by kind of storage */}
            <ChecksTabs panel="consent" label={t.title} filtered={!!filter} tabs={[
                { id: 'snapshot', label: t.snapshot, attention: snapshot.report?.checks.filter(check => check.state === 'warn').length ?? 0,
                    about: { label: t.about, text: t.limits, marker: 'consent-limits' },
                    content: <ReportSection id={consentSnapshot.id} title={t.snapshot} hideTitle groups={t.groups} section={snapshot} /> },
                { id: 'security', label: t.security, attention: security.report?.checks.filter(check => check.state === 'warn').length ?? 0,
                    about: { label: t.about, text: t.securityLimits, marker: 'security-limits' },
                    content: <>
                        <TlsCheck section={tls} visible={visible} />
                        <ReportSection id={securitySnapshot.id} title={t.security} hideTitle section={security} />
                    </> },
                { id: 'headers', label: t.headers, attention: headers.report?.checks.filter(check => check.state === 'warn').length ?? 0,
                    about: { label: t.about, text: t.headerScope, marker: 'security-header-scope' },
                    content: <>
                        <Button variant="outlined" size="sm" data-uier-security-headers="" disabled={!visible || headers.status === 'checking'} onClick={headers.run}>
                            {headers.status === 'checking' ? t.checkingHeaders : t.checkHeaders}
                        </Button>
                        <ReportSection id={securityHeaders.id} title={t.headers} hideTitle section={headers} /></> },
                { id: 'before-consent', label: t.before, attention: observation.report?.checks.filter(check => check.state === 'warn').length ?? 0,
                    about: { label: t.about, text: t.limits },
                    content: <>
                        {/* What to do before pressing it stays in view */}
                        <p className="m-0 text-xs text-muted-foreground">{t.instructions}</p>
                        <Button variant="outlined" size="sm" data-uier-consent-observe="" disabled={!visible || snapshot.status === 'checking' || observation.status === 'checking'}
                            onClick={observation.run}>{observation.status === 'checking' ? t.observing : t.observe}</Button>
                        <ReportSection id={consentObservation.id} title={t.before} hideTitle groups={t.groups} section={observation} />
                    </> }
            ]} />
        </CheckFilterContext>
    </ChecksPanel>;
}

function TlsCheck({ section, visible }: { section: SectionState<TlsReport> & { run: () => void }; visible: boolean }) {
    const t = useMessages().consentPanel.tls;
    const domain = tlsCheckDomain(location);
    const { status, report } = section;
    const details = status === 'done' ? report?.details : undefined;
    const failed = status === 'failed' || status === 'unavailable' || (status === 'done' && !details);
    return <CheckSection title={t.title} data-uier-section={securityTls.id} data-uier-section-status={status}>
        <li className="space-y-2 px-3 py-2 text-xs">
            {domain && <p className="m-0 wrap-anywhere text-muted-foreground">{t.scope(domain)}</p>}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {domain && <Button variant="outlined" size="sm" data-uier-tls-run="" disabled={!visible || status === 'checking'} onClick={section.run}>
                    {status === 'checking' ? t.checking : t.run}
                </Button>}
                <a href={domain ? new URL(encodeURIComponent(domain), tlsCheckerUrl).href : tlsCheckerUrl}
                    target="_blank" rel="noopener noreferrer" data-uier-tls-checker=""
                    className="inline-flex min-h-8 max-w-full items-center gap-1 rounded-sm text-[hsl(var(--brand-accent-text))] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11">
                    {t.checker}<ExternalLink size={12} className="shrink-0" aria-hidden="true" />
                </a>
            </div>
            <div aria-live="polite">
                {failed && <p className="m-0 text-muted-foreground">{t.unavailable}</p>}
                {details && <dl className="m-0 grid gap-1.5 pt-1">
                    {[
                        [t.version, details.version],
                        [t.minimumVersion, details.minimumVersion],
                        [t.keyExchange, details.keyExchange],
                        [t.leafKey, details.leafKey],
                        [t.chain, details.chainTrusted === undefined ? undefined : details.chainTrusted ? t.trusted : t.untrusted]
                    ].map(([label, value]) => <div key={label} className="flex flex-wrap justify-between gap-x-3">
                        <dt className="text-muted-foreground">{label}</dt>
                        <dd className="m-0 wrap-anywhere text-foreground">{value ?? t.unknown}</dd>
                    </div>)}
                </dl>}
            </div>
        </li>
    </CheckSection>;
}
