import { expect, test } from '@playwright/test';
import { createHash } from 'node:crypto';
import { brand } from '@uier/brand';
import { expectNoAxeViolations } from './accessibility';
import { animationsFinished, showcaseHint, toolbar } from './support/toolbar';

test('landing page renders', { tag: ['@smoke', '@mobile-smoke'] }, async ({ page }) => {
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(`Free website feedback and annotation tool · ${brand.name}`);
    await expect(page.getByRole('heading', { level: 1, name: brand.tagline })).toBeVisible();
    // Get started opens the app like the navigation's Sign in: sign in, or the app when signed in
    const getStarted = page.getByRole('link', { name: 'Get started' });
    await expect(getStarted.first()).toBeVisible();
    for (const link of await getStarted.all())
        await expect(link).toHaveAttribute('href', '/app');
    // The secondary action moves down the page; the how-it-works scene is already beside the headline (uier #270)
    await expect(page.getByRole('main').getByRole('link', { name: 'See features' })).toHaveAttribute('href', '/#features');
    // Sign in leads into the app: signed-out visitors land on sign in, signed-in people in the app
    await expect(page.getByRole('banner').getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/app');
    await expect(page.getByText(new RegExp(`© \\d{4} ${brand.name}`))).toBeVisible();
});

test('the homepage explains capture limits, private feedback and requested rewrite inputs', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Collect client feedback.*pin comments.*report bugs.*open source/);
    const main = page.getByRole('main');
    await expect(main).toContainText('capture and browser details can be unavailable');
    await expect(main).toContainText('hosted checks for Azure DevOps delivery and optional reply import are still pending');
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', `${brand.name} · ${brand.tagline}`);
    const questions = page.getByRole('region', { name: 'Questions' });
    for (const title of ['Who can see my comments?', 'What is saved with a comment?', 'How long are comments kept?'])
        await questions.locator('summary').filter({ hasText: title }).click();
    await expect(questions).toContainText('Signed-in feedback on uier is private');
    await expect(questions).toContainText('A screenshot can include visible sensitive content');
    await expect(questions).toContainText('Later redaction cannot recall copies');
    await expect(questions).toContainText('your instruction and configured style guidance to Anthropic');
    await expect(questions).toContainText('including signed-in feedback');
    await expect(questions).toContainText('Done and Archive keep the feedback');
    await expect(main.locator('#hero-comment-anchor')).toHaveCount(1);
    await expect(main.locator('#first-step-comment-anchor')).toHaveCount(1);
});

test('landing page sends security headers', async ({ request }) => {
    const response = await request.get('/');
    const csp = response.headers()['content-security-policy'];
    expect(csp).toContain('default-src \'self\'');
    expect(csp).toContain('frame-ancestors \'none\'');
    expect(response.headers()['strict-transport-security']).toBe('max-age=31536000; includeSubDomains');
    expect(response.headers()['permissions-policy']).toBe('camera=(), microphone=(), geolocation=(), display-capture=(self), payment=(), usb=()');
    expect(csp).toContain("media-src 'self' blob:");
    expect(response.headers()['cross-origin-opener-policy']).toBe('same-origin');
    expect(response.headers()['x-xss-protection']).toBe('0');
    expect(csp).not.toMatch(/vercel\.live|vercel\.com|pusher|vitals\.vercel-insights|vercel-scripts/);
});

