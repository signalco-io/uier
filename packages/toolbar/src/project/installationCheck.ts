import { toolbarConfig } from '../config';
import { runtimeContext } from '../runtimeContext';
import { apiRequest, CommentsApiError } from '../hooks/api';
import { reviewVerification } from './verification';
import { takeUrlParam } from './projectSession';

type Report = { stage: 'loaded' | 'api' | 'ready' | 'failed'; code?: string };
const param = 'uier-check';
const state = runtimeContext.installationCheck ??= { latest: { stage: 'loaded' }, started: false };

function send(target: Window, origin: string, report: Report) {
    target.postMessage({ type: 'uier:installation', nonce: state.nonce, project: toolbarConfig.project ?? null,
        apiOrigin: new URL(toolbarConfig.apiUrl).origin, ...report }, origin);
}

function report(next: Report) {
    if (!state.nonce || state.latest.stage === 'ready') return;
    // Browser CSP events can arrive after fetch rejects. Prefer that concrete evidence over a generic failure.
    if (state.latest.stage === 'failed' && !(next.stage === 'failed' && next.code?.startsWith('csp_') && !state.latest.code?.startsWith('csp_'))) return;
    state.latest = next;
    if (state.receiver) send(state.receiver.window, state.receiver.origin, state.latest);
}

/** Only explicit checks emit public diagnostics. Tokens, reviewer identity and page URLs never leave the page. */
export function startInstallationCheck() {
    const value = takeUrlParam(param);
    if (value === undefined || !/^[a-f0-9-]{36}$/.test(value)) return;
    state.nonce = value;
    const apiOrigin = new URL(toolbarConfig.apiUrl).origin;
    const receive = (event: MessageEvent) => {
        if (event.data?.type !== 'uier:installation-ping' || event.data.nonce !== state.nonce || !event.source || !/^https?:\/\//.test(event.origin)) return;
        // The loaded report contains only public script configuration, allowing a mismatched API to be diagnosed.
        send(event.source as Window, event.origin, { stage: 'loaded' });
        if (event.origin !== apiOrigin) return;
        state.receiver = { window: event.source as Window, origin: event.origin };
        send(state.receiver.window, state.receiver.origin, state.latest);
    };
    const blocked = (event: SecurityPolicyViolationEvent) => {
        let relevant = false;
        try { relevant = new URL(event.blockedURI).origin === apiOrigin; } catch { /* Non-URL CSP sources. */ }
        if (!relevant || event.disposition !== 'enforce') return;
        const directive = event.effectiveDirective.split('-')[0];
        if (directive === 'connect' || directive === 'frame' || directive === 'script')
            report({ stage: 'failed', code: `csp_${directive}` });
    };
    addEventListener('message', receive);
    document.addEventListener('securitypolicyviolation', blocked);
    setTimeout(() => {
        removeEventListener('message', receive);
        document.removeEventListener('securitypolicyviolation', blocked);
        state.receiver = undefined;
        state.nonce = undefined;
    }, 35_000);
}

/** Called after the project gate commits the toolbar UI. Does not create a test comment. */
export async function checkInstallationReady(info?: { canComment: boolean; project: { access: string } }, error?: unknown) {
    if (!state.nonce || state.started || state.latest.stage === 'failed') return;
    if (error) {
        if (error instanceof CommentsApiError && error.code === 'bot_detected') report({ stage: 'failed', code: 'verification_failed' });
        else setTimeout(() => report({ stage: 'failed', code: 'api_unreachable' }), 100);
        return;
    }
    if (!info) return;
    state.started = true;
    report({ stage: 'api' });
    if (!info.canComment) {
        report({ stage: 'failed', code: info.project.access === 'disabled' ? 'comments_disabled' : 'sign_in_required' });
        return;
    }
    try {
        await apiRequest(`${toolbarConfig.apiUrl}/api/review/${toolbarConfig.project}/comments?path=${encodeURIComponent(location.pathname)}`);
    } catch { report({ stage: 'failed', code: 'api_unreachable' }); return; }
    try {
        await reviewVerification();
        report({ stage: 'ready' });
    } catch { report({ stage: 'failed', code: 'verification_failed' }); }
}
