import { randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';
import type { Browser, Locator, Page, TestInfo } from '@playwright/test';
import { startReviewedSite } from './support/reviewedSite';
import { verifiedReviewHeaders } from './support/reviewVerification';
import { expectNoAxeViolations } from './accessibility';
import { hydrated, pageStateSettings, projectPublicId, createProject, requestSignInEmail, setProjectAccess, signIn, uniqueEmail, backToComments, commentRowLink, commentRows, openComment, openCommentFilters } from './support/app';
import { chooseInboxPages, commentBubble, commentBubbles, newVisitor, openProfile, showcaseHint, animationsFinished, openThread, selectText, selectionToolbar, toolbar } from './support/toolbar';
import { pngImage } from './support/images';

// The review flow of a project (issue #34): a reviewed site on another origin embeds the toolbar
// with the project's script from the install guide, and sends the Content-Security-Policy the
// install guide's "Advanced" section lists. The project's "who can comment" setting is enforced by
// the review API (app/api/review) and shown by the toolbar.

let site: Awaited<ReturnType<typeof startReviewedSite>>;
let sitePort: number;

/** `http://<label>.localhost:<port>`: a loopback origin that is another site than the app on 127.0.0.1 */
function siteOrigin(label = 'reviewed') {
    return site.origin(label);
}

test.beforeAll(async ({ baseURL }) => {
    site = await startReviewedSite(new URL(baseURL!).origin);
    sitePort = Number(new URL(site.origin()).port);
});

test.afterAll(async () => {
    await site.close();
});

/** Fails the test when the page reports a CSP violation (the install guide's sources must be enough) */
async function watchCsp(page: Page) {
    const violations: string[] = [];
    page.on('console', message => {
        if (/Content Security Policy/i.test(message.text()))
            violations.push(message.text());
    });
    return violations;
}

/** Pins a point comment on the page's heading from the toolbar */
async function addPointComment(page: Page, text: string, { name }: { name?: string } = {}) {
    await page.getByRole('button', { name: 'Add comment' }).click();
    const heading = await page.getByRole('heading', { level: 1 }).boundingBox();
    expect(heading).not.toBeNull();
    await page.mouse.click(heading!.x + 20, heading!.y + heading!.height / 2);
    if (name)
        await page.getByRole('textbox', { name: 'Your name' }).fill(name);
    const composer = page.getByRole('textbox', { name: 'Comment', exact: true });
    await composer.fill(text);
    await composer.press('Enter');
    await expect(commentBubble(page, 1)).toBeVisible();
}

/** An owner with a project for the reviewed site, signed in on `page` */
async function ownerWithProject(page: Page, email = uniqueEmail('owner')) {
    await signIn(page, email);
    const projectId = await createProject(page, { urls: [siteOrigin()], name: 'Reviewed site' });
    return projectId;
}

async function anonymousVisitor(browser: Browser, testInfo: TestInfo) {
    return await newVisitor(browser, testInfo);
}

async function checkNotice(page: Page) {
    await page.setViewportSize({ width: 375, height: 740 });
    await expect(toolbar(page)).toHaveCSS('background-color', 'rgb(0, 0, 0)');
    const notice = page.getByRole('navigation', { name: 'uier feedback', exact: true });
    const coarse = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
    for (const control of [notice, ...await notice.getByRole('button').all(), ...await notice.getByRole('link').all()]) {
        const box = (await control.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(375);
        if (coarse) expect(box.height).toBeGreaterThanOrEqual(44);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme });
        await expectNoAxeViolations(page);
    }
}