test('app shells authorize fixed scripts by hash and streamed scripts by fresh nonce, rejecting injected scripts', { tag: '@smoke' }, async ({ page, request }) => {
    const violations: string[] = [];
    page.on('console', message => { if (/Content Security Policy|violates.*directive/i.test(message.text())) violations.push(message.text()); });
    const response = await page.goto('/app/sign-in');
    const csp = response!.headers()['content-security-policy']!;
    const nonce = csp.match(/'nonce-([^']+)'/)?.[1];
    expect(nonce).toBeTruthy();
    const scriptPolicy = csp.split(';').find(directive => directive.trim().startsWith('script-src '));
    expect(scriptPolicy).toContain("'self'");
    expect(scriptPolicy).toContain("'sha256-");
    expect(scriptPolicy).not.toContain("'unsafe-inline'");
    expect(response!.headers()['cache-control']).toContain('no-store');
    expect(response!.headers()['cross-origin-opener-policy']).toBe('same-origin-allow-popups');
    await expect(page.getByRole('link', { name: 'Sign in with email' })).toBeVisible();
    const scripts = await page.locator('script').evaluateAll(nodes => nodes.filter(script => script.getAttribute('type') !== 'application/json')
        .map(script => ({ nonce: script.nonce, text: script.textContent })));
    expect(scripts.length).toBeGreaterThan(1);
    for (const script of scripts.filter(script => script.text)) {
        if (script.nonce === nonce) continue;
        expect(scriptPolicy).toContain(`'sha256-${createHash('sha256').update(script.text!).digest('base64')}'`);
    }
    expect(scripts.some(script => script.text?.includes('localStorage'))).toBe(true);
    const second = await request.get('/app/sign-in', { headers: { 'x-nonce': 'attacker', 'Content-Security-Policy': "script-src 'nonce-attacker'" } });
    expect(second.headers()['content-security-policy']).not.toContain(`'nonce-${nonce}'`);
    expect(second.headers()['content-security-policy']).not.toContain('attacker');
    expect(violations).toEqual([]);
    await page.route('**/app/sign-in', async route => {
        // Only the document: the page's own requests (the passkey autofill's challenge) pass through.
        if (!route.request().isNavigationRequest())
            return await route.fallback();
        const response = await route.fetch();
        await route.fulfill({ response, body: (await response.text()).replace('</body>',
            '<script>window.__uierInjected = true</script></body>') });
    });
    await page.goto('/app/sign-in');
    expect(await page.evaluate(() => '__uierInjected' in window)).toBe(false);
});

test('public and app links load a new document with the destination security policy', { tag: '@smoke' }, async ({ page }) => {
    await page.goto('/');
    const appDocument = page.waitForResponse(response => response.request().isNavigationRequest()
        && new URL(response.url()).pathname === '/app/sign-in');
    await page.getByRole('banner').getByRole('link', { name: 'Sign in', exact: true }).click();
    const app = await appDocument;
    expect(app.headers()['content-security-policy']).toContain("'sha256-");
    expect(app.headers()['content-security-policy']).not.toContain("script-src 'self' 'unsafe-inline'");
    expect(app.headers()['cross-origin-opener-policy']).toBe('same-origin-allow-popups');
    await page.waitForLoadState();
    const publicDocument = page.waitForResponse(response => response.request().isNavigationRequest()
        && new URL(response.url()).pathname === '/');
    await page.getByRole('link', { name: 'uier home' }).click();
    const publicPage = await publicDocument;
    expect(publicPage.headers()['cross-origin-opener-policy']).toBe('same-origin');
    expect(publicPage.headers()['content-security-policy']).not.toContain("'strict-dynamic'");
});

test('the app shell applies the saved theme before hydration', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
    await page.route('**/_next/static/**/*.js', route => route.abort());
    await page.goto('/app/sign-in');
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    expect(await page.locator('html').evaluate(element => element.style.colorScheme)).toBe('dark');
});

test('verification bridges do not read theme storage', async ({ page }) => {
    await page.addInitScript(() => {
        Reflect.set(window, '__uierThemeReads', 0);
        const original = Storage.prototype.getItem;
        Storage.prototype.getItem = function (key) {
            if (key === 'theme') Reflect.set(window, '__uierThemeReads', Number(Reflect.get(window, '__uierThemeReads')) + 1);
            return original.call(this, key);
        };
    });
    for (const path of ['/review-verification', '/extension-verification']) {
        await page.goto(path);
        expect(await page.evaluate(() => Reflect.get(window, '__uierThemeReads'))).toBe(0);
    }
});

test('landing page is accessible (with the showcase toolbar)', { tag: '@smoke' }, async ({ page }) => {
    await page.goto('/');
    await expect(toolbar(page)).toBeVisible();
    await expect(showcaseHint(page)).toBeVisible();
    // The decorative caption fades with the walkthrough. Scan its settled colors.
    const pause = page.getByRole('button', { name: 'Pause', exact: true });
    // The first-run hint can overlap the cover on phones; the control remains keyboard accessible.
    await pause.focus();
    await pause.press('Enter');
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
    await animationsFinished(page.getByRole('region', { name: 'How it works', exact: true }));
    await animationsFinished(showcaseHint(page));
    await expectNoAxeViolations(page);
});

test('toolbar bundle is served at /toolbar.js', async ({ request }) => {
    const response = await request.get('/toolbar.js');
    expect(response.status()).toBe(200);

    const headers = response.headers();
    expect(headers['content-type']).toMatch(/^application\/javascript\b/);
    expect(headers['cache-control']).toBe('public, max-age=300, s-maxage=3600');
    expect(headers['access-control-allow-origin']).toBe('*');

    // The production bootstrap; the review script carries the inlined CSS.
    const body = await response.text();
    expect(body).toContain('uier-toolbar');
    expect(body).not.toContain('__uier_toolbar_css__');
    expect(body).not.toContain('http://localhost:4004');
});

