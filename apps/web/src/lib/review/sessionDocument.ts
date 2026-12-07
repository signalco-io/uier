import { createHash } from 'node:crypto';

// Fixed bytes shared by the document and CSP. Never interpolate request values into this script.
export const sessionScript = `
const backoffMs = 60_000;
const denialKey = 'uier:review-sso-denied';
window.addEventListener('message', async (event) => {
    if (event.source !== window.parent || !/^https?:\\/\\//.test(event.origin)) return;
    const data = event.data;
    if (data?.type !== 'uier:session' || typeof data.id !== 'string' || data.id.length > 128
        || typeof data.project !== 'string' || !/^(?:[a-z0-9]{12}|[A-Za-z0-9_-]{21})$/.test(data.project)) return;
    const scope = event.origin + ':' + data.project;
    const reply = (result) => window.parent.postMessage({ type: 'uier:session-result', id: data.id, ...result }, event.origin);
    if (data.passive === true) {
        try {
            const denial = JSON.parse(sessionStorage.getItem(denialKey) ?? 'null');
            const elapsed = Date.now() - denial?.time;
            if (denial?.scope === scope && elapsed >= 0 && elapsed < backoffMs) return reply({});
        } catch { /* Browser storage is optional. */ }
    }
    try {
        const response = await fetch('/api/review/' + data.project + '/sso', {
            method: 'POST', credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ origin: event.origin })
        });
        if (response.status === 403) {
            try { sessionStorage.setItem(denialKey, JSON.stringify({ scope, time: Date.now() })); } catch { /* Browser storage is optional. */ }
        }
        const result = response.ok && response.status !== 204 ? await response.json() : undefined;
        reply({ token: result?.token, account: response.headers.get('X-Uier-Active-Account') === '1' });
    } catch {
        reply({});
    }
});
window.parent.postMessage({ type: 'uier:session-ready' }, '*');
`;

export const sessionScriptHash = `'sha256-${createHash('sha256').update(sessionScript).digest('base64')}'`;

export const sessionContentSecurityPolicy = `default-src 'none'; script-src ${sessionScriptHash}; connect-src 'self'; frame-ancestors *; base-uri 'none'; form-action 'none'`;
