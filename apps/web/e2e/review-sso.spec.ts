import { expect, test } from '@playwright/test';
import { createProject, setProjectAccess, signIn, uniqueEmail } from './support/app';
import { startReviewedSite } from './support/reviewedSite';
import { commentBubble, openThread, toolbar } from './support/toolbar';

let site: Awaited<ReturnType<typeof startReviewedSite>>;
test.beforeAll(async ({ baseURL }) => { site = await startReviewedSite(baseURL!); });
test.afterAll(async () => { await site.close(); });

test('a signed-in member starts reviewing in the background, and sign-out and exit are respected', async ({ page, context, baseURL }) => {
    await signIn(page, uniqueEmail('sso'));
    const project = await createProject(page, { urls: [site.origin()] });
    const url = `${site.origin()}/${project}/pricing`;
    const navigations: string[] = [];
    page.on('framenavigated', frame => { if (frame === page.mainFrame()) navigations.push(frame.url()); });
    await page.goto(url);
    await expect(page.getByRole('button', { name: 'Add comment', exact: true })).toBeVisible();
    expect(navigations).toEqual([url]);
    expect(page.url()).toBe(url);
    await expect(page.locator('iframe[title="uier background sign-in"]')).toHaveCount(0);
    // Review API identity is a member; the app's own cookie is never sent to the host.
    expect((await context.cookies(site.origin())).some(cookie => cookie.name.startsWith('uier_'))).toBe(false);
    await page.getByRole('button', { name: 'Add comment', exact: true }).click();
    const heading = await page.getByRole('heading', { level: 1 }).boundingBox();
    await page.mouse.click(heading!.x + 20, heading!.y + heading!.height / 2);
    await page.getByRole('textbox', { name: 'Comment', exact: true }).fill('Signed in automatically.');
    await page.getByRole('textbox', { name: 'Comment', exact: true }).press('Enter');
    await expect(commentBubble(page, 1)).toBeVisible();
    await expect(openThread(page).getByText('You', { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Options', exact: true }).click();
    await page.getByRole('button', { name: 'Exit review', exact: true }).click();
    await expect(toolbar(page)).toHaveCount(0);
    await page.reload();
    await expect(toolbar(page)).toHaveCount(0);
    // An explicit review link starts it again.
    await page.goto(`${url}?toolbar-code=${project}`);
    await expect(page.getByRole('button', { name: 'Add comment', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Options', exact: true }).click();
    await page.getByRole('button', { name: 'Sign out…', exact: true }).click();
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await expect(toolbar(page)).toContainText('Sign in to see and leave comments.');
    await page.reload();
    await expect(toolbar(page)).toContainText('Sign in to see and leave comments.');
    // An invalid code must not override the reviewer's explicit background-sign-in opt-out.
    await page.goto(`${url}?toolbar-code=${project}&uier-token=${'x'.repeat(43)}`);
    await expect(toolbar(page)).toContainText('Sign in to see and leave comments.');
    // Explicit authentication overrides the opt-out, without another app login.
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Add comment', exact: true })).toBeVisible();
    expect(page.url()).not.toContain('uier-token');
    expect(page.url()).not.toContain(baseURL!);
});

test('blocked cookies leave ordinary visitors alone and preserve explicit sign-in', async ({ page }) => {
    await signIn(page, uniqueEmail('blocked-cookies'));
    const project = await createProject(page, { urls: [site.origin()] });
    // The Lax app cookie remains; simulate a browser refusing the cross-site handoff cookie.
    await page.goto('about:blank');
    await page.context().clearCookies({ name: '__Secure-uier_review_sso' });
    // Strip it on the cross-site request as well, including after explicit session changes.
    await page.route(`**/api/review/${project}/sso`, async route => {
        const headers = await route.request().allHeaders();
        headers.cookie = (headers.cookie ?? '').split(';').filter(cookie => !cookie.trim().startsWith('__Secure-uier_review_sso=')).join(';');
        const response = await route.fetch({ headers });
        await route.fulfill({ response });
    });
    const attempted = page.waitForResponse(response => response.url().endsWith(`/api/review/${project}/sso`));
    await page.goto(`${site.origin()}/${project}/pricing`);
    expect((await attempted).status()).toBe(204);
    await expect(page.locator('iframe[title="uier background sign-in"]')).toHaveCount(0);
    await expect(toolbar(page)).toHaveCount(0);
    // A cookie-less result must not delay a newly signed-in account on later pages.
    const nextAttempt = page.waitForResponse(response => response.url().endsWith(`/api/review/${project}/sso`));
    await page.goto(`${site.origin()}/${project}/next`);
    expect((await nextAttempt).status()).toBe(204);
    await page.goto(`${site.origin()}/${project}/pricing?toolbar-code=${project}`);
    await expect(toolbar(page)).toContainText('Sign in to see and leave comments.');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Add comment', exact: true })).toBeVisible();
});

test('a forbidden handoff backs off only passive checks in the same tab', async ({ page }) => {
    await signIn(page, uniqueEmail('sso-backoff'));
    const project = await createProject(page, { urls: [site.origin()] });
    const url = `${site.origin('unregistered')}/${project}`;
    const isSso = (entry: { url(): string }) => new URL(entry.url()).pathname === `/api/review/${project}/sso`;
    const frame = page.locator('iframe[title="uier background sign-in"]');
    let posts = 0;
    page.on('request', request => { if (isSso(request) && request.method() === 'POST') posts++; });

    const first = page.waitForResponse(isSso);
    await page.goto(`${url}/pricing`);
    expect((await first).status()).toBe(403);
    await expect(frame).toHaveCount(0);
    const now = await page.evaluate(() => Date.now());
    await page.clock.setFixedTime(new Date(now + 1000));
    const bridge = page.waitForResponse(response => new URL(response.url()).pathname === '/review-session');
    await page.goto(`${url}/next`);
    await bridge;
    await expect(frame).toHaveCount(0);
    expect(posts).toBe(1);

    await page.clock.setFixedTime(new Date(now + 61_000));
    const expired = page.waitForResponse(isSso);
    await page.goto(`${url}/pricing`);
    expect((await expired).status()).toBe(403);
    await expect(frame).toHaveCount(0);

    const explicit = page.waitForResponse(isSso);
    await page.goto(`${url}/pricing?toolbar-code=${project}`);
    expect((await explicit).status()).toBe(403);
    expect(posts).toBe(3);
    await expect(toolbar(page)).toBeVisible();
});

test('the gate checks the current viewer if the token changes while the review script loads', async ({ page }) => {
    const origin = site.origin();
    await signIn(page, uniqueEmail('lazy-changed-viewer'));
    const project = await createProject(page, { urls: [origin] });
    const authorization: (string | undefined)[] = [];
    page.on('request', request => {
        if (new URL(request.url()).pathname === `/api/review/${project}` && request.method() === 'GET')
            authorization.push(request.headers().authorization);
    });
    await page.route(/\/toolbar\/[a-f0-9]{64}\.js$/, async route => {
        await page.evaluate(project => localStorage.setItem(`uier:review-token:${project}`, 'expired-token'), project);
        await route.continue();
    });
    await page.goto(`${origin}/${project}/pricing`);
    await expect(toolbar(page)).toContainText('Sign in to see and leave comments.');
    expect(authorization[0]).toMatch(/^Bearer /);
    expect(authorization[1]).toBe('Bearer expired-token');
});

test('background sign-in rejects messages from another source or with the wrong nonce', async ({ page, baseURL }) => {
    await signIn(page, uniqueEmail('spoof'));
    const project = await createProject(page, { urls: [site.origin()] });
    await page.addInitScript(() => {
        window.addEventListener('message', event => {
            if (event.data?.type === 'test:challenge') {
                // Even an event claiming the trusted origin cannot come from this window.
                window.dispatchEvent(new MessageEvent('message', {
                    origin: event.origin, source: window,
                    data: { type: 'uier:session-result', id: event.data.id, token: event.data.token }
                }));
            }
        });
    });
    await page.route('**/review-session', route => route.fulfill({
        contentType: 'text/html', body: `<script>
        window.addEventListener('message', event => {
            const token = 'e30.' + '0'.repeat(64);
            parent.postMessage({ type: 'uier:session-result', id: 'wrong-nonce', token }, event.origin);
            parent.postMessage({ type: 'test:challenge', id: event.data.id, token }, event.origin);
        });
        parent.postMessage({ type: 'uier:session-ready' }, '*');
        </script>`
    }));
    await page.goto(`${site.origin()}/${project}/pricing?toolbar-code=${project}`);
    await expect(toolbar(page)).toContainText('Sign in to see and leave comments.');
    expect(await page.evaluate(id => localStorage.getItem(`uier:review-token:${id}`), project)).toBeNull();
    expect(page.url()).not.toContain(baseURL!);
});

test('blocked background authentication falls back to the existing review link', async ({ page }) => {
    await signIn(page, uniqueEmail('sso-blocked'));
    const project = await createProject(page, { urls: [site.origin()] });
    await page.route('**/review-session', route => route.abort());
    await page.goto(`${site.origin()}/${project}/pricing?toolbar-code=${project}`);
    await expect(toolbar(page)).toContainText('Sign in to see and leave comments.');
    await expect(page.locator('iframe[title="uier background sign-in"]')).toHaveCount(0);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Add comment', exact: true })).toBeVisible();
});

test('pending review codes survive a host authentication redirect', async ({ page }) => {
    await signIn(page, uniqueEmail('redirect'));
    const project = await createProject(page, { urls: [site.origin()] });
    await page.route('**/review-session', route => route.abort());
    let redirected = false;
    // Reproduce a host SSO navigation while browser verification is in progress, before exchange.
    page.on('request', request => {
        if (!redirected && request.url().endsWith('/review-verification')) {
            redirected = true;
            void page.goto(`${site.origin()}/${project}/returned?toolbar-code=${project}`).catch(() => {});
        }
    });
    await page.goto(`/app/review/${project}?url=${encodeURIComponent(`${site.origin()}/${project}/pricing`)}`).catch(() => {});
    await expect(page.getByRole('button', { name: 'Add comment', exact: true })).toBeVisible();
    expect(redirected).toBe(true);
    await expect(page).toHaveURL(`${site.origin()}/${project}/returned?toolbar-code=${project}`);
    expect(await page.evaluate(() => Object.keys(sessionStorage).some(key => key.startsWith('uier:review-code:')))).toBe(false);
});

test('SSO requires the companion cookie, current membership, a configured parent and same-origin transport', async ({ page, context, baseURL }) => {
    await signIn(page, uniqueEmail('sso-security'));
    const project = await createProject(page, { urls: [site.origin()] });
    const endpoint = `/api/review/${project}/sso`;
    const headers = { Origin: new URL(baseURL!).origin };
    const data = { origin: site.origin() };
    const response = await context.request.post(endpoint, { headers, data });
    expect(response.status()).toBe(200);
    expect(response.headers()['cache-control']).toBe('no-store');
    const token = (await response.json()).token;
    const info = await context.request.get(`/api/review/${project}`, { headers: { Authorization: `Bearer ${token}` } });
    expect((await info.json()).viewer.kind).toBe('member');
    const invalidRequests: { headers: Record<string, string>; data: { origin: string } }[] = [
        { headers: {}, data },
        { headers: { Origin: site.origin() }, data },
        { headers: { ...headers, 'Sec-Fetch-Site': 'cross-site' }, data },
        { headers, data: { origin: 'https://unconfigured.example' } }
    ];
    for (const invalid of invalidRequests) {
        const denied = await context.request.post(endpoint, invalid);
        expect(denied.status()).toBe(403);
        expect(denied.headers()['access-control-allow-origin']).toBeUndefined();
        expect(denied.headers()['cache-control']).toBe('no-store');
        expect(await denied.json()).toEqual({ error: 'forbidden', message: 'Only the author can do this.' });
    }
    // Only an explicit session change writes the companion: an app visit does not bring it back, so a late
    // page response cannot undo a switch or a sign-out. Selecting the account again writes it.
    await context.clearCookies({ name: '__Secure-uier_review_sso' });
    expect((await context.request.post(endpoint, { headers, data })).status()).toBe(204);
    await page.goto('/app/projects');
    expect((await context.request.post(endpoint, { headers, data })).status()).toBe(204);
    const { userId } = await (await context.request.get('/api/account/sessions')).json();
    expect((await context.request.post('/api/account/sessions', {
        headers: { ...headers, 'Sec-Fetch-Site': 'same-origin' }, data: { action: 'switch', userId }
    })).status()).toBe(200);
    expect((await context.request.post(endpoint, { headers, data })).status()).toBe(200);
    await setProjectAccess(page, project, 'Comments off');
    const disabled = await context.request.post(endpoint, { headers, data });
    expect(disabled.status()).toBe(403);
    expect(await disabled.json()).toEqual({ error: 'forbidden', message: 'Only the author can do this.' });
    expect(await (await context.request.get(`/api/review/${project}`, { headers: { Authorization: `Bearer ${token}` } })).json())
        .toMatchObject({ canComment: false, project: { access: 'disabled' } });
    await setProjectAccess(page, project, 'Invited people');
    // Leave the app before removing its identity: an open app tab reconciles ended sessions.
    await page.goto('about:blank');
    // Another signed-in account cannot use this project's background handoff.
    await context.clearCookies();
    await signIn(page, uniqueEmail('no-project-access'));
    expect((await context.request.post(endpoint, { headers, data })).status()).toBe(204);
    await page.goto(`${site.origin()}/${project}/pricing?toolbar-code=${project}`);
    await expect(toolbar(page)).toContainText('Sign in to see and leave comments.');
});