test('landing page sections are reachable from the navigation', async ({ page }) => {
    await page.goto('/');
    for (const [id, heading] of [
        ['how-it-works', 'How it works'],
        ['features', 'What it does'],
        ['get-started', 'Get started'],
        ['pricing', 'Free, and it stays free'],
        ['faq', 'Questions']
    ] as const) {
        await expect(page.locator(`#${id}`), id).toHaveRole('heading');
        await expect(page.locator(`#${id}`), id).toHaveText(heading);
    }

    const sectionLinks = await page.getByRole('banner').locator('a[href^="/#"]')
        .evaluateAll(links => links.map(link => link.getAttribute('href')));
    expect(sectionLinks).toEqual(['/#features', '/#faq']);
});

test('section links land below the fixed site header', async ({ page, isMobile }) => {
    const headingBelowHeader = async (id: string) => {
        const header = await page.getByRole('banner').boundingBox();
        const heading = await page.locator(`#${id}`).boundingBox();
        expect(header, 'site header').not.toBeNull();
        expect(heading, id).not.toBeNull();
        expect(heading!.y, id).toBeGreaterThanOrEqual(header!.y + header!.height);
    };

    // Opening /#pricing directly
    await page.goto('/#pricing');
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await headingBelowHeader('pricing');

    // Following the header's links on the page (client-side navigation); on phones they are in the menu
    if (isMobile)
        return;
    for (const [name, id] of [['FAQ', 'faq'], ['Features', 'features']] as const) {
        const before = await page.evaluate(() => window.scrollY);
        await page.getByRole('banner').getByRole('link', { name, exact: true }).click();
        await expect(page).toHaveURL(new RegExp(`#${id}$`));
        await expect.poll(() => page.evaluate(() => window.scrollY)).not.toBe(before);
        await headingBelowHeader(id);
    }
});

test('pricing states the free offering and nothing else', async ({ page }) => {
    await page.goto('/');
    const pricing = page.getByRole('region', { name: 'Free, and it stays free' });
    await expect(pricing.getByText(brand.pricing)).toBeVisible();
    await expect(pricing.getByRole('heading', { level: 2, name: 'Free, and it stays free' })).toBeVisible();
    await expect(pricing.getByRole('heading', { level: 3, name: 'Included today' })).toBeVisible();
    await expect(pricing.getByRole('link', { name: 'Get started' })).toHaveAttribute('href', '/app');
    // No invented prices, tiers or trials
    await expect(pricing).not.toContainText(/[$€£]\s?\d|\/\s?mo\b|per month|per year|trial|pro plan|enterprise/i);
});

test('FAQ answers open and close with the keyboard', async ({ page }) => {
    await page.goto('/');
    const faq = page.getByRole('region', { name: 'Questions' });
    const questions = faq.locator('summary');
    await expect(questions).not.toHaveCount(0);

    const ownSite = faq.locator('details').filter({ hasText: 'Can I use uier on my own website?' });
    await ownSite.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(ownSite).toHaveAttribute('open', '');
    await expect(ownSite.getByText(/^Yes\./)).toBeVisible();

    // A link in an open answer is the next stop for Tab
    await page.keyboard.press('Tab');
    await expect(ownSite.getByRole('link', { name: 'uier app' })).toBeFocused();
    await expect(ownSite.getByRole('link', { name: 'uier app' })).toHaveAttribute('href', '/app');

    await ownSite.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(ownSite).not.toHaveAttribute('open');

    const cost = faq.locator('details').filter({ hasText: 'What does it cost?' });
    await cost.locator('summary').focus();
    await page.keyboard.press('Space');
    await expect(cost.getByText(brand.pricing)).toBeVisible();

    // Every answer open at once still passes the accessibility checks
    for (const question of await questions.all())
        await question.evaluate(summary => summary.parentElement?.setAttribute('open', ''));
    const fileReview = faq.locator('details').filter({ hasText: 'Can I review files too?' });
    await expect(fileReview).toContainText('Guest review of interactive HTML prototypes is in preview.');
    await expect(fileReview.getByRole('link', { name: 'See how file review compares' })).toHaveAttribute('href', '/compare/website-feedback-tools');
    await expectNoAxeViolations(page);
});
