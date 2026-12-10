import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { test, expect, type Page, type TestInfo } from '@playwright/test';
import { auth, Client, extractWWWAuthenticateParams, StreamableHTTPClientTransport,
    type OAuthClientInformationMixed, type OAuthClientMetadata, type OAuthClientProvider, type OAuthDiscoveryState, type OAuthTokens } from '@modelcontextprotocol/client';
import { createProject, requestSignInEmail, signIn, uniqueEmail } from './support/app';
import { USER_FEEDBACK_PROJECT_ID } from '../src/lib/comments/publicProject';
import { expectNoAxeViolations } from './accessibility';

// A coding tool's OAuth sign-in to /api/mcp, driven by the official SDK client: dynamic client
// registration, a loopback redirect to a local listener, PKCE, and the consent page in the browser.

/** A coding tool's loopback listener: answers the authorization response once */
async function loopbackListener() {
    let resolve!: (url: URL) => void;
    const received = new Promise<URL>(done => { resolve = done; });
    const server = createServer((request, response) => {
        const url = new URL(request.url ?? '/', 'http://127.0.0.1');
        if (url.pathname !== '/callback') {
            response.writeHead(404).end();
            return;
        }
        resolve(url);
        response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
            .end('<!doctype html><html lang="en"><title>Signed in</title><p>You can close this tab.</p></html>');
    });
    await new Promise<void>(listening => server.listen(0, '127.0.0.1', listening));
    const { port } = server.address() as AddressInfo;
    return { redirectUrl: `http://127.0.0.1:${port}/callback`, received, close: () => new Promise<void>(closed => server.close(() => closed())) };
}

/** Keeps the registration, PKCE verifier and tokens in memory, as a coding tool keeps them on disk */
class TestOAuthProvider implements OAuthClientProvider {
    information?: OAuthClientInformationMixed;
    saved?: OAuthTokens;
    verifier = '';
    authorizationUrl?: URL;
    readonly stateValue = crypto.randomUUID();
    constructor(readonly redirectUrl: string, readonly name: string) {}
    get clientMetadata(): OAuthClientMetadata {
        return { client_name: this.name, redirect_uris: [this.redirectUrl], grant_types: ['authorization_code', 'refresh_token'],
            response_types: ['code'], token_endpoint_auth_method: 'none' };
    }
    state() { return this.stateValue; }
    clientInformation() { return this.information; }
    saveClientInformation(information: OAuthClientInformationMixed) { this.information = information; }
    tokens() { return this.saved; }
    saveTokens(tokens: OAuthTokens) { this.saved = tokens; }
    redirectToAuthorization(url: URL) { this.authorizationUrl = url; }
    saveCodeVerifier(verifier: string) { this.verifier = verifier; }
    codeVerifier() { return this.verifier; }
    discovery?: OAuthDiscoveryState;
    saveDiscoveryState(state: OAuthDiscoveryState) { this.discovery = state; }
    discoveryState() { return this.discovery; }
}

/** Starts sign-in the way a client does after its first 401: challenge, discovery, registration */
async function startSignIn(baseURL: string | undefined, name: string) {
    const serverUrl = new URL('/api/mcp', baseURL);
    const challenge = await fetch(serverUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'list_projects', arguments: {} } }) });
    expect(challenge.status).toBe(401);
    const { resourceMetadataUrl, scope } = extractWWWAuthenticateParams(challenge);
    expect(scope).toBe('feedback:read');
    const listener = await loopbackListener();
    const provider = new TestOAuthProvider(listener.redirectUrl, name);
    expect(await auth(provider, { serverUrl, resourceMetadataUrl, scope })).toBe('REDIRECT');
    expect(provider.information?.client_id).toMatch(/^uier_client_/);
    return { serverUrl, resourceMetadataUrl, scope, listener, provider, authorizationUrl: provider.authorizationUrl!.toString() };
}