test('invited people only: a review link signs members in, everyone else is asked to sign in', async ({ page, browser }, testInfo) => {
    const ownerEmail = uniqueEmail('owner');
    const projectId = await ownerWithProject(page, ownerEmail);

    // Someone without access sees the toolbar ask them to sign in, and no comments
    const stranger = await anonymousVisitor(browser, testInfo);
    const strangerViolations = await watchCsp(stranger.page);
    await stranger.page.goto(`${siteOrigin()}/${projectId}/pricing?toolbar-code=${projectId}`);
    await expect(toolbar(stranger.page)).toContainText('Sign in to see and leave comments.');
    await expect(stranger.page.getByRole('button', { name: 'Sign in' })).toBeVisible();
    await expect(stranger.page.getByRole('button', { name: 'Exit review' })).toBeVisible();
    await expect(stranger.page.getByRole('button', { name: 'Add comment' })).toHaveCount(0);
    await expect(showcaseHint(stranger.page)).toHaveCount(0);
    await expect(stranger.page.getByRole('button', { name: 'About uier' })).toHaveCount(0);
    expect(strangerViolations).toEqual([]);
    await checkNotice(stranger.page);
    // axe fetches external stylesheets via connect-src. Audit sign-in separately
    // from the scanner's requests; the initial toolbar CSP assertion stays above.
    const signInViolations = await watchCsp(stranger.page);

    // "Sign in" goes through the project's review link on uier (sign in, then back to the page)
    await stranger.page.getByRole('button', { name: 'Sign in' }).click();
    await expect(stranger.page).toHaveURL(/\/app\/sign-in\?next=%2Fapp%2Freview%2F/);
    const { code } = await requestSignInEmail(stranger.page, ownerEmail);
    await stranger.page.getByLabel('Sign-in code', { exact: true }).fill(code);
    await stranger.page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(stranger.page).toHaveURL(`${siteOrigin()}/${projectId}/pricing?toolbar-code=${await projectPublicId(page, projectId)}`);
    await expect(stranger.page.getByRole('button', { name: 'Add comment' })).toBeVisible();
    await expect(stranger.page.getByRole('button', { name: 'Sign in', exact: true })).toHaveCount(0);
    expect(signInViolations).toEqual([]);
    await stranger.context.close();

    // The owner opens the review link from the app: the toolbar is signed in on the site
    const violations = await watchCsp(page);
    await page.goto(`/app/review/${projectId}?url=${encodeURIComponent(`${siteOrigin()}/${projectId}/pricing`)}`);
    // The single-use code is gone from the address once the toolbar used it
    await expect(page).toHaveURL(`${siteOrigin()}/${projectId}/pricing?toolbar-code=${await projectPublicId(page, projectId)}`);
    await expect(toolbar(page)).toBeVisible();
    await addPointComment(page, 'The yearly price is missing.');
    // Posting opens the thread
    await expect(openThread(page).getByText('You', { exact: true })).toBeVisible();
    await expect(openThread(page).getByRole('button', { name: 'Status: Open. Change status', exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(openThread(page)).toBeHidden();
    // Before axe, which fetches the page's stylesheets itself (blocked by connect-src)
    expect(violations).toEqual([]);
    await expectNoAxeViolations(page);

    // The token survives a reload (kept in the site's local storage)
    await page.reload();
    await expect(commentBubbles(page)).toHaveCount(1);

    // The comment in the app: page, device, author, state
    await page.goto(`/app/projects/${projectId}`);
    const comment = await openComment(page, /^Comment/);
    await expect(comment).toHaveAccessibleName('Comment by you');
    await expect(comment).toContainText('The yearly price is missing.');
    await expect(comment).toContainText(`reviewed.localhost:${sitePort}/${projectId}/pricing`);
    await expect(comment).toContainText(testInfo.project.name.startsWith('Mobile') ? 'Mobile' : 'Desktop');
    await expect(comment).toContainText('Open');
});

test('invited sign-in shares only approved page state and loads Geist solely from the API origin', async ({ page, browser, baseURL }, testInfo) => {
    const projectId = await ownerWithProject(page);
    await page.goto(`/app/projects/${projectId}/settings/review`);
    const settings = await pageStateSettings(page);
    await settings.getByLabel('Meaningful query fields').fill('plan');
    await settings.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(settings.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
    await page.reload();
    await expect(settings.getByLabel('Meaningful query fields')).toHaveValue('plan');
    const guest = await anonymousVisitor(browser, testInfo);
    const requests: string[] = [];
    guest.page.on('request', request => requests.push(request.url()));
    try {
        await guest.page.goto(`${siteOrigin()}/${projectId}/pricing?toolbar-code=${projectId}&plan=yearly&session_token=private#private`);
        await expect(toolbar(guest.page)).toContainText('Sign in to see and leave comments.');
        await expect.poll(() => requests.some(url => url === `${baseURL}/toolbar-fonts/geist.css`)).toBe(true);
        await guest.page.evaluate(() => document.fonts.ready);
        expect(requests.filter(url => /fonts\.googleapis\.com|fonts\.gstatic\.com/.test(url))).toEqual([]);
        const font = await page.request.get('/toolbar-fonts/geist.woff2');
        expect(font.status()).toBe(200);
        expect(font.headers()['access-control-allow-origin']).toBe('*');
        expect((await font.body()).subarray(0, 4).toString()).toBe('wOF2');
        await guest.page.getByRole('button', { name: 'Sign in', exact: true }).click();
        await expect(guest.page).toHaveURL(/\/app\/sign-in\?next=/);
        const next = new URL(new URL(guest.page.url()).searchParams.get('next')!, baseURL);
        expect(next.searchParams.get('url')).toBe(`${siteOrigin()}/${projectId}/pricing?plan=yearly`);
        expect(guest.page.url()).not.toContain('private');
    } finally { await guest.context.close(); }
});

test('a schemeless localhost address opens an HTTP review and accepts feedback only on its configured origin', async ({ page }) => {
    await signIn(page, uniqueEmail('localhost'));
    const origin = `http://localhost:${sitePort}`;
    const projectId = await createProject(page, { urls: [`localhost:${sitePort}`], name: 'Local development' });
    await page.goto(`/app/projects/${projectId}/settings/environments`);
    const addresses = page.getByRole('region', { name: 'Site addresses' });
    // Shown as typed: HTTP is the default scheme of a local address
    await expect(addresses.getByLabel('Main site address')).toHaveValue(`localhost:${sitePort}`);
    await hydrated(addresses.locator('form'));

    // Saving a local path keeps its HTTP scheme after a reload.
    await addresses.getByLabel('Main site address').fill(`localhost:${sitePort}/${projectId}/pricing/`);
    await addresses.getByRole('button', { name: 'Save' }).click();
    await expect(addresses.getByRole('status')).toHaveText('Saved.');
    await page.reload();
    await expect(addresses.getByLabel('Main site address')).toHaveValue(`localhost:${sitePort}/${projectId}/pricing`);

    const apiPath = `/api/review/${projectId}`;
    const allowed = await page.request.get(apiPath, { headers: { Origin: origin } });
    expect(allowed.status()).toBe(200);
    expect(allowed.headers()['access-control-allow-origin']).toBe(origin);
    for (const otherOrigin of [`http://localhost:${sitePort === 65535 ? 65534 : sitePort + 1}`, `https://localhost:${sitePort}`]) {
        const rejected = await page.request.get(apiPath, { headers: { Origin: otherOrigin } });
        expect(rejected.status()).toBe(403);
        expect(rejected.headers()['access-control-allow-origin']).toBeUndefined();
    }

    await page.goto(`/app/review/${projectId}`);
    await expect(page).toHaveURL(`${origin}/${projectId}/pricing?toolbar-code=${await projectPublicId(page, projectId)}`);
    await addPointComment(page, 'Feedback from localhost.');
    await page.reload();
    await expect(commentBubble(page, 1)).toBeVisible();
    await page.goto(`/app/projects/${projectId}`);
    await expect(await openComment(page, 'Feedback from localhost.')).toHaveAccessibleName('Comment by you');
});

test('guest mode: anyone with the link comments under their name', async ({ page, browser }, testInfo) => {
    await signIn(page, uniqueEmail('owner'));
    const urls = [siteOrigin(), `${siteOrigin('staging')}/preview`];
    const projectId = await createProject(page, { urls, name: 'Reviewed site' });
    await setProjectAccess(page, projectId, 'Anyone with the link');

    // Onboarding, the comments region and Review settings (where the header's access label leads) share plain links for every address, main site first.
    // Keep copy assertions local to this page while other browser suites run concurrently.
    await page.addInitScript(() => {
        let copied = '';
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
            writeText: async (text: string) => { copied = text; },
            readText: async () => copied,
        } });
    });
    for (const path of [`/app/projects/${projectId}/install?onboarding=1&step=invite`, `/app/projects/${projectId}`, `/app/projects/${projectId}/settings/review`]) {
        await page.goto(path);
        if (path.endsWith(projectId))
            // The comments page keeps the guest links behind the access label in the header, shown on hover
            // (for admins the label links to Who can comment in the settings)
            await page.getByRole('link', { name: /^Anyone with the link/ }).hover();
        const links = path.endsWith('/settings/review')
            // Under Who can comment, so touch and keyboard users who follow the label reach them
            ? page.getByRole('group', { name: 'Who can comment' }).getByRole('list', { name: 'Guest links' })
            : page.getByRole('list', { name: 'Guest links' });
        await expect(links.getByRole('listitem')).toHaveCount(2);
        for (const [index, url] of urls.entries()) {
            const item = links.getByRole('listitem').nth(index);
            const expected = new URL(url);
            expected.searchParams.set('toolbar-code', await projectPublicId(page, projectId));
            await expect(item.locator('p')).toHaveText(url.replace(/^https?:\/\//, ''));
            await expect(item.locator('code')).toHaveText(expected.toString());
            await item.getByRole('button', { name: /^Copy the guest link for / }).click();
            await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(expected.toString());
        }
        await expect(links).not.toContainText('uier-token');
        await expect(links).not.toContainText('uier-check');
        await expect(links).not.toContainText('/app/review/');
        if (path.endsWith(projectId)) {
            // The empty list keeps the install action without duplicating the guest links.
            await expect(page.locator('[data-slot="empty"]').getByRole('list', { name: 'Guest links' })).toHaveCount(0);
        }
        for (const colorScheme of ['light', 'dark'] as const) {
            await page.emulateMedia({ colorScheme });
            await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${colorScheme}\\b`));
            await page.waitForFunction(() => document.getAnimations().every(animation => animation.playState !== 'running'));
            await expectNoAxeViolations(page);
        }
    }

    const guest = await anonymousVisitor(browser, testInfo);
    const violations = await watchCsp(guest.page);
    await guest.page.goto(`${siteOrigin()}/${projectId}/?toolbar-code=${projectId}`);
    await expect(guest.page.getByRole('button', { name: 'Add comment' })).toBeVisible();

    // The name is asked for once
    await addPointComment(guest.page, 'Can the button be bigger?', { name: 'Ana Guest' });
    // Posting opens the thread
    const thread = openThread(guest.page);
    await expect(thread.getByText('You', { exact: true })).toBeVisible();
    const reply = thread.getByRole('textbox', { name: 'Reply' });
    await expect(thread.getByRole('textbox', { name: 'Your name' })).toHaveCount(0);
    await reply.fill('On mobile especially.');
    await reply.press('Enter');
    await expect(commentBubble(guest.page, 2)).toBeVisible();
    expect(violations).toEqual([]);
    await guest.context.close();

    // The owner sees the guest's name in the app
    await page.goto(`/app/projects/${projectId}`);
    const comment = await openComment(page, /^Comment/);
    await expect(comment).toHaveAccessibleName('Comment by Ana Guest');
    await expect(comment).toContainText('Can the button be bigger?');
    await expect(comment).toContainText('On mobile especially.');
});

// uier #519: a guest who has an account can sign in from the toolbar and comment as themselves
test('guest mode: a guest with an account signs in from the toolbar', async ({ page, browser, baseURL }, testInfo) => {
    const email = uniqueEmail('owner');
    await signIn(page, email);
    const projectId = await createProject(page, { urls: [siteOrigin()], name: 'Reviewed site' });
    await setProjectAccess(page, projectId, 'Anyone with the link');
    const publicId = await projectPublicId(page, projectId);

    const guest = await anonymousVisitor(browser, testInfo);
    await guest.page.goto(`${siteOrigin()}/${projectId}/pricing?toolbar-code=${projectId}`);
    await expect(guest.page.getByRole('button', { name: 'Add comment' })).toBeVisible();

    // Profile (or Options on a phone) says the guest can sign in, and offers it
    let popover = await openProfile(guest.page);
    await expect(popover).toContainText('Member of this project? Sign in to comment with your uier account.');
    await expect(popover.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
    await expectNoAxeViolations(guest.page);
    await guest.page.keyboard.press('Escape');
    await expect(popover).toBeHidden();
    // Options lists it too
    const options = guest.page.getByRole('dialog', { name: 'Options' });
    await toolbar(guest.page).getByRole('button', { name: 'Options', exact: true }).click();
    await expect(options.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
    await guest.page.keyboard.press('Escape');
    // Closed (and the focus back on its button) before Profile opens
    await expect(options).toBeHidden();

    // It goes through the project's review link on uier and back to the same page, signed in
    popover = await openProfile(guest.page);
    await popover.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(guest.page).toHaveURL(/\/app\/sign-in\?next=%2Fapp%2Freview%2F/);
    const reviewLink = new URL(new URL(guest.page.url()).searchParams.get('next')!, baseURL);
    expect(reviewLink.pathname).toBe(`/app/review/${publicId}`);
    expect(reviewLink.searchParams.get('url')).toBe(`${siteOrigin()}/${projectId}/pricing`);
    await signIn(guest.page, email, { from: guest.page.url() });
    await expect(guest.page).toHaveURL(`${siteOrigin()}/${projectId}/pricing?toolbar-code=${publicId}`);
    await expect(guest.page.getByRole('button', { name: 'Add comment' })).toBeVisible();
    popover = await openProfile(guest.page);
    await expect(popover).toContainText('You are signed in to uier.');
    await expect(popover).not.toContainText('Member of this project?');
    await expect(guest.page.getByRole('button', { name: 'Sign in', exact: true })).toHaveCount(0);
    await guest.page.keyboard.press('Escape');
    await expect(popover).toBeHidden();
    await toolbar(guest.page).getByRole('button', { name: 'Options', exact: true }).click();
    await expect(options.getByRole('button', { name: 'Language' })).toBeVisible();
    await expect(options.getByRole('button', { name: 'Sign in', exact: true })).toHaveCount(0);
    await guest.context.close();
});

test('a React site adds the project\'s toolbar with the React component', async ({ page, browser, baseURL }, testInfo) => {
    const projectId = await ownerWithProject(page);
    await setProjectAccess(page, projectId, 'Anyone with the link');
    const appOrigin = new URL(baseURL!).origin;

    // `<UierToolbar project={projectId} />`, opened with `?review=true`: the link has no project code
    const guest = await anonymousVisitor(browser, testInfo);
    const violations = await watchCsp(guest.page);
    const reviewInfo = guest.page.waitForResponse(response => response.request().method() === 'GET'
        && new URL(response.url()).pathname === `/api/review/${projectId}`);
    await guest.page.goto(`${siteOrigin()}/${projectId}/?review=true&embed=react`);
    await expect(guest.page.locator(`script[data-uier-mode="review"][data-uier-project="${projectId}"]`))
        .toHaveAttribute('src', `${appOrigin}/toolbar.js`);
    // The toolbar uses the project's review API
    expect((await reviewInfo).status()).toBe(200);
    await expect(guest.page.getByRole('button', { name: 'Add comment' })).toBeVisible();

    // "View project" opens the script's project
    await guest.page.getByRole('button', { name: 'Options', exact: true }).click();
    await expect(guest.page.getByRole('link', { name: 'View project' })).toHaveAttribute('href', `${appOrigin}/app/projects/${projectId}`);
    expect(violations).toEqual([]);
    await guest.context.close();
});

test('a screenshot with a comment on the project\'s site, shown in the toolbar and the app', async ({ page, request, browser }, testInfo) => {
    const projectId = await ownerWithProject(page);
    await setProjectAccess(page, projectId, 'Anyone with the link');

    // The guest takes it with the comment; the site's CSP (the install guide's sources) allows it
    const guest = await anonymousVisitor(browser, testInfo);
    const violations = await watchCsp(guest.page);
    await guest.page.goto(`${siteOrigin()}/${projectId}/pricing?toolbar-code=${projectId}`);
    await guest.page.getByRole('button', { name: 'Add comment' }).click();
    const heading = await guest.page.getByRole('heading', { level: 1 }).boundingBox();
    await guest.page.mouse.click(heading!.x + 20, heading!.y + heading!.height / 2);
    const draft = guest.page.getByRole('dialog', { name: 'New comment' });
    await draft.getByRole('textbox', { name: 'Your name' }).fill('Dana');
    await draft.getByRole('textbox', { name: 'Comment' }).fill('The price is hard to find.');
    await expect(draft.getByRole('img')).toHaveCount(0);
    await draft.getByRole('button', { name: 'Post comment' }).click();

    // The thread fetches it from the review API (with the reviewer's headers, as a data: image)
    const shown = openThread(guest.page).getByRole('button', { name: 'Screenshot of the commented part of the page' });
    await expect(shown).toBeVisible();
    await expect.poll(async () => await shown.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    // Supplying evidence reuses the cross-origin verification/CORS path and the guest's identity.
    await openThread(guest.page).getByLabel('Upload screenshot image').setInputFiles({
        name: 'supplied.png', mimeType: 'image/png', buffer: Buffer.from(pngImage.split(',')[1]!, 'base64')
    });
    await expect(openThread(guest.page).getByRole('status')).toContainText('Screenshot replaced.');
    await expect.poll(async () => await shown.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(3);
    expect(violations).toEqual([]);
    await guest.context.close();

    // The review API serves it to the project's sites only
    const headers = await verifiedReviewHeaders(request, projectId, siteOrigin());
    const [comment] = await (await request.get(`/api/review/${projectId}/comments?path=/${projectId}/pricing`, { headers })).json() as { id: string; screenshot?: { width: number; height: number } }[];
    expect(comment!.screenshot?.width).toBeGreaterThan(0);
    const image = await request.get(`/api/review/${projectId}/comments/${comment!.id}/screenshot`, { headers });
    expect(image.status()).toBe(200);
    expect(image.headers()['content-type']).toBe('image/png');
    expect(image.headers()['access-control-allow-origin']).toBe(siteOrigin());
    expect((await request.get(`/api/review/${projectId}/comments/${comment!.id}/screenshot`, { headers: { ...headers, Origin: siteOrigin('elsewhere') } })).status()).toBe(403);
    const imageUrl = `/api/review/${projectId}/comments/${comment!.id}/screenshot`;
    const data = { screenshot: pngImage, expectedRevision: null };
    expect((await request.post(imageUrl, { headers, data })).status()).toBe(403); // another guest
    expect((await request.post(imageUrl, { headers: { ...headers, Origin: siteOrigin('elsewhere') }, data })).status()).toBe(403);
    const preflight = await request.fetch(imageUrl, { method: 'OPTIONS', headers: { Origin: siteOrigin(), 'Access-Control-Request-Method': 'POST' } });
    expect(preflight.headers()['access-control-allow-methods']).toContain('POST');

    // The app shows it on the comment, and opens it full size
    await page.goto(`/app/projects/${projectId}`);
    const card = await openComment(page, /^Comment/);
    await expect(card).toHaveAccessibleName('Comment by Dana');
    const appImage = card.getByRole('img', { name: 'Commented part of the page', exact: true });
    await expect(appImage).toBeVisible();
    await expect.poll(async () => await appImage.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(comment!.screenshot!.width);
    const thumbnail = card.getByRole('button', { name: 'Screenshot of the commented part of the page' });
    // Even tiny supplied images keep a visible thumbnail and a usable expansion target.
    expect((await thumbnail.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect((await thumbnail.boundingBox())!.width).toBeGreaterThanOrEqual(44);
    // The open thread shows it larger, inside the thread
    expect((await thumbnail.boundingBox())!.width).toBeLessThanOrEqual((await card.boundingBox())!.width);
    await thumbnail.click();
    const expanded = page.getByRole('dialog', { name: 'Screenshot', exact: true });
    await expect(expanded.getByRole('img', { name: 'Expanded screenshot' })).toBeVisible();
    await expectNoAxeViolations(page);
    await expanded.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(expanded).toBeHidden();
    await expect(thumbnail).toBeFocused();
});

test('strict style CSP supports point mode, text highlights, inline threads, inbox and capture', async ({ page, browser, request, baseURL }, testInfo) => {
    const projectId = await ownerWithProject(page);
    await setProjectAccess(page, projectId, 'Anyone with the link');
    const guest = await anonymousVisitor(browser, testInfo);
    const violations = await watchCsp(guest.page);
    const response = await guest.page.goto(`${siteOrigin()}/${projectId}/pricing?review=true`);
    const policy = response!.headers()['content-security-policy'];
    expect(policy).toContain(`style-src 'self' ${new URL(baseURL!).origin}`);
    expect(policy).not.toContain('unsafe-inline');
    await addPointComment(guest.page, 'Point under a strict style policy.', { name: 'Strict reviewer' });
    await expect(openThread(guest.page).getByRole('button', { name: 'Screenshot of the commented part of the page' })).toBeVisible();
    await guest.page.keyboard.press('Escape');
    await selectText(guest.page, 'Every plan includes the toolbar.');
    await selectionToolbar(guest.page).getByRole('button', { name: 'Comment', exact: true }).click();
    await guest.page.getByRole('textbox', { name: 'Comment', exact: true }).fill('Text under the same policy.');
    await guest.page.getByRole('button', { name: 'Post comment', exact: true }).click();
    await expect(guest.page.locator('[data-uier-highlight]')).not.toHaveCount(0);
    await guest.page.keyboard.press('Escape');
    const headers = await verifiedReviewHeaders(request, projectId, siteOrigin());
    const comments = await (await request.get(`/api/review/${projectId}/comments?path=/${projectId}/pricing`, { headers })).json() as { id: string }[];
    await guest.page.evaluate(id => {
        const slot = document.createElement('div');
        slot.dataset.uierThread = id;
        document.querySelector('main')!.appendChild(slot);
    }, comments[0]!.id);
    const inline = guest.page.getByRole('region', { name: 'Headline comment thread' });
    await expect(inline).toBeVisible();
    await expect(inline).toHaveCSS('border-top-width', '1px');
    expect(await guest.page.locator('[data-uier-thread]').evaluate(element => element.shadowRoot?.adoptedStyleSheets.length)).toBe(1);
    await toolbar(guest.page).getByRole('button', { name: /^Inbox/ }).click();
    await expect(guest.page.getByRole('complementary', { name: 'Comments' })).toBeVisible();
    expect(violations).toEqual([]);
    await guest.context.close();
});

test('guest edits and original reproduction details persist; only members see and copy the details', async ({ page, browser, request }, testInfo) => {
    const projectId = await ownerWithProject(page);
    await setProjectAccess(page, projectId, 'Anyone with the link');
    const guest = await anonymousVisitor(browser, testInfo);
    // Edge on macOS: the low-entropy hints name the browser, the high-entropy ones the real macOS version
    await guest.page.addInitScript(() => Object.defineProperty(navigator, 'userAgentData', { configurable: true, value: {
        brands: [{ brand: 'Not_A Brand', version: '99' }, { brand: 'Chromium', version: '123' }, { brand: 'Microsoft Edge', version: '123' }], platform: 'macOS', mobile: false,
        getHighEntropyValues: async () => ({ platformVersion: '15.1.0', model: '' })
    } }));
    await guest.page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    const input = testInfo.project.name.startsWith('Mobile') ? 'Touch' : 'Mouse or trackpad';
    const path = `/${projectId}/pricing`;
    await guest.page.goto(`${siteOrigin()}${path}?toolbar-code=${projectId}&session_token=never-copy-this#private`);
    const originalViewport = await guest.page.evaluate(() => [innerWidth, innerHeight]);
    await guest.page.getByRole('button', { name: 'Add comment' }).click();
    const heading = (await guest.page.getByRole('heading', { level: 1 }).boundingBox())!;
    await guest.page.mouse.click(heading.x + 20, heading.y + heading.height / 2);
    const draft = guest.page.getByRole('dialog', { name: 'New comment' });
    await draft.getByRole('textbox', { name: 'Your name' }).fill('Context reviewer');
    await guest.page.setViewportSize({ width: 360, height: 680 });
    await draft.getByRole('textbox', { name: 'Comment', exact: true }).fill('Original report.');
    const posted = guest.page.waitForResponse(response => new URL(response.url()).pathname === `/api/review/${projectId}/comments` && response.request().method() === 'POST');
    await draft.getByRole('button', { name: 'Post comment' }).click();
    const response = await posted;
    const sent = response.request().postDataJSON();
    expect(sent.device.windowSize).toEqual(originalViewport);
    expect(sent.device.browser).toBe('Microsoft Edge (123)');
    expect(sent.device.os).toBe('macOS 15.1');
    expect(sent.device).toMatchObject({ colorScheme: 'dark', reducedMotion: true, pageLanguage: 'en', input: input === 'Touch' ? 'touch' : 'mouse' });
    expect(sent.device.capturedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    // Parsed names only: never the user-agent string itself
    const userAgent = await guest.page.evaluate(() => navigator.userAgent);
    expect(JSON.stringify(sent)).not.toContain(userAgent);
    expect(Object.keys(sent.device).sort()).toEqual(['browser', 'capturedAt', 'colorScheme', 'input', 'os', 'pageLanguage', 'pixelRatio', 'reducedMotion', 'size', 'windowSize']);
    const savedComment = await response.json();
    expect(savedComment.reproduction).toBeUndefined();
    const forbidden = await request.patch(`/api/review/${projectId}/comments/${savedComment.id}/replies/${savedComment.thread.items[0].id}`, {
        headers: await verifiedReviewHeaders(request, projectId, siteOrigin(), randomBytes(32).toString('base64url')),
        data: { text: 'An unrelated guest cannot edit this', expectedText: 'Original report.' }
    });
    expect(forbidden.status()).toBe(403);
    const guestThread = openThread(guest.page);
    // Guests see the screen size and viewport, never the member-only browser, OS or reproduction details
    const guestDevice = guestThread.getByRole('button', { name: /^Device:/ });
    await expect(guestDevice).toHaveAccessibleName(new RegExp(`^Device: \\w+ · ${originalViewport[0]}×${originalViewport[1]} px$`));
    await guestDevice.click();
    const guestDetails = guest.page.getByRole('dialog', { name: 'Device', exact: true });
    await expect(guestDetails).toContainText(`${originalViewport[0]}×${originalViewport[1]} CSS px`);
    await expect(guestDetails).not.toContainText('Microsoft Edge');
    await expect(guestDetails).not.toContainText('macOS');
    await expect(guestDetails).not.toContainText('Colour scheme');
    await expect(guestDetails).not.toContainText('Reduced motion');
    await expect(guestThread.locator('[data-browser-mark], [data-os-mark]')).toHaveCount(0);
    await expect(guestDetails.getByRole('button', { name: 'Copy reproduction details' })).toHaveCount(0);
    // Escape closes only the details and returns focus to the icons
    await guest.page.keyboard.press('Escape');
    await expect(guestDetails).toBeHidden();
    await expect(guestDevice).toBeFocused();
    await guestThread.getByRole('textbox', { name: 'Reply', exact: true }).fill('Original reply.');
    await guestThread.getByRole('button', { name: 'Post reply', exact: true }).click();
    await guestThread.getByRole('button', { name: 'More options for your reply' }).click();
    await guest.page.getByRole('dialog', { name: 'Reply options', exact: true }).getByRole('button', { name: 'Edit', exact: true }).click();
    await guestThread.getByRole('textbox', { name: 'Edit reply', exact: true }).fill('Corrected guest reply.');
    await guestThread.getByRole('button', { name: 'Save changes' }).click();
    await expect(guestThread).toContainText('Corrected guest reply. (edited)');
    await guest.context.close();

    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text: string) => {
        (window as Window & { copiedContext?: string }).copiedContext = text;
    } } }));
    await page.goto(`/app/review/${projectId}?url=${encodeURIComponent(`${siteOrigin()}${path}?session_token=never-copy-this#private`)}`);
    await page.locator('[data-uier-comment]').click();
    const thread = openThread(page);
    // The screen and browser icons by the time name the original capture
    const device = thread.getByRole('button', { name: /^Device:/ });
    await expect(device).toHaveAccessibleName(/Microsoft Edge \(123\) · macOS 15\.1/);
    // The browser's own mark beside the screen icon
    await expect(device.locator('[data-browser-mark="edge"]')).toBeVisible();
    const details = page.getByRole('dialog', { name: 'Device and browser' });
    if (!testInfo.project.name.startsWith('Mobile')) {
        // Hovering shows the details and never moves focus, neither into them nor back to the icons
        await device.hover();
        await expect(details).toContainText('Microsoft Edge (123)');
        await page.mouse.move(0, 0);
        await expect(details).toBeHidden();
        await expect(device).not.toBeFocused();
    }
    // Enter opens them with focus on the copy button
    await device.focus();
    await page.keyboard.press('Enter');
    const copyDetails = details.getByRole('button', { name: 'Copy reproduction details', exact: true });
    await expect(copyDetails).toBeFocused();
    await expect(details).toContainText(`${originalViewport[0]}×${originalViewport[1]} CSS px`);
    await expect(details).toContainText('macOS 15.1');
    // Each name with its mark
    await expect(details.locator('[data-browser-mark="edge"]')).toBeVisible();
    await expect(details.locator('[data-os-mark="macos"]')).toBeVisible();
    // The settings the page was seen with, as the app's tiles: an icon each and the compact words (`DeviceDetails`)
    await expect(details.getByRole('definition')).toHaveText([input === 'Touch' ? 'Touch' : 'Mouse', 'Dark', 'Reduced', 'en']);
    await expect(details.getByRole('term')).toHaveText(['Input', 'Theme', 'Motion', 'Language']);
    await expect(details.getByRole('term').locator('[data-device-icon]')).toHaveCount(4);
    await expect(details).toContainText('Captured');
    await expect(details.getByRole('link', { name: 'Reviewed page' })).toHaveAttribute('href', `${siteOrigin()}${path}`);
    await copyDetails.click();
    await expect(details).toBeVisible();
    await expectNoAxeViolations(page);
    // Escape closes only the details and returns focus to the icons
    await page.keyboard.press('Escape');
    await expect(details).toBeHidden();
    await expect(device).toBeFocused();
    await expect(thread).toBeVisible();
    const copied = await page.evaluate(() => (window as Window & { copiedContext?: string }).copiedContext);
    expect(copied).toContain(`Viewport: ${originalViewport[0]}×${originalViewport[1]} CSS px`);
    expect(copied).toContain(`Captured: ${sent.device.capturedAt}`);
    expect(copied).toContain(`Operating system: macOS 15.1\nViewport: ${originalViewport[0]}×${originalViewport[1]} CSS px`);
    expect(copied).toContain(`Input: ${input}\nColour scheme: Dark\nReduced motion: On\nPage language: en\n`);
    expect(copied).not.toMatch(/never-copy-this|toolbar-code|uier-token|session_token|#private/);
    await thread.getByRole('button', { name: 'Thread options', exact: true }).click();
    await page.getByRole('dialog', { name: 'Thread options', exact: true }).getByRole('button', { name: 'Edit', exact: true }).click();
    await thread.getByRole('textbox', { name: 'Edit comment', exact: true }).fill('Admin clarified the report.');
    await thread.getByRole('button', { name: 'Save changes' }).click();
    await expect(thread).toContainText('Admin clarified the report. (edited)');
    await page.reload();
    await page.locator('[data-uier-comment]').click();
    await openThread(page).getByRole('button', { name: /^Device:/ }).click();
    await details.getByRole('button', { name: 'Copy reproduction details', exact: true }).click();
    expect(await page.evaluate(() => (window as Window & { copiedContext?: string }).copiedContext)).toBe(copied);

    await page.goto(`/app/projects/${projectId}`);
    const card = await openComment(page, /^Comment/);
    await expect(card).toHaveAccessibleName('Comment by Context reviewer');
    await expect(card).toContainText('Admin clarified the report. (edited)');
    await expect(card).toContainText('Corrected guest reply. (edited)');
    // The screen and browser icons by the time: hovering shows the original capture, a click keeps it open to copy
    const cardDevice = card.getByRole('button', { name: /^Device:/ });
    await expect(cardDevice).toHaveAccessibleName(/Microsoft Edge \(123\) · macOS/);
    await expect(cardDevice.locator('[data-browser-mark="edge"]')).toBeVisible();
    // The same details dialog as the toolbar's (`details` above)
    if (!testInfo.project.name.startsWith('Mobile')) {
        await cardDevice.hover();
        await expect(details).toContainText('Microsoft Edge (123)');
        await page.mouse.move(0, 0);
        await expect(details).toBeHidden();
        // Hovering never moves focus, neither into the details nor back to the icons
        await expect(cardDevice).not.toBeFocused();
    }
    await cardDevice.click();
    await expect(details).toContainText(`${originalViewport[0]}×${originalViewport[1]} CSS px`);
    await expect(details).toContainText('macOS 15.1');
    // The same tiles and compact words as the toolbar; the clipboard keeps the original details checked above.
    await expect(details.getByRole('definition')).toHaveText([input === 'Touch' ? 'Touch' : 'Mouse', 'Dark', 'Reduced', 'en']);
    await expect(details.getByRole('term')).toHaveText(['Input', 'Theme', 'Motion', 'Language']);
    await expect(details.getByRole('term').locator('[data-device-icon]')).toHaveCount(4);
    await expect(details.locator('[data-browser-mark="edge"]')).toBeVisible();
    await expect(details.locator('[data-os-mark="macos"]')).toBeVisible();
    await expect(details.getByRole('link', { name: 'Reviewed page' })).toHaveAttribute('href', `${siteOrigin()}${path}`);
    await details.getByRole('button', { name: 'Copy reproduction details', exact: true }).click();
    await expect(details).toBeVisible();
    expect(await page.evaluate(() => (window as Window & { copiedContext?: string }).copiedContext)).toBe(copied);
    await expectNoAxeViolations(page);
});

test('browsers without client hints are named from the user-agent string, an iPad asking for the desktop site too', async ({ page, browser }, testInfo) => {
    const projectId = await ownerWithProject(page);
    await setProjectAccess(page, projectId, 'Anyone with the link');
    const guest = await anonymousVisitor(browser, testInfo);
    // Safari on an iPad: no client hints, a Mac's user-agent string and a touch screen
    await guest.page.addInitScript(() => {
        Object.defineProperty(navigator, 'userAgentData', { configurable: true, value: undefined });
        Object.defineProperty(navigator, 'userAgent', { configurable: true, value: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15' });
        Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, value: 5 });
    });
    await guest.page.goto(`${siteOrigin()}/${projectId}/pricing?toolbar-code=${projectId}`);
    await guest.page.getByRole('button', { name: 'Add comment' }).click();
    const heading = (await guest.page.getByRole('heading', { level: 1 }).boundingBox())!;
    await guest.page.mouse.click(heading.x + 20, heading.y + heading.height / 2);
    const draft = guest.page.getByRole('dialog', { name: 'New comment' });
    await draft.getByRole('textbox', { name: 'Your name' }).fill('Tablet reviewer');
    await draft.getByRole('textbox', { name: 'Comment', exact: true }).fill('From an iPad.');
    const posted = guest.page.waitForResponse(response => new URL(response.url()).pathname === `/api/review/${projectId}/comments` && response.request().method() === 'POST');
    await draft.getByRole('button', { name: 'Post comment' }).click();
    const sent = (await posted).request().postDataJSON();
    expect(sent.device).toMatchObject({ browser: 'Safari (18.1)', os: 'iPadOS 18.1' });
    expect(JSON.stringify(sent)).not.toContain('Intel Mac OS X');
    await guest.context.close();
});

for (const layout of ['html-scroll', 'body-hidden']) {
    test(`a screenshot far down a long page is not blank (${layout})`, async ({ page, browser }, testInfo) => {
        const projectId = await ownerWithProject(page);
        await setProjectAccess(page, projectId, 'Anyone with the link');

        // CSS that turns a copy of the page into a clipped box, and a lazy image that never loads
        const guest = await anonymousVisitor(browser, testInfo);
        await guest.page.goto(`${siteOrigin()}/${projectId}/long?toolbar-code=${projectId}&layout=${layout}`);
        await expect(guest.page.getByRole('button', { name: 'Add comment' })).toBeVisible();
        const row = guest.page.locator('#row-30');
        await row.scrollIntoViewIfNeeded();
        expect(await guest.page.evaluate(() => window.scrollY)).toBeGreaterThan(await guest.page.evaluate(() => window.innerHeight));
        await guest.page.getByRole('button', { name: 'Add comment' }).click();
        const box = await row.boundingBox();
        await guest.page.mouse.click(box!.x + 20, box!.y + box!.height / 2);
        const draft = guest.page.getByRole('dialog', { name: 'New comment' });
        await draft.getByRole('textbox', { name: 'Your name' }).fill('Dana');
        await draft.getByRole('textbox', { name: 'Comment' }).fill('Row 30 says it twice.');

        // Without waiting for the lazy image
        const started = Date.now();
        await draft.getByRole('button', { name: 'Post comment' }).click();
        const savedThread = guest.page.getByRole('dialog', { name: 'Comment thread' });
        await savedThread.getByRole('region', { name: 'Screenshot evidence' }).scrollIntoViewIfNeeded();
        const preview = savedThread.getByRole('img', { name: 'Commented part of the page', exact: true });
        await expect(preview).toBeVisible();
        expect(Date.now() - started).toBeLessThan(5_000);

        // The row's text is in it (dark pixels on the white page)
        const ink = await preview.evaluate(async (img: HTMLImageElement) => {
            await img.decode();
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth;
            canvas.height = img.naturalHeight;
            const context = canvas.getContext('2d')!;
            context.drawImage(img, 0, 0);
            const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
            let dark = 0;
            for (let i = 0; i < data.length; i += 4) {
                if (data[i]! + data[i + 1]! + data[i + 2]! < 300) {
                    dark++;
                }
            }
            return dark / (data.length / 4);
        });
        expect(ink).toBeGreaterThan(0.005);
        await guest.context.close();
    });
}

test('comments off: the toolbar says so and the API refuses', async ({ page, request }) => {
    const projectId = await ownerWithProject(page);
    await setProjectAccess(page, projectId, 'Comments off');

    for (const path of [`/app/projects/${projectId}/install?onboarding=1&step=invite`, `/app/projects/${projectId}`, `/app/projects/${projectId}/settings/review`]) {
        await page.goto(path);
        if (path.endsWith('/settings/review')) {
            const access = page.getByRole('group', { name: 'Who can comment' });
            await expect(access.getByRole('radio', { name: 'Comments off', exact: true })).toBeChecked();
            await expect(access).toContainText('Nobody can leave comments on the site. Existing comments stay here.');
        } else {
            const content = path.endsWith(projectId)
                ? page.locator('[data-slot="empty"]')
                : page.getByRole('region', { name: 'Invite a reviewer' });
            await expect(content).toContainText('Comments are off.');
            await expect(content.getByRole('link', { name: 'Settings', exact: true })).toHaveAttribute('href', `/app/projects/${projectId}/settings/review`);
            if (path.endsWith(projectId))
                await expect(content.getByRole('link', { name: 'Set up reviews' })).toBeVisible();
        }
        await expect(page.getByRole('button', { name: 'Invite', exact: true })).toHaveCount(0);
        await expect(page.getByRole('list', { name: 'Guest links' })).toHaveCount(0);
        for (const colorScheme of ['light', 'dark'] as const) {
            await page.emulateMedia({ colorScheme });
            await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${colorScheme}\\b`));
            await page.waitForFunction(() => document.getAnimations().every(animation => animation.playState !== 'running'));
            await expectNoAxeViolations(page);
        }
    }

    await page.goto(`/app/review/${projectId}?url=${encodeURIComponent(`${siteOrigin()}/${projectId}/`)}`);
    await expect(toolbar(page)).toContainText('Comments are turned off for this project.');
    await expect(page.getByRole('button', { name: 'Add comment' })).toHaveCount(0);
    await checkNotice(page);
    await expect(toolbar(page).getByRole('button')).toHaveCount(1);

    // The notice still ends the review: the toolbar leaves, also after a reload
    await expect(page).toHaveURL(`${siteOrigin()}/${projectId}/?toolbar-code=${await projectPublicId(page, projectId)}`);
    await page.getByRole('button', { name: 'Exit review' }).click();
    await expect(page.locator('#uier-toolbar')).toHaveCount(0);
    await expect(page).toHaveURL(`${siteOrigin()}/${projectId}/`);
    // After the load event: the toolbar script has run (it is deferred) and mounts synchronously
    await page.reload();
    await expect(page.locator('#uier-toolbar')).toHaveCount(0);

    const response = await request.get(`/api/review/${projectId}/comments?path=/`, {
        headers: { Origin: siteOrigin(), 'X-Uier-Visitor': randomBytes(32).toString('base64url') }
    });
    expect(response.status()).toBe(403);
    expect((await response.json()).error).toBe('comments_disabled');
});

test('the toolbar works only on the project\'s own sites', async ({ page, request, baseURL }) => {
    const projectId = await ownerWithProject(page);
    await setProjectAccess(page, projectId, 'Anyone with the link');

    await page.addInitScript(projectId => {
        localStorage.setItem(`uier:review-token:${projectId}`, 'private-review-token');
        localStorage.setItem('uier:visitor', 'private-visitor-id');
        localStorage.setItem('uier:guest-name', 'Private guest name');
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
            writeText: async (text: string) => { (window as Window & { copiedNote?: string }).copiedNote = text; }
        } });
    }, projectId);
    await page.goto(`${siteOrigin('elsewhere')}/${projectId}/private-path?toolbar-code=other-project&secret=private-query#private-hash`);
    await expect(toolbar(page)).toContainText('uier can\'t open this project here.');
    await expect(page.getByRole('button', { name: 'Exit review' })).toBeVisible();
    await checkNotice(page);

    const copy = page.getByRole('button', { name: 'Copy note for the owner', exact: true });
    await page.keyboard.press('Tab');
    await expect(copy).toBeFocused();
    await copy.press('Enter');
    const expectedNote = [
        "uier can't open this project here.",
        `Site address: ${siteOrigin('elsewhere')}`,
        `Project code: ${projectId}`,
        `Project settings: ${baseURL}/app/projects/${projectId}/settings`,
        'Ask a project admin to check the installation and add this address under Site addresses if it belongs to the project.'
    ].join('\n');
    expect(await page.evaluate(() => (window as Window & { copiedNote?: string }).copiedNote)).toBe(expectedNote);
    await expect(page.getByRole('status')).toHaveText('Note copied');
    for (const privateValue of ['Reviewed site', siteOrigin(), 'private-review-token', 'private-visitor-id', 'Private guest name', 'private-path', 'private-query', 'private-hash', 'other-project'])
        expect(expectedNote).not.toContain(privateValue);

    // Missing clipboard support retains the exact same, selectable plain text.
    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
    await copy.press('Enter');
    const manual = page.getByRole('textbox', { name: 'The note could not be copied. Copy it from here:' });
    await expect(manual).toHaveValue(expectedNote);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Exit review' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(manual).toBeFocused();
    expect(await manual.evaluate((element: HTMLTextAreaElement) => element.selectionEnd - element.selectionStart)).toBe(expectedNote.length);
    await checkNotice(page);
    await page.getByRole('button', { name: 'Exit review' }).press('Enter');
    await expect(page.locator('#uier-toolbar')).toHaveCount(0);

    // CORS: preflights are answered for the project's origins only
    const allowed = await request.fetch(`/api/review/${projectId}/comments`, {
        method: 'OPTIONS',
        headers: { Origin: siteOrigin(), 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type,x-uier-visitor' }
    });
    expect(allowed.status()).toBe(204);
    expect(allowed.headers()['access-control-allow-origin']).toBe(siteOrigin());
    expect(allowed.headers()['access-control-allow-headers']).toContain('X-Uier-Visitor');
    expect(allowed.headers()['access-control-allow-credentials']).toBeUndefined();

    const refused = await request.fetch(`/api/review/${projectId}/comments`, {
        method: 'OPTIONS',
        headers: { Origin: siteOrigin('elsewhere'), 'Access-Control-Request-Method': 'POST' }
    });
    expect(refused.headers()['access-control-allow-origin']).toBeUndefined();

    const write = await request.post(`/api/review/${projectId}/comments`, {
        headers: { Origin: siteOrigin('elsewhere'), 'X-Uier-Visitor': randomBytes(32).toString('base64url') },
        data: { path: '/', position: { type: 'point', selector: 'body>main>h1', xNormal: 0.5, yNormal: 0.5 }, text: 'Hi', authorName: 'Eve' }
    });
    expect(write.status()).toBe(403);
});

test('an ended review session signs in through its notice and returns to the same page', async ({ page, browser, baseURL }, testInfo) => {
    const email = uniqueEmail('ended-review');
    await signIn(page, email);
    const projectId = await createProject(page, { urls: [siteOrigin()], name: 'Ended session' });
    const info = await (await page.request.get(`/api/review/${projectId}`, { headers: { Origin: siteOrigin() } })).json();
    const guest = await anonymousVisitor(browser, testInfo);
    await guest.page.addInitScript(({ projectId, api }) => {
        localStorage.setItem(`uier:review-token:${projectId}`, 'expired-token');
        localStorage.setItem(`uier:auto-sign-in-disabled:${api}:${projectId}`, '1');
    }, { projectId, api: baseURL! });
    let attempts = 0;
    const endpoint = `**/api/review/${projectId}`;
    await guest.page.route(endpoint, async route => {
        attempts++;
        // Both attempts fetch an anonymous viewer with a stale token: loadReviewInfo throws
        // sign_in_required carrying the signInUrl fetched from this response.
        await guest.page.evaluate(projectId => localStorage.setItem(`uier:review-token:${projectId}`, 'expired-token'), projectId);
        await route.fulfill({ json: info, headers: { 'Access-Control-Allow-Origin': siteOrigin() } });
    });
    info.project.pageState = { queryParameters: ['plan'], hashRouting: false };
    const target = `${siteOrigin()}/${projectId}/pricing?toolbar-code=${projectId}&plan=yearly&session_token=private#plans`;
    const safeTarget = `${siteOrigin()}/${projectId}/pricing?plan=yearly`;
    await guest.page.goto(target);
    await expect(toolbar(guest.page)).toContainText('This review session ended.');
    expect(attempts).toBe(2);
    await expect(toolbar(guest.page)).not.toContainText('Open the review link again');
    await checkNotice(guest.page);
    await guest.page.unroute(endpoint);
    await guest.page.keyboard.press('Tab');
    await expect(guest.page.getByRole('button', { name: 'Sign in', exact: true })).toBeFocused();
    await guest.page.keyboard.press('Enter');
    await expect(guest.page).toHaveURL(/\/app\/sign-in\?next=%2Fapp%2Freview%2F/);
    const reviewLink = new URL(new URL(guest.page.url()).searchParams.get('next')!, baseURL);
    expect(reviewLink.pathname).toBe(`/app/review/${info.project.id}`);
    expect(reviewLink.searchParams.get('url')).toBe(safeTarget);
    await signIn(guest.page, email, { from: guest.page.url() });
    const resumed = new URL(safeTarget);
    resumed.searchParams.set('toolbar-code', info.project.id);
    await expect(guest.page).toHaveURL(resumed.href);
    await expect(guest.page.getByRole('button', { name: 'Add comment', exact: true })).toBeVisible();
    await guest.context.close();
});

test('an offline project load asks for a connection and recovers on reconnect', async ({ page, context, baseURL }) => {
    const projectId = await ownerWithProject(page);
    await setProjectAccess(page, projectId, 'Anyone with the link');
    await page.addInitScript(({ projectId, api }) => localStorage.setItem(`uier:auto-sign-in-disabled:${api}:${projectId}`, '1'), { projectId, api: baseURL! });
    const endpoint = `**/api/review/${projectId}`;
    await page.route(endpoint, async route => {
        await context.setOffline(true);
        await route.abort();
    });
    try {
        await page.goto(`${siteOrigin()}/${projectId}/pricing?review=true`);
        await expect(toolbar(page)).toContainText('Check your connection to open this review.');
        await expect(page.getByRole('button', { name: 'Copy note for the owner' })).toHaveCount(0);
        await expect(page.getByRole('button', { name: 'Exit review' })).toBeVisible();
        await checkNotice(page);
        await page.unroute(endpoint);
        await context.setOffline(false);
        await expect(page.getByRole('button', { name: 'Add comment', exact: true })).toBeVisible();
        await expect(page.getByText('Check your connection to open this review.')).toHaveCount(0);
    } finally {
        await context.setOffline(false);
    }
});

test('rewrite suggestions on the project\'s site go through the review API', async ({ page, request, browser }, testInfo) => {
    const projectId = await ownerWithProject(page);
    await setProjectAccess(page, projectId, 'Anyone with the link');

    // The guest's toolbar asks the project's review API (the e2e server's model is a stub)
    const guest = await anonymousVisitor(browser, testInfo);
    await guest.page.goto(`${siteOrigin()}/${projectId}/?toolbar-code=${projectId}`);
    await expect(guest.page.getByRole('button', { name: 'Add comment' })).toBeVisible();
    await selectText(guest.page, 'Every plan includes the toolbar.');
    await selectionToolbar(guest.page).getByRole('button', { name: 'Rewrite' }).click();
    const draft = guest.page.getByRole('dialog', { name: 'New rewrite suggestion' });
    // The name typed first stays when a suggestion replaces the text
    await draft.getByRole('textbox', { name: 'Your name' }).fill('Dana');
    const suggestRequest = guest.page.waitForRequest(r => r.method() === 'POST' && new URL(r.url()).pathname === `/api/review/${projectId}/rewrite`);
    await draft.getByRole('button', { name: 'Suggest', exact: true }).click();
    await suggestRequest;
    await draft.getByRole('group', { name: 'Suggestions' }).getByRole('button', { name: 'Second suggestion.' }).click();
    await expect(draft.getByRole('textbox', { name: 'Suggested text' })).toHaveText('Second suggestion.', { useInnerText: true });
    await expect(draft.getByRole('textbox', { name: 'Your name' })).toHaveValue('Dana');
    await draft.getByRole('button', { name: 'Post suggestion' }).click();
    await expect(openThread(guest.page).getByText('Suggested rewrite', { exact: true })).toBeVisible();
    await guest.context.close();

    // The app shows it as a suggested rewrite of the quoted text
    await page.goto(`/app/projects/${projectId}`);
    const card = await openComment(page, /^Comment/);
    await expect(card).toHaveAccessibleName('Comment by Dana');
    await expect(card).toContainText('Suggested rewrite');
    await expect(card).toContainText('Every plan includes the toolbar.');
    await expect(card).toContainText('Second suggestion.');

    // The same checks as the project's comments: its sites, a reviewer, comments on
    const headers = await verifiedReviewHeaders(request, projectId, siteOrigin());
    const suggest = async (data: unknown, requestHeaders: Record<string, string> = headers) =>
        await request.post(`/api/review/${projectId}/rewrite`, { headers: requestHeaders, data });
    const answered = await suggest({ text: 'Every plan includes the toolbar.', instruction: 'Shorter' });
    expect(answered.status()).toBe(200);
    expect(await answered.json()).toEqual({ suggestions: ['First suggestion (Shorter).', 'Second suggestion (Shorter).', 'Third suggestion (Shorter).'] });
    expect(answered.headers()['access-control-allow-origin']).toBe(siteOrigin());
    const failed = await suggest({ text: 'Every plan includes the toolbar.', instruction: '[stub:fail]' });
    expect(failed.status()).toBe(503);
    expect((await failed.json()).error).toBe('unavailable');
    expect((await suggest({})).status()).toBe(400);
    expect((await suggest({ text: 'Hi' }, { Origin: siteOrigin() })).status()).toBe(403);
    expect((await suggest({ text: 'Hi' }, { ...headers, Origin: siteOrigin('elsewhere') })).status()).toBe(403);
    const preflight = await request.fetch(`/api/review/${projectId}/rewrite`, {
        method: 'OPTIONS',
        headers: { Origin: siteOrigin(), 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type,x-uier-visitor' }
    });
    expect(preflight.headers()['access-control-allow-methods']).toBe('POST');

    await setProjectAccess(page, projectId, 'Comments off');
    const off = await suggest({ text: 'Hi' });
    expect(off.status()).toBe(403);
    expect((await off.json()).error).toBe('comments_disabled');
});

test('the toolbar\'s inbox lists the project\'s other pages; comments have public ids', async ({ page, request, browser }, testInfo) => {
    const projectId = await ownerWithProject(page);
    await setProjectAccess(page, projectId, 'Anyone with the link');
    const headers = await verifiedReviewHeaders(request, projectId, siteOrigin());
    const post = async (path: string, text: string) => {
        const response = await request.post(`/api/review/${projectId}/comments`, {
            headers,
            data: { path, position: { type: 'point', selector: 'body>main>h1', xNormal: 0.5, yNormal: 0.5 }, text, authorName: 'Dana' }
        });
        expect(response.status()).toBe(201);
        return await response.json() as { id: string; number: number };
    };
    const pricing = await post(`/${projectId}/pricing`, 'Show yearly prices.');
    const checkout = await post(`/${projectId}/checkout`, 'The pay button is hidden.');
    expect([pricing.number, checkout.number]).toEqual([1, 2]);
    // The numbers' sequence document is in the project's partition too, out of reach
    const sequence = await request.patch(`/api/review/${projectId}/comments/${encodeURIComponent('$sequence_comments')}`, { headers, data: { resolved: true } });
    expect(sequence.status()).toBe(404);

    // Every page of the project, newest first
    const site = await request.get(`/api/review/${projectId}/comments?scope=site`, { headers });
    expect(site.status()).toBe(200);
    expect((await site.json() as { number: number; path: string }[]).map(c => [c.number, c.path])).toEqual([
        [2, `/${projectId}/checkout`],
        [1, `/${projectId}/pricing`]
    ]);

    // The toolbar on the pricing page: this page, and the checkout page in the page picker
    const guest = await anonymousVisitor(browser, testInfo);
    await guest.page.goto(`${siteOrigin()}/${projectId}/pricing?toolbar-code=${projectId}`);
    await guest.page.getByRole('button', { name: /^Inbox(?:,|$)/ }).click();
    const sidebar = guest.page.getByRole('complementary', { name: 'Comments' });
    await expect(sidebar.getByRole('region', { name: 'This page' }).getByRole('article', { name: 'Comment #1' })).toContainText('Show yearly prices.');
    await chooseInboxPages(guest.page, new RegExp(`^/${projectId}/checkout`));
    const other = sidebar.getByRole('region', { name: `/${projectId}/checkout` }).getByRole('article', { name: 'Comment #2' });
    await expect(other).toContainText('The pay button is hidden.');
    await expect(other.getByRole('link', { name: `Open on /${projectId}/checkout` }))
        .toHaveAttribute('href', `${siteOrigin()}/${projectId}/checkout?toolbar-code=${await projectPublicId(page, projectId)}&uier-comment=${checkout.id}`);
    await guest.context.close();

    // The app shows the same ids
    await page.goto(`/app/projects/${projectId}`);
    await expect(commentRowLink(page, 'The pay button is hidden.')).toHaveAccessibleName(/^Comment #2 /);
    await expect(await openComment(page, 'The pay button is hidden.')).toContainText('Comment #2');
});

test('the app lists, filters and manages a project\'s comments', async ({ page, request }) => {
    // This workflow includes several navigations, mutations and accessibility scans.
    test.setTimeout(60_000);
    const projectId = await ownerWithProject(page);
    await setProjectAccess(page, projectId, 'Anyone with the link');

    // Two guests comment on two pages (through the review API, like their toolbar does)
    const guest = (name: string) => ({ token: randomBytes(32).toString('base64url'), name });
    const ana = guest('Ana');
    const ben = guest('Ben');
    const post = async (author: { token: string; name: string }, path: string, text: string, device: 'desktop' | 'mobile') => {
        const response = await request.post(`/api/review/${projectId}/comments`, {
            headers: await verifiedReviewHeaders(request, projectId, siteOrigin(), author.token),
            data: { path, position: { type: 'point', selector: 'body>main>h1', xNormal: 0.5, yNormal: 0.5 }, text, authorName: author.name, device: { size: device } }
        });
        expect(response.status()).toBe(201);
        return (await response.json()) as { id: string };
    };
    // Pages of the reviewed site are /<project code>/<page>
    const pricing = `/${projectId}/pricing`;
    const about = `/${projectId}/about`;
    await post(ana, pricing, 'Pricing needs a table.', 'desktop');
    const benComment = await post(ben, about, 'Team photo is blurry.', 'mobile');

    // A guest's own view: a private comment of someone else is not listed
    const list = async (author: { token: string }, path: string) => {
        const response = await request.get(`/api/review/${projectId}/comments?path=${encodeURIComponent(path)}`, {
            headers: { Origin: siteOrigin(), 'X-Uier-Visitor': author.token }
        });
        expect(response.status()).toBe(200);
        return (await response.json()) as { id: string; private: boolean; permissions: { resolve: boolean; delete: boolean } }[];
    };
    expect(await list(ana, about)).toHaveLength(1);
    // Guests resolve and delete only their own comments
    expect((await list(ana, about))[0]!.permissions).toEqual({ resolve: false, delete: false, edit: false, assign: false, priority: false });
    expect((await list(ben, about))[0]!.permissions).toEqual({ resolve: true, delete: true, edit: true, assign: false, priority: false });

    await page.goto(`/app/projects/${projectId}`);
    await expect(page).toHaveTitle('Reviewed site · uier');
    // A row says who and where (what it was left on is only in the thread); it opens the thread
    const benRow = commentRows(page).filter({ hasText: 'Team photo is blurry.' });
    await expect(benRow.getByRole('img', { name: 'By Ben', exact: true })).toBeVisible();
    await expect(benRow).toContainText(`Page ${about}`);
    await expect(benRow).not.toContainText('Heading');
    const benCard = await openComment(page, 'Team photo is blurry.');
    await expect(benCard).toHaveAccessibleName('Comment by Ben');
    await expect(benCard).toContainText('Mobile');
    await expect(benCard.getByRole('definition').filter({ hasText: 'body>main>h1' })).toContainText('Heading');
    await expect(benCard).toContainText('body>main>h1');
    await expectNoAxeViolations(page);

    // Filter by page (relative URLs), in Filter
    await backToComments(page);
    await (await openCommentFilters(page)).getByRole('button', { name: /, environment and page$/ }).click();
    await page.getByRole('group', { name: 'Pages' }).getByRole('button', { name: new RegExp(`^${about}\\s*,`) }).click();
    await expect(page).toHaveURL(new RegExp(`page=${encodeURIComponent(about)}`));
    await page.keyboard.press('Escape');
    await expect(commentRows(page)).toHaveCount(1);
    await openComment(page, 'Team photo is blurry.');

    // Make private (admins): Ana no longer sees Ben's comment, Ben does
    await benCard.getByRole('button', { name: /More actions/ }).click();
    await page.getByRole('menuitem', { name: 'Make private' }).click();
    await expect(benCard).toContainText('Private');
    expect(await list(ana, about)).toHaveLength(0);
    expect(await list(ben, about)).toHaveLength(1);

    // Assign to me, then the "Assigned to me" filter. More actions closes while this menu opens: it does not take
    // the focus back from it, which left the new menu without the keyboard or closed it
    await benCard.getByRole('button', { name: /Change assignee$/ }).click();
    const assign = page.getByRole('menu').filter({ has: page.getByRole('menuitemcheckbox', { name: /^owner-/ }) });
    await expect(page.getByRole('menuitem', { name: 'Make public' })).toHaveCount(0);
    await expect.poll(() => assign.evaluate(menu => menu.contains(document.activeElement))).toBe(true);
    await page.getByRole('menuitemcheckbox', { name: /^owner-/ }).click();
    await page.getByRole('menuitem', { name: 'Done', exact: true }).click();
    await expect(benCard.getByRole('button', { name: 'Assigned to you. Change assignee', exact: true })).toBeVisible();
    await page.goto(`/app/projects/${projectId}`);
    const filters = await openCommentFilters(page);
    await filters.getByRole('combobox', { name: 'People' }).click();
    await page.getByRole('option', { name: 'Assigned to me' }).click();
    await expect(commentRows(page)).toHaveCount(1);
    await expect(commentRowLink(page, 'Team photo is blurry.')).toBeVisible();
    await filters.getByRole('combobox', { name: 'People' }).click();
    await page.getByRole('option', { name: 'Opened by me' }).click();
    await expect(page.getByText('No comments match these filters.')).toBeVisible();
    // Unassigned: only threads with no assignee (MCP's assignee "unassigned"), in the URL, counted by status
    await filters.getByRole('combobox', { name: 'People' }).click();
    await page.getByRole('option', { name: 'Unassigned' }).click();
    await expect(page).toHaveURL(/people=unassigned/);
    await expect(commentRows(page)).toHaveCount(1);
    await expect(commentRowLink(page, 'Pricing needs a table.')).toBeVisible();
    await expect(page.getByRole('group', { name: 'Status' }).getByRole('button', { name: 'Active 1' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'People: Unassigned, clear filter' })).toBeVisible();
    // It survives a reload and combines with search and page
    await page.goto(`/app/projects/${projectId}?people=unassigned&q=photo`);
    await expect(page.getByText('No comments match these filters.')).toBeVisible();
    await page.goto(`/app/projects/${projectId}?people=unassigned&page=${encodeURIComponent(pricing)}`);
    await expect(commentRows(page)).toHaveCount(1);
    await expect(commentRowLink(page, 'Pricing needs a table.')).toBeVisible();

    // Board view: Open, Ready to verify and Done columns; a card opens its thread in a sheet
    await page.goto(`/app/projects/${projectId}?view=board`);
    const open = page.getByRole('region', { name: 'Open comments' });
    const done = page.getByRole('region', { name: 'Done comments' });
    await expect(open.getByRole('listitem')).toHaveCount(2);
    // The status badge is the menu that marks a comment done or reopens it
    const setStatus = async (text: string, status: 'Open' | 'Done') => {
        const thread = await openComment(page, text);
        await thread.getByRole('button', { name: /Change status$/ }).click();
        await page.getByRole('menuitem', { name: status, exact: true }).click();
    };
    await setStatus('Pricing needs a table.', 'Done');
    await expect(page.getByRole('article').getByRole('button', { name: 'Status: Done. Change status', exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(done.getByRole('listitem').filter({ hasText: 'Pricing needs a table.' })).toBeVisible();
    await expect(open.getByRole('listitem')).toHaveCount(1);
    await expect(page).toHaveTitle('Reviewed site · uier');
    await expectNoAxeViolations(page);

    // The list shows active comments; Done and All show closed ones. Done and Reopen take a comment out
    await page.goto(`/app/projects/${projectId}`);
    const status = page.getByRole('group', { name: 'Status' });
    await expect(status.getByRole('button', { name: 'Active 1' })).toHaveAttribute('aria-pressed', 'true');
    await expect(commentRows(page)).toHaveCount(1);
    await expect(commentRowLink(page, 'Pricing needs a table.')).toHaveCount(0);
    await status.getByRole('button', { name: 'Done 1' }).click();
    await expect(page).toHaveURL(/status=done/);
    await setStatus('Pricing needs a table.', 'Open');
    await backToComments(page);
    await expect(commentRowLink(page, 'Pricing needs a table.')).toHaveCount(0);
    await expect(page.getByText('Nothing done yet')).toBeVisible();
    // Open is folded under Active, in the menu beside it
    await status.getByRole('button', { name: 'Active statuses', exact: true }).click();
    await page.getByRole('menuitemradio', { name: 'Open 2', exact: true }).click();
    await expect(status.getByRole('button', { name: 'Active: Open 2', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await setStatus('Pricing needs a table.', 'Done');
    await backToComments(page);
    await expect(commentRowLink(page, 'Pricing needs a table.')).toHaveCount(0);
    await expect(status.getByRole('button', { name: 'Done 1' })).toBeVisible();
    await status.getByRole('button', { name: 'All 2' }).click();
    await expect(commentRows(page)).toHaveCount(2);
    // Scan final colours after the restored row's entrance fade.
    await expect(page.locator('[data-motion]')).toHaveCount(0);
    await expectNoAxeViolations(page);
    await page.goto(`/app/projects/${projectId}?view=board`);

    // Edit (admin), in place in the shared message composer, and link to comment
    const anaCard = await openComment(page, 'Pricing needs a table.');
    const threadActions = anaCard.getByRole('button', { name: /^More actions for the comment/ });
    await threadActions.click();
    await page.getByRole('menuitem', { name: 'Edit' }).click();
    const editor = anaCard.getByRole('textbox', { name: 'Edit comment', exact: true });
    await expect(editor).toBeFocused();
    await expect(editor).toHaveText('Pricing needs a table.', { useInnerText: true });
    await expect(editor).toHaveAccessibleDescription('Enter to save. Shift+Enter for a new line. Escape to cancel.');
    await editor.press('Escape');
    await expect(editor).toHaveCount(0);
    await expect(threadActions).toBeFocused();
    await threadActions.click();
    await page.getByRole('menuitem', { name: 'Edit' }).click();
    await editor.fill('Pricing needs a comparison table.');
    await anaCard.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(anaCard).toContainText('Pricing needs a comparison table. (edited)');
    await expect(threadActions).toBeFocused();
    await expect(anaCard.getByRole('link', { name: new RegExp(`${pricing}$`) })).toHaveAttribute('href', new RegExp(`^/app/review/${projectId}\\?url=.*&comment=comment_`));

    // Delete (admin)
    await anaCard.getByRole('button', { name: /More actions/ }).click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
    await expect(commentRowLink(page, 'Pricing needs')).toHaveCount(0);
    await expect(anaCard).toHaveCount(0);

    // Usage in the settings
    await page.goto(`/app/projects/${projectId}/settings`);
    const usage = page.getByRole('region', { name: 'Usage' });
    await expect(usage).toContainText(/Comments\s*1/);
    await expect(usage).toContainText(/Pages with comments\s*1/);

    // The link to Ben's comment opens the page with its thread
    await page.goto(`/app/review/${projectId}?url=${encodeURIComponent(`${siteOrigin()}/${projectId}/about`)}&comment=${benComment.id}`);
    await expect(openThread(page)).toContainText('Team photo is blurry.');
});

test('feedback and bug reports from the toolbar reach the project', async ({ page, request }) => {
    const projectId = await ownerWithProject(page);
    await setProjectAccess(page, projectId, 'Anyone with the link');
    const headers = await verifiedReviewHeaders(request, projectId, siteOrigin());

    // About the whole page: a `page` position and a kind
    const report = await request.post(`/api/review/${projectId}/comments`, {
        headers,
        data: { path: `/${projectId}/checkout`, position: { type: 'page' }, kind: 'bug', text: 'Pay button does nothing.', authorName: 'Dana' }
    });
    expect(report.status()).toBe(201);
    expect(await report.json()).toMatchObject({ kind: 'bug', position: { type: 'page' } });

    // A comment must still be pinned
    const unpinned = await request.post(`/api/review/${projectId}/comments`, {
        headers,
        data: { path: '/', position: { type: 'page' }, text: 'Hi', authorName: 'Dana' }
    });
    expect(unpinned.status()).toBe(400);

    await page.goto(`/app/projects/${projectId}`);
    const card = await openComment(page, /^Comment/);
    await expect(card).toHaveAccessibleName('Comment by Dana');
    await expect(card).toContainText('Bug report');
    await expect(card).toContainText('Pay button does nothing.');
});

for (const colorScheme of ['light', 'dark'] as const) {
    test(`plain-text review brief follows project access (${colorScheme})`, async ({ page, browser, request }, testInfo) => {
        const first = await ownerWithProject(page);
        const brief = '<b>Review pricing</b>\n[Checkout](https://example.com)\nhttps://example.com';
        await page.goto(`/app/projects/${first}/settings/review`);
        const settings = page.getByRole('region', { name: 'Review', exact: true });
        await hydrated(settings.locator('form'));
        await settings.getByLabel('Review brief').fill(brief);
        await settings.getByRole('button', { name: 'Save' }).click();
        await expect(settings.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
        const signedOutInfo = await request.get(`/api/review/${first}`, { headers: { Origin: siteOrigin() } });
        expect((await signedOutInfo.json()).project).not.toHaveProperty('brief');

        await setProjectAccess(page, first, 'Anyone with the link');
        const second = await createProject(page, { urls: [siteOrigin()], name: 'Another review' });
        await setProjectAccess(page, second, 'Anyone with the link');
        const guest = await anonymousVisitor(browser, testInfo);
        try {
            await guest.page.emulateMedia({ colorScheme });
            await guest.page.goto(`${siteOrigin()}/${first}/pricing?toolbar-code=${first}`);
            await expect(toolbar(guest.page)).toBeVisible();
            // Reviews have no first-run guide: the brief is in the inbox
            await expect(showcaseHint(guest.page)).toHaveCount(0);
            await expect(guest.page.getByRole('button', { name: 'About uier' })).toHaveCount(0);
            await guest.page.getByRole('button', { name: /^Inbox/ }).click();
            const inbox = guest.page.getByRole('complementary', { name: 'Comments' });
            await inbox.getByRole('button', { name: 'Review brief' }).click();
            const shown = inbox.getByRole('region', { name: 'Review brief' });
            await expect(shown).toHaveText(brief);
            await expect(shown.locator('b, a')).toHaveCount(0);
            expect(await shown.evaluate(element => getComputedStyle(element).whiteSpace)).toBe('pre-wrap');
            await animationsFinished(inbox);
            await expectNoAxeViolations(guest.page);
            await guest.page.screenshot({ path: testInfo.outputPath(`review-brief-${colorScheme}.png`) });
            await inbox.getByRole('button', { name: 'Review brief' }).click();
            await expect(shown).toHaveCount(0);

            // A project without a brief has no Review brief button
            await guest.page.goto(`${siteOrigin()}/${second}/pricing?toolbar-code=${second}`);
            await expect(toolbar(guest.page)).toBeVisible();
            await guest.page.getByRole('button', { name: /^Inbox/ }).click();
            await expect(inbox.getByRole('button', { name: 'Review brief' })).toHaveCount(0);

            await setProjectAccess(page, first, 'Comments off');
            const offInfo = await request.get(`/api/review/${first}`, { headers: { Origin: siteOrigin() } });
            expect((await offInfo.json()).project).not.toHaveProperty('brief');
            await guest.page.goto(`${siteOrigin()}/${first}/pricing?toolbar-code=${first}`);
            await expect(toolbar(guest.page)).toContainText('Comments are turned off');
            await expect(guest.page.getByRole('button', { name: 'About uier' })).toHaveCount(0);
        } finally { await guest.context.close(); }
    });
}