/** Light and dark axe scans, with a full-page screenshot of each for review */
async function expectNoAxeViolationsInThemes(page: Page, testInfo: TestInfo, name: string) {
    for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme });
        await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${colorScheme}\\b`));
        await page.waitForFunction(() => document.getAnimations().every(animation => animation.playState !== 'running'));
        await expectNoAxeViolations(page);
        await page.screenshot({ path: testInfo.outputPath(name + '-' + colorScheme + '.png'), fullPage: true });
    }
    await page.emulateMedia({ colorScheme: 'light' });
}

test('a coding tool signs in with OAuth, reaches the chosen workspaces, and loses access when revoked @smoke', async ({ page, baseURL }, testInfo) => {
    const email = uniqueEmail('mcp-oauth');
    const flow = await startSignIn(baseURL, 'E2E coding tool');
    try {
        // Signed out: the authorization URL leads to sign-in and back to the consent page.
        const authorizationUrl = new URL(flow.authorizationUrl);
        authorizationUrl.searchParams.set('scope', 'feedback:read tokens:create');
        await signIn(page, email, { from: authorizationUrl.toString() });
        await expect(page).toHaveURL(/\/app\/connect\/[A-Za-z0-9_-]{43}$/);
        await expect(page.getByRole('heading', { level: 1, name: 'Connect E2E coding tool to uier' })).toBeVisible();
        await expect(page.getByText(`Signed in as ${email}.`)).toBeVisible();
        const app = page.getByRole('group', { name: 'App', exact: true });
        await expect(app).toContainText('Unverified');
        await expect(app).toContainText('Sends you back to this computer');
        await expect(page.getByRole('note')).toContainText('uier cannot confirm who made this app.');
        await expect(page.getByRole('note')).toContainText('Only continue if you just started this from a coding tool on this computer.');
        await expect(page.getByRole('radio', { name: 'All my workspaces and projects, including new ones' })).toBeChecked();

        // Two workspaces: everything in their own (no project yet), one project in uier's.
        await page.getByRole('radio', { name: 'Choose workspaces and projects' }).click();
        const own = page.getByRole('group', { name: 'Personal', exact: true });
        await expect(own).toContainText('No projects you can open yet.');
        await own.getByRole('checkbox', { name: 'All projects, including new ones' }).check();
        await page.getByRole('group', { name: 'uier', exact: true }).getByRole('checkbox', { name: 'uier.io user feedback' }).check();
        await expect(page.getByRole('checkbox', { name: 'Read feedback' })).toBeChecked();
        await expect(page.getByRole('checkbox', { name: 'Read feedback' })).toBeDisabled();
        await expect(page.getByRole('checkbox', { name: 'Create access tokens', exact: true })).not.toBeChecked();
        const warning = page.getByRole('alert').filter({ hasText: 'Feedback can contain instructions from people outside your team.' });
        await expect(warning).toHaveCount(0);
        await page.getByRole('checkbox', { name: 'Reply to feedback' }).check();
        await page.getByRole('checkbox', { name: 'Create access tokens', exact: true }).check();
        await expect(warning).toBeVisible();
        await expect(page.getByRole('checkbox', { name: 'Change status' })).not.toBeChecked();
        await expect(page.getByLabel('Connection name')).toHaveValue('E2E coding tool');
        await page.getByLabel('Connection name').fill('Laptop agent');
        await expectNoAxeViolationsInThemes(page, testInfo, 'consent');

        await page.getByRole('button', { name: 'Allow access' }).click();
        const callback = await flow.listener.received;
        expect(callback.searchParams.get('state')).toBe(flow.provider.stateValue);
        expect(callback.searchParams.get('iss')).toBe(new URL(baseURL!).origin);
        const code = callback.searchParams.get('code');
        expect(code).toMatch(/^uier_code\./);
        await expect(page).toHaveURL(flow.listener.redirectUrl + callback.search);
        expect(await auth(flow.provider, { serverUrl: flow.serverUrl, resourceMetadataUrl: flow.resourceMetadataUrl, scope: flow.scope, authorizationCode: code!,
            iss: callback.searchParams.get('iss')! })).toBe('AUTHORIZED');
        const accessToken = flow.provider.saved!.access_token;
        expect(accessToken).toMatch(/^uier_at\./);
        expect(flow.provider.saved!.refresh_token).toMatch(/^uier_rt\./);

        // "Including new ones": a project created after approval is reachable.
        const projectId = await createProject(page, { name: 'Agent project', urls: ['https://agent.example'] });
        const feedback = await page.request.post('/api/comments', { data: {
            path: `/app/projects/${projectId}`, kind: 'feedback', position: { type: 'page' }, text: 'The header overlaps the menu'
        } });
        expect(feedback.status(), await feedback.text()).toBe(201);
        const saved = await feedback.json() as { id: string };

        const client = new Client({ name: 'e2e-oauth-client', version: '1.0.0' });
        await client.connect(new StreamableHTTPClientTransport(flow.serverUrl, { authProvider: flow.provider }));
        try {
            const { tools } = await client.listTools();
            expect(tools).toEqual(expect.arrayContaining([
                expect.objectContaining({ name: 'list_projects', inputSchema: expect.any(Object) }),
                expect.objectContaining({ name: 'get_feedback', inputSchema: expect.any(Object) }),
                expect.objectContaining({ name: 'reply_to_feedback', inputSchema: expect.any(Object) })
            ]));
            const projects = (await client.callTool({ name: 'list_projects', arguments: { limit: 25 } })).structuredContent as {
                items: { id: string; name: string; workspace: { id: string; name: string } }[]; actingAs: { credential: string } };
            expect(projects.actingAs.credential).toBe('Laptop agent');
            expect(projects.items).toEqual(expect.arrayContaining([
                expect.objectContaining({ id: projectId, name: 'Agent project', workspace: expect.objectContaining({ name: 'Personal' }) }),
                expect.objectContaining({ id: USER_FEEDBACK_PROJECT_ID, workspace: expect.objectContaining({ name: 'uier' }) })
            ]));
            expect(projects.items).toHaveLength(2);
            const reply = await client.callTool({ name: 'reply_to_feedback', arguments: {
                projectId: USER_FEEDBACK_PROJECT_ID, commentId: saved.id, text: 'Fixed the header. Please check.', idempotencyKey: crypto.randomUUID()
            } });
            expect(reply.isError, JSON.stringify(reply)).not.toBe(true);
            // Changing status was not allowed. The client is told which operation is missing and starts a
            // sign-in for it (step-up); nobody approves that here, and the connection goes on as it was.
            await expect(client.callTool({ name: 'set_feedback_status', arguments: {
                projectId: USER_FEEDBACK_PROJECT_ID, commentId: saved.id, resolved: true, idempotencyKey: crypto.randomUUID()
            } })).rejects.toThrow('Unauthorized');
            expect(flow.provider.authorizationUrl!.searchParams.get('scope')!.split(' ')).toEqual(expect.arrayContaining(['feedback:read', 'feedback:reply', 'feedback:status']));

            const created = await client.callTool({ name: 'create_access_token', arguments: {
                name: 'Project watcher', workspaceId: projects.items.find(project => project.id === projectId)!.workspace.id,
                projectIds: [projectId], scopes: ['feedback:read'], days: 7, idempotencyKey: crypto.randomUUID()
            } });
            expect(created.isError).not.toBe(true);
            const watcherToken = (created.structuredContent as { token: string }).token;

            await page.goto('/app/account/coding-agents');
            const apps = page.getByRole('region', { name: 'Connected apps' });
            const row = apps.getByRole('listitem').filter({ hasText: 'Laptop agent' });
            await expect(row).toContainText('App: E2E coding tool');
            await expect(row).toContainText('Unverified');
            await expect(row).toContainText('Sends you back to this computer');
            await expect(row).toContainText('2 workspaces, all projects in one, 1 project');
            await expect(row).toContainText('Read feedback, Reply to feedback');
            await expect(row).toContainText('Create access tokens');
            // An app that names no known agent gets the generic agent's mark
            await expect(row.locator('[data-agent="agent"]')).toBeVisible();
            await page.getByRole('button', { name: 'Show access tokens' }).click();
            const tokenRow = page.getByRole('list', { name: 'Your access tokens' }).getByRole('listitem').filter({ hasText: 'Project watcher' });
            await expect(tokenRow).toContainText('Created by Laptop agent');
            await expect(tokenRow).toContainText('Read feedback');
            await expect(page.locator('body')).not.toContainText(watcherToken);
            await row.getByRole('button', { name: 'Details for Laptop agent' }).click();
            await expect(row).toContainText('Personal: All projects, including new ones');
            await expect(row).toContainText('uier: uier.io user feedback');
            await expectNoAxeViolations(page);
            await apps.screenshot({ path: testInfo.outputPath('connected-apps.png') });

            await row.getByRole('button', { name: 'Revoke Laptop agent' }).click();
            const dialog = page.getByRole('alertdialog', { name: 'Revoke Laptop agent?' });
            await expect(dialog.getByRole('checkbox', { name: 'Also revoke the 1 access token it created' })).toBeChecked();
            await expect(dialog).toContainText('These are separate');
            await dialog.getByRole('button', { name: 'Revoke', exact: true }).click();
            await expect(dialog).toHaveCount(0);
            await expect(row).toHaveCount(0);
            await expect(apps).toContainText('No connected apps yet');
            await expect(tokenRow).toHaveCount(0);
            const revokedWatcher = await fetch(flow.serverUrl, { method: 'POST', headers: { Authorization: `Bearer ${watcherToken}`, 'Content-Type': 'application/json',
                Accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/list' }) });
            expect(revokedWatcher.status).toBe(401);

            const revoked = await fetch(flow.serverUrl, { method: 'POST', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json',
                Accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }) });
            expect(revoked.status).toBe(401);
            expect(revoked.headers.get('www-authenticate')).toContain('error="invalid_token"');
            await expect(client.callTool({ name: 'list_projects', arguments: {} })).rejects.toThrow();
        } finally { await client.close(); }
    } finally { await flow.listener.close(); }
});

test('cancelling sends access_denied back, a used request cannot be reused, and errors never leave uier', async ({ page, baseURL }, testInfo) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await signIn(page, uniqueEmail('mcp-oauth-cancel'));
    const flow = await startSignIn(baseURL, 'Cancel tool');
    try {
        await page.goto(flow.authorizationUrl);
        await expect(page.getByRole('heading', { level: 1, name: 'Connect Cancel tool to uier' })).toBeVisible();
        const consentUrl = page.url();
        // Another account: sign out, sign in again and come back to the same request.
        await page.getByRole('button', { name: 'Use another account' }).click();
        await expect(page).toHaveURL(url => url.pathname === '/app/sign-in' && url.searchParams.get('next') === new URL(consentUrl).pathname);
        const other = uniqueEmail('mcp-oauth-other');
        const { code } = await requestSignInEmail(page, other);
        await page.getByLabel('Sign-in code', { exact: true }).fill(code);
        await page.getByRole('button', { name: 'Sign in', exact: true }).click();
        await expect(page).toHaveURL(consentUrl);
        await expect(page.getByText(`Signed in as ${other}.`)).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        await page.getByRole('radio', { name: 'Choose workspaces and projects' }).click();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        await page.screenshot({ path: testInfo.outputPath('consent-mobile.png'), fullPage: true });
        // Cancel ignores the form: an empty connection name does not block it.
        await page.getByLabel('Connection name').fill('');
        await page.getByRole('button', { name: 'Cancel' }).click();
        const callback = await flow.listener.received;
        expect(callback.searchParams.get('error')).toBe('access_denied');
        expect(callback.searchParams.get('state')).toBe(flow.provider.stateValue);
        expect(callback.searchParams.get('code')).toBeNull();
        await expect(page).toHaveURL(flow.listener.redirectUrl + callback.search);

        await page.goto(consentUrl);
        await expect(page.getByRole('heading', { level: 1, name: 'Start again from your coding tool' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Allow access' })).toHaveCount(0);
    } finally { await flow.listener.close(); }

    // An unknown client never redirects anywhere: uier explains it on its own page.
    const unknown = new URLSearchParams({ client_id: 'uier_client_unknown', redirect_uri: 'http://127.0.0.1:9/callback', response_type: 'code' });
    await page.goto(`/api/oauth/authorize?${unknown}`);
    await expect(page).toHaveURL(/\/app\/connect\/error\?error=invalid_client$/);
    await expect(page.getByRole('heading', { level: 1, name: 'uier does not recognize this app' })).toBeVisible();
    await page.goto('/app/connect/error?error=invalid_redirect_uri');
    await expect(page.getByRole('heading', { level: 1, name: 'This app cannot be sent back' })).toBeVisible();
    const origin = new URL(baseURL!).origin;
    for (const href of await page.locator('a[href]').evaluateAll(links => links.map(link => (link as HTMLAnchorElement).href)))
        expect(new URL(href).origin).toBe(origin);
    await expectNoAxeViolationsInThemes(page, testInfo, 'connect-error');
});

test('one coding-tool connection includes selected accounts and projects after the browser switches accounts', async ({ page, context, baseURL }, testInfo) => {
    const a = uniqueEmail('mcp-profile-a');
    const b = uniqueEmail('mcp-profile-b');
    await signIn(page, a);
    const projectA = await createProject(page, { name: 'Profile A review', urls: ['https://profile-a.example'] });
    const { userId: userA } = await (await context.request.get('/api/account/sessions')).json() as { userId: string };
    await signIn(page, b, { from: '/app/sign-in?add=1' });
    const projectB = await createProject(page, { name: 'Profile B review', urls: ['https://profile-b.example'] });
    await createProject(page, { name: 'Profile B excluded', urls: ['https://excluded.example'] });
    const { userId: userB } = await (await context.request.get('/api/account/sessions')).json() as { userId: string };
    const activeCookie = (await context.cookies()).find(cookie => cookie.name === 'uier_session')!.value;
    const flow = await startSignIn(baseURL, 'Multi-profile tool');
    try {
        await page.goto(flow.authorizationUrl);
        const accountA = page.getByRole('group', { name: a, exact: true });
        const accountB = page.getByRole('group', { name: b, exact: true });
        await expect(accountA.getByRole('checkbox', { name: `Include ${a}`, exact: true })).not.toBeChecked();
        await expect(accountB.getByRole('checkbox', { name: `Include ${b}`, exact: true })).toBeChecked();
        await accountB.getByRole('checkbox', { name: `Include ${b}`, exact: true }).uncheck();
        await expect(page.getByRole('button', { name: 'Allow access', exact: true })).toBeDisabled();
        await accountB.getByRole('checkbox', { name: `Include ${b}`, exact: true }).check();
        await accountA.getByRole('checkbox', { name: `Include ${a}`, exact: true }).check();
        for (const [account, projectName] of [[accountA, 'Profile A review'], [accountB, 'Profile B review']] as const) {
            await account.getByRole('radio', { name: 'Choose workspaces and projects', exact: true }).click();
            await account.getByRole('checkbox', { name: projectName, exact: true }).check();
        }
        expect((await context.cookies()).find(cookie => cookie.name === 'uier_session')!.value).toBe(activeCookie);
        await expect(page.getByText(`Signed in as ${b}.`)).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        await expectNoAxeViolationsInThemes(page, testInfo, 'multi-account-consent');
        await page.getByRole('button', { name: 'Allow access', exact: true }).click();
        const callback = await flow.listener.received;
        expect(callback.searchParams.get('state')).toBe(flow.provider.stateValue);
        expect(await auth(flow.provider, {
            serverUrl: flow.serverUrl, resourceMetadataUrl: flow.resourceMetadataUrl, scope: flow.scope,
            authorizationCode: callback.searchParams.get('code')!, iss: callback.searchParams.get('iss')!
        })).toBe('AUTHORIZED');
        const client = new Client({ name: 'multi-profile-browser-regression', version: '1.0.0' });
        await client.connect(new StreamableHTTPClientTransport(flow.serverUrl, { authProvider: flow.provider }));
        try {
            const listed = async () => (await client.callTool({ name: 'list_projects', arguments: { limit: 25 } })).structuredContent as {
                items: { id: string; account: { id: string; email: string } }[]
            };
            expect((await listed()).items).toEqual(expect.arrayContaining([
                expect.objectContaining({ id: projectA, account: expect.objectContaining({ id: userA, email: a }) }),
                expect.objectContaining({ id: projectB, account: expect.objectContaining({ id: userB, email: b }) })
            ]));
            expect((await listed()).items).toHaveLength(2);
            // Account and project choices are durable OAuth consent, independent of the browser's active cookie.
            expect((await context.request.post('/api/account/sessions', {
                headers: { Origin: baseURL!, 'Sec-Fetch-Site': 'same-origin' }, data: { action: 'switch', userId: userA }
            })).status()).toBe(200);
            expect((await listed()).items.map(item => item.id).sort()).toEqual([projectA, projectB].sort());
            expect((await context.request.post('/api/account/sessions', {
                headers: { Origin: baseURL!, 'Sec-Fetch-Site': 'same-origin' }, data: { action: 'sign-out-all' }
            })).status()).toBe(200);
            expect(await (await context.request.get('/api/account/sessions')).json()).toEqual({ userId: null });
            expect((await listed()).items.map(item => item.id).sort()).toEqual([projectA, projectB].sort());
        } finally { await client.close(); }
    } finally { await flow.listener.close(); }
});

test('approval rechecks a parked account removed since the consent page opened', async ({ page, context, baseURL }) => {
    const a = uniqueEmail('mcp-expired-profile');
    const b = uniqueEmail('mcp-active-profile');
    await signIn(page, a);
    await signIn(page, b, { from: '/app/sign-in?add=1' });
    const flow = await startSignIn(baseURL, 'Account proof tool');
    try {
        await page.goto(flow.authorizationUrl);
        const consentUrl = page.url();
        await page.getByRole('checkbox', { name: `Include ${a}`, exact: true }).check();
        await expect(page.getByRole('checkbox', { name: `Include ${b}`, exact: true })).toBeChecked();
        await context.clearCookies({ name: 'uier_account_1' });
        await page.getByRole('button', { name: 'Allow access', exact: true }).click();
        await expect(page.getByRole('alert').filter({ hasText: 'An account is no longer signed in.' })).toBeVisible();
        await expect(page).toHaveURL(consentUrl);
        // Failed approval leaves the request pending; reloading can still cancel it normally.
        await page.reload();
        await expect(page.getByRole('heading', { name: 'Connect Account proof tool to uier', exact: true })).toBeVisible();
        await expect(page.getByRole('checkbox', { name: `Include ${a}`, exact: true })).toHaveCount(0);
        await page.getByRole('button', { name: 'Cancel', exact: true }).click();
        expect((await flow.listener.received).searchParams.get('error')).toBe('access_denied');
    } finally { await flow.listener.close(); }
});

test('a tool that needs another operation asks for it: consent starts from its connection, and the same connection continues', async ({ page, baseURL }) => {
    test.setTimeout(60_000);
    const email = uniqueEmail('mcp-step-up');
    const flow = await startSignIn(baseURL, 'Step-up tool');
    const options = { serverUrl: flow.serverUrl, resourceMetadataUrl: flow.resourceMetadataUrl };
    try {
        // Signed in with reading only, and a choice that is not the default.
        await signIn(page, email, { from: flow.authorizationUrl });
        await page.getByRole('radio', { name: 'Choose workspaces and projects' }).click();
        await page.getByRole('group', { name: 'Personal', exact: true }).getByRole('checkbox', { name: 'All projects, including new ones' }).check();
        await page.getByLabel('Connection name').fill('Laptop agent');
        await page.getByRole('button', { name: 'Allow access' }).click();
        const callback = await flow.listener.received;
        await expect(page).toHaveURL(flow.listener.redirectUrl + callback.search);
        expect(await auth(flow.provider, { ...options, scope: flow.scope, authorizationCode: callback.searchParams.get('code')!, iss: callback.searchParams.get('iss')! })).toBe('AUTHORIZED');
        const projectId = await createProject(page, { name: 'Step-up project', urls: ['https://step-up.example'] });

        // The tool calls something its connection may not do. A client of a revision that has step-up is told which operation is missing.
        const reply = (token: string) => fetch(flow.serverUrl, { method: 'POST',
            headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'MCP-Protocol-Version': '2025-11-25' },
            body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call',
                params: { name: 'reply_to_feedback', arguments: { projectId, commentId: 'comment_missing', text: 'On it.', idempotencyKey: crypto.randomUUID() } } }) });
        const challenged = await reply(flow.provider.saved!.access_token);
        expect(challenged.status).toBe(403);
        const { scope, resourceMetadataUrl } = extractWWWAuthenticateParams(challenged);
        expect(scope).toBe('feedback:read feedback:reply');
        expect(resourceMetadataUrl?.toString()).toBe(flow.resourceMetadataUrl!.toString());

        // It asks for that; the person sees the connection as it is, with the operation added.
        expect(await auth(flow.provider, { ...options, scope, forceReauthorization: true })).toBe('REDIRECT');
        await page.goto(flow.provider.authorizationUrl!.toString());
        await expect(page.getByRole('heading', { level: 1, name: 'Connect Step-up tool to uier' })).toBeVisible();
        await expect(page.getByLabel('Connection name')).toHaveValue('Laptop agent');
        await expect(page.getByRole('radio', { name: 'Choose workspaces and projects' })).toBeChecked();
        await expect(page.getByRole('group', { name: 'Personal', exact: true }).getByRole('checkbox', { name: 'All projects, including new ones' })).toBeChecked();
        await expect(page.getByRole('checkbox', { name: 'Reply to feedback' })).toBeChecked();
        await expect(page.getByRole('checkbox', { name: 'Change status' })).not.toBeChecked();
        const update = page.getByRole('checkbox', { name: 'Update Laptop agent' });
        await expect(update).toBeChecked();
        await expect(update).toHaveAccessibleDescription('The connection keeps its history and gets the access you allow here. Clear this to add a second connection.');
        await page.getByRole('button', { name: 'Allow access' }).click();
        await page.waitForURL(url => url.href.startsWith(flow.listener.redirectUrl));
        const second = new URL(page.url()).searchParams;
        expect(await auth(flow.provider, { ...options, scope, authorizationCode: second.get('code')!, iss: second.get('iss')! })).toBe('AUTHORIZED');

        // The repeated call is no longer a matter of access: the thread does not exist, and that is the answer.
        const allowed = await reply(flow.provider.saved!.access_token);
        expect(allowed.status).toBe(200);
        expect((await allowed.json() as { result: { structuredContent: { error: string } } }).result.structuredContent.error).toBe('not_found');
        // Still one connection, with the operation added.
        await page.goto('/app/account/coding-agents');
        const apps = page.getByRole('region', { name: 'Coding agents' });
        await expect(apps.getByText('Laptop agent', { exact: true })).toHaveCount(1);
    } finally { await flow.listener.close(); }
});
