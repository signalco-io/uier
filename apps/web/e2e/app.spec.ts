import AxeBuilder from '@axe-core/playwright';
import { seedEmailBounce } from './support/emailReports';
import { expect, test } from '@playwright/test';
import { extensionRelease, firefoxExtensionRelease } from '../src/lib/extension/release';
import { expectNoAxeViolations } from './accessibility';
import { projectPublicId, appNavigation, workspaceMenu, openFeedbackWorkspace, closeAppNavigation, createProject, hydrated, openEmailSignIn, openProjectInvite, requestSignInEmail, setProjectAccess, signIn, uniqueEmail, backToComments, commentRowLink, inBackground, openComment, openCommentFilters } from './support/app';
import { pngImage } from './support/images';
import { verifiedReviewHeaders } from './support/reviewVerification';
import { animationsFinished, newVisitor, openProfile, showcaseHint, toolbar } from './support/toolbar';

// The signed-in app (issue #34): sign-in, onboarding, the sidebar, projects, project settings and the account.

test('signed-out visitors are sent to sign in and come back afterwards', { tag: '@smoke' }, async ({ page }) => {
    await page.goto('/app/account');
    await expect(page).toHaveURL(/\/app\/sign-in\?next=%2Fapp%2Faccount$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
    await expect(page).toHaveTitle('Sign in · uier');
    // Every option is the same outline button with the method's name; email comes last and opens its form in place
    const options = page.getByRole('main').locator('[data-slot=button]');
    await expect(options).toHaveText(['Passkey', 'Google', 'Microsoft', 'Email']);
    await expect(options.first()).toHaveAccessibleName('Sign in with a passkey');
    // A browser that never signed in has no "Last used" option
    await expect(page.getByText('Last used')).toHaveCount(0);
    await expect(page.getByLabel('Email', { exact: true })).toHaveCount(0);
    await expectNoAxeViolations(page);

    await signIn(page, uniqueEmail(), { from: page.url() });
    await expect(page).toHaveURL(/\/app\/account$/);
});

test('app pages have unique landmarks and one notification region', async ({ page }) => {
    await signIn(page, uniqueEmail());
    const project = await createProject(page, { urls: ['https://example.com'] });
    for (const path of [`/app/projects/${project}`, '/app/projects', '/app/account']) {
        await page.goto(path);
        await expect(page).toHaveTitle(/\S/);
        // Both Sonner implementations use this name by default, even without a toast.
        await expect(page.getByRole('region', { name: 'Notifications alt+T', exact: true })).toHaveCount(1);
        const scan = await new AxeBuilder({ page }).withRules(['landmark-unique']).analyze();
        expect(scan.violations).toEqual([]);
    }
});

test('a sign-in link works once', { tag: '@smoke' }, async ({ page, browser }) => {
    const email = uniqueEmail();
    await page.goto('/app/sign-in');
    const field = await openEmailSignIn(page);
    await expect(field).toBeFocused();
    await field.fill(email);
    await page.getByRole('button', { name: 'Email me a sign-in code' }).click();
    // The code step has its own header, and the code field is ready to type in
    await expect(page.getByRole('heading', { level: 1, name: 'Check your email' })).toBeVisible();
    await expect(page.getByRole('status')).toContainText(`We sent a code and a sign-in link to ${email}`);
    await expect(page.getByText('Choose how to sign in.')).toHaveCount(0);
    await expect(page.getByLabel('Sign-in code', { exact: true })).toBeFocused();
    const link = await page.getByRole('link', { name: 'Open the sign-in link' }).getAttribute('href');
    expect(link).toMatch(/^\/app\/sign-in\/confirm\?token=/);

    // Opening the link (as an email scanner does) does not use it up
    await page.goto(link!);
    await page.goto(link!);
    await page.getByRole('button', { name: 'Continue' }).click();
    // A new account starts with its first-run step
    await expect(page).toHaveURL(/\/app\/welcome$/);

    // A second browser can't use it again
    const other = await browser.newPage();
    await other.goto(link!);
    await expect(other.getByRole('heading', { name: 'This link has expired' })).toBeVisible();
    await other.close();
});

const codeError = 'This code did not work. Ask for a new email and try again in this browser.';

async function submitCode(page: import('@playwright/test').Page, code: string) {
    await page.getByLabel('Sign-in code', { exact: true }).fill(code);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

test('a code signs in the requesting browser, preserves next, and consumes the link', async ({ page, browser }, testInfo) => {
    await page.goto('/app/sign-in?next=%2Fapp%2Faccount');
    const { code, link } = await requestSignInEmail(page, uniqueEmail());
    await expect(page.getByText('Enter the 8-digit code. It works only in this browser.')).toBeVisible();
    const input = page.getByLabel('Sign-in code', { exact: true });
    await expect(input).toHaveAttribute('autocomplete', 'one-time-code');
    await expect(input).toHaveAttribute('inputmode', 'numeric');
    const binding = (await page.context().cookies()).find(cookie => cookie.name === 'uier_sign_in_request');
    expect(binding).toMatchObject({ httpOnly: true, sameSite: 'Lax', secure: false, path: '/' });
    expect(binding!.expires - Date.now() / 1000).toBeGreaterThan(850);
    expect(binding!.value).not.toContain(code);
    expect(page.url()).not.toContain(code);
    expect(link).not.toContain(code);
    expect(await page.evaluate(() => document.cookie)).not.toContain('uier_sign_in_request');
    await expectNoAxeViolations(page);
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.waitForFunction(() => document.getAnimations().every(animation => animation.playState !== 'running'));
    await expectNoAxeViolations(page);
    await page.emulateMedia({ colorScheme: 'light' });

    // Inserting a whole code is the same input event as pasting, including leading zeroes.
    await input.focus();
    await page.keyboard.insertText(code);
    await expect(input).toHaveValue(code);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(/\/app\/account$/);
    expect((await page.context().cookies()).some(cookie => cookie.name === 'uier_sign_in_request')).toBe(false);
    expect((await page.context().cookies()).some(cookie => cookie.name === 'uier_session')).toBe(true);

    const other = await newVisitor(browser, testInfo);
    await other.page.goto(new URL(link, page.url()).href);
    await expect(other.page.getByRole('heading', { name: 'This link has expired' })).toBeVisible();
    await other.context.close();
});

test('another browser with its own request for the same address cannot use the first code or its budget', async ({ page, browser }, testInfo) => {
    const email = uniqueEmail();
    await page.goto('/app/sign-in');
    const first = await requestSignInEmail(page, email);
    const other = await newVisitor(browser, testInfo);
    await other.page.goto(new URL('/app/sign-in', page.url()).href);
    await requestSignInEmail(other.page, email);
    await submitCode(other.page, first.code);
    await expect(other.page.locator('form').getByRole('alert')).toHaveText(codeError);
    // Submit the first request id as well: the signed cookie must still match it.
    const firstId = await page.locator('input[name="requestId"]').inputValue();
    await other.page.locator('input[name="requestId"]').evaluate((input, value) => { (input as HTMLInputElement).value = value; }, firstId);
    for (let attempt = 0; attempt < 6; attempt++) {
        await submitCode(other.page, first.code);
        await expect(other.page.locator('form').getByRole('alert')).toHaveText(codeError);
    }
    expect((await other.context.cookies()).some(cookie => cookie.name === 'uier_session')).toBe(false);
    await submitCode(page, first.code);
    await expect(page).toHaveURL(/\/app\/welcome$/);
    await other.context.close();
});

test('using the link in another browser invalidates the requesting page code', async ({ page, browser }, testInfo) => {
    await page.goto('/app/sign-in');
    const { code, link } = await requestSignInEmail(page, uniqueEmail());
    const other = await newVisitor(browser, testInfo);
    await other.page.goto(new URL(link, page.url()).href);
    await other.page.getByRole('button', { name: 'Continue' }).click();
    await expect(other.page).toHaveURL(/\/app\/welcome$/);
    await submitCode(page, code);
    await expect(page.locator('form').getByRole('alert')).toHaveText(codeError);
    await expectNoAxeViolations(page);
    expect((await page.context().cookies()).some(cookie => cookie.name === 'uier_session')).toBe(false);
    await other.context.close();
});

test('five wrong codes invalidate both paths and a new email lets the browser continue', async ({ page, browser }, testInfo) => {
    const email = uniqueEmail();
    await page.goto('/app/sign-in?next=%2Fapp%2Faccount');
    const { code, link } = await requestSignInEmail(page, email);
    const wrong = code === '00000000' ? '11111111' : '00000000';
    for (let attempt = 0; attempt < 5; attempt++) {
        await submitCode(page, wrong);
        await expect(page.locator('form').getByRole('alert')).toHaveText(codeError);
        await expect(page.getByLabel('Sign-in code', { exact: true })).toHaveValue(wrong);
    }
    await submitCode(page, code);
    await expect(page.locator('form').getByRole('alert')).toHaveText(codeError);
    const other = await newVisitor(browser, testInfo);
    await other.page.goto(new URL(link, page.url()).href);
    await expect(other.page.getByRole('heading', { name: 'This link has expired' })).toBeVisible();
    await other.context.close();
    await page.getByRole('link', { name: 'Ask for a new email' }).click();
    const fresh = await requestSignInEmail(page, email);
    await submitCode(page, fresh.code);
    await expect(page).toHaveURL(/\/app\/account$/);
});

test('a newer request replaces the browser binding, including in an older tab', async ({ page }) => {
    const email = uniqueEmail();
    await page.goto('/app/sign-in');
    const first = await requestSignInEmail(page, email);
    const newer = await page.context().newPage();
    await newer.goto(new URL('/app/sign-in', page.url()).href);
    const second = await requestSignInEmail(newer, email);
    await submitCode(page, first.code);
    await expect(page.locator('form').getByRole('alert')).toHaveText(codeError);
    await submitCode(newer, second.code);
    await expect(newer).toHaveURL(/\/app\/welcome$/);
    await newer.close();
});

test('the sign-in form validates the address', async ({ page }) => {
    await page.goto('/app/sign-in');
    await (await openEmailSignIn(page)).fill('not an email');
    // Bypass the browser's own type="email" check to reach the server validation
    await page.locator('form').evaluate(form => form.setAttribute('novalidate', ''));
    await page.getByRole('button', { name: 'Email me a sign-in code' }).click();
    await expect(page.locator('form').getByRole('alert')).toHaveText('Enter a valid email address.');
    await expect(page.getByLabel('Email')).toHaveValue('not an email');
});

test('a new account confirms its name and its workspace name once', async ({ page }) => {
    const email = uniqueEmail('maya.tester');
    await signIn(page, email, { welcome: 'stay' });
    await expect(page).toHaveURL(/\/app\/welcome$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Welcome to uier' })).toBeVisible();
    await expect(page).toHaveTitle('Welcome · uier');
    // Suggestions: the name from the email, the stored workspace name
    const suffix = email.split('@')[0]!.split('-')[1]!;
    const name = page.getByLabel('Your name', { exact: true });
    await expect(name).toHaveValue(`Maya Tester ${suffix.charAt(0).toUpperCase()}${suffix.slice(1)}`);
    await expect(name).toBeFocused();
    await expect(page.getByLabel('Workspace name', { exact: true })).toHaveValue('Personal');
    await expectNoAxeViolations(page);

    // Both names are checked on the server before either is saved
    await page.getByLabel('Workspace name', { exact: true }).fill(' ');
    await page.locator('form').first().evaluate(form => form.setAttribute('novalidate', ''));
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.locator('form').getByRole('alert')).toHaveText('Enter a workspace name.');
    await name.fill('Maya Tester');
    await page.getByLabel('Workspace name', { exact: true }).fill('  Maya   studio ');
    await page.getByRole('button', { name: 'Continue' }).click();

    // Then onboarding, in the named workspace
    await expect(page).toHaveURL(/\/app\/projects\/new$/);
    await appNavigation(page);
    await expect(page.getByRole('button', { name: /^Workspace:/ })).toContainText('Maya studio');
    await closeAppNavigation(page);
    await page.goto('/app/account');
    await expect(page.getByLabel('Name')).toHaveValue('Maya Tester');
    // Only once
    await page.goto('/app/welcome');
    await expect(page).toHaveURL(/\/app\/projects\/new$/);
});

test('skipping the first-run step keeps both names', async ({ page }) => {
    const email = uniqueEmail('skipper');
    await signIn(page, email, { welcome: 'stay' });
    await page.getByRole('button', { name: 'Skip', exact: true }).click();
    await expect(page).toHaveURL(/\/app\/projects\/new$/);
    await appNavigation(page);
    await expect(page.getByRole('button', { name: /^Workspace:/ })).toContainText('Personal');
    await closeAppNavigation(page);
    await page.goto('/app');
    await expect(page).toHaveURL(/\/app\/projects\/new$/);
});

test('onboarding creates a project with its addresses and sets up reviews one step at a time', async ({ page }) => {
    await signIn(page, uniqueEmail());
    // A new user without projects starts onboarding
    await expect(page).toHaveURL(/\/app\/projects\/new$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Create a project' })).toBeVisible();
    await expect(page).toHaveTitle('Create project · uier');
    // The onboarding progress: the site, the script, the check, then the first reviewer
    const progress = page.getByRole('list', { name: 'Onboarding progress' });
    await expect(progress.getByRole('listitem')).toHaveCount(4);
    await expect(progress.locator('[aria-current="step"]')).toContainText('Step 1 of 4: Your site');
    await expect(progress.getByRole('listitem').nth(1)).toContainText('Step 2 of 4: Add the script');
    await expect(progress.getByRole('listitem').nth(2)).toContainText('Step 3 of 4: Check installation');
    await expect(progress.getByRole('listitem').nth(3)).toContainText('Step 4 of 4: Invite a reviewer');
    // Nothing to go to before the project exists
    await expect(progress.getByRole('link')).toHaveCount(0);
    // The project name's placeholder is the name the main address gives it
    await page.getByLabel('Main site address').fill('www.shop.example.com/');
    await expect(page.getByLabel('Project name')).toHaveAttribute('placeholder', 'shop.example.com');
    // Every address field is as wide as the first
    await page.getByLabel('Address 2', { exact: true }).fill('staging.example.com');
    const widths = await page.getByRole('group', { name: 'Site addresses' }).locator('[data-slot="input-group"]')
        .evaluateAll(groups => groups.map(group => group.getBoundingClientRect().width));
    expect(widths).toHaveLength(3);
    expect(new Set(widths).size).toBe(1);
    await expectNoAxeViolations(page);

    const projectId = await createProject(page, { urls: ['www.example.com/', 'https://staging.example.com/app/'] });
    const publicId = await projectPublicId(page, projectId);

    // Step 2: the script, with the project code shown once (in the snippet), platform guidance and the CSP sources
    await expect(page.getByRole('heading', { level: 1, name: 'example.com' })).toBeVisible();
    await expect(progress.getByRole('listitem').first()).toContainText('Step 1 of 4: Your site (done)');
    await expect(progress.locator('[aria-current="step"]')).toContainText('Step 2 of 4: Add the script');
    await expect(page.getByRole('navigation', { name: 'Project' }).getByRole('link', { name: 'Install', exact: true })).toHaveAttribute('aria-current', 'page');
    const scriptStep = page.getByRole('region', { name: 'Add the script' });
    await expect(scriptStep.getByText(/Paste it before the closing <\/body> tag/)).toBeVisible();
    await expect(scriptStep.getByText(`data-uier-project="${publicId}"`)).toBeVisible();
    await expect(page.getByText(publicId)).toHaveCount(1);
    await expect(scriptStep.getByText('/toolbar.js" data-uier-project=')).toContainText('defer></script>');
    await scriptStep.getByRole('button', { name: 'Advanced: pin this version', exact: true }).click();
    await expect(scriptStep.getByText('integrity="sha384-').first()).toContainText('crossorigin="anonymous"');
    await expect(scriptStep.getByText(/It gets fixes only when you update the snippet/).first()).toBeVisible();
    for (const platform of ['HTML', 'Next.js', 'React', 'WordPress', 'Webflow', 'Shopify'])
        await expect(scriptStep.getByRole('tab', { name: platform })).toBeVisible();
    await scriptStep.getByRole('tab', { name: 'Next.js' }).click();
    await expect(scriptStep.getByText('strategy="afterInteractive"')).toBeVisible();
    await scriptStep.getByRole('button', { name: 'Advanced: pin the Next.js version', exact: true }).click();
    await expect(scriptStep.getByRole('tabpanel', { name: 'Next.js' }).getByText('crossOrigin="anonymous"')).toContainText('integrity="sha384-');
    await scriptStep.getByText('Advanced: security headers').click();
    await expect(scriptStep.getByText(/in proxy\.ts \(middleware\.ts before Next\.js 16\)/)).toBeVisible();
    await expect(scriptStep.getByText('connect-src http://')).toBeVisible();
    await expect(scriptStep.getByText(/style-src http:\/\/localhost:\d+/)).toBeVisible();
    // Metadata is streamed after the content
    await expect(page).toHaveTitle('Install · uier');
    // One primary action per step: Next. No Back before the script; Skip setup leaves onboarding.
    await expect(scriptStep.getByRole('link', { name: 'Back' })).toHaveCount(0);
    await expect(scriptStep.getByRole('link', { name: 'Skip setup' })).toHaveAttribute('href', `/app/projects/${projectId}`);
    await expect(scriptStep.locator('.bg-primary')).toHaveText(['Next']);
    for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme });
        await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${colorScheme}\\b`));
        await page.waitForFunction(() => document.getAnimations().every(animation => animation.playState !== 'running'));
        await expectNoAxeViolations(page);
    }

    // Step 3: the installation check is the primary action; Next waits for nothing
    await scriptStep.getByRole('link', { name: 'Next', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/app/projects/${projectId}/install\\?onboarding=1&step=check$`));
    await expect(progress.locator('[aria-current="step"]')).toContainText('Step 3 of 4: Check installation');
    const checkStep = page.getByRole('region', { name: 'Check installation' });
    await expect(checkStep.locator('.bg-primary')).toHaveText(['Check installation']);
    await expectNoAxeViolations(page);
    // The progress links back to every step after the site
    await progress.getByRole('link', { name: 'Step 2 of 4: Add the script (done)' }).click();
    await expect(page.getByRole('region', { name: 'Add the script' })).toBeVisible();
    await progress.getByRole('link', { name: 'Step 4 of 4: Invite a reviewer' }).click();

    // Step 4: invite a reviewer, then Finish opens the comments
    await expect(page).toHaveURL(new RegExp(`/app/projects/${projectId}/install\\?onboarding=1&step=invite$`));
    const reviewerStep = page.getByRole('region', { name: 'Invite a reviewer' });
    await expect(reviewerStep).toContainText('Only people you invite can see and leave comments. They sign in with their email.');
    await expect(reviewerStep).toContainText('Once the script is on your site, accepting the invitation opens it with the toolbar.');
    await expect(reviewerStep).not.toContainText('Check availability in review setup');
    await expect(reviewerStep.locator('code')).toHaveCount(0);
    await expect(reviewerStep.getByRole('link', { name: 'Skip setup' })).toHaveCount(0);
    await expect(reviewerStep.getByRole('link', { name: 'Back' })).toHaveAttribute('href', `/app/projects/${projectId}/install?onboarding=1&step=check`);
    for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme });
        await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${colorScheme}\\b`));
        await page.waitForFunction(() => document.getAnimations().every(animation => animation.playState !== 'running'));
        await expectNoAxeViolations(page);
        await reviewerStep.getByRole('button', { name: 'Invite', exact: true }).click();
        const dialog = page.getByRole('dialog', { name: 'Invite someone' });
        await expect(dialog.getByRole('checkbox', { name: 'example.com', exact: true })).toBeChecked();
        await page.waitForFunction(() => document.getAnimations().every(animation => animation.playState !== 'running'));
        await expectNoAxeViolations(page);
        await page.keyboard.press('Escape');
    }

    // The project, with both addresses normalized
    await reviewerStep.getByRole('link', { name: 'Finish' }).click();
    await expect(page).toHaveURL(new RegExp(`/app/projects/${projectId}$`));
    await expect(page.getByRole('heading', { level: 1, name: 'example.com' })).toBeVisible();
    await expect(page).toHaveTitle('example.com · uier');
    await expect(page.getByText('No comments yet')).toBeVisible();
    // Until the site sends a comment, the tabs offer the install guide; Settings is the cog at the tabs' right end
    await expect(page.getByRole('navigation', { name: 'Project' }).getByRole('link')).toHaveText(['Comments', 'Files', 'Page checks', 'Install']);
    await expect(page.getByRole('link', { name: 'Settings', exact: true })).toHaveAttribute('href', `/app/projects/${projectId}/settings`);
    const empty = page.locator('[data-slot="empty"]');
    await expect(empty).toContainText('They sign in with their email.');
    await expect(empty.getByRole('button', { name: 'Invite', exact: true })).toBeVisible();
    // Open review: Review or Visit site for each address, the main site first
    await page.getByRole('button', { name: 'Open review' }).click();
    const mainSite = page.getByRole('group', { name: 'www.example.com' });
    await expect(mainSite).toContainText('Main site');
    await expect(mainSite.getByRole('menuitem', { name: 'Review' })).toBeVisible();
    await expect(mainSite.getByRole('menuitem', { name: 'Visit site' })).toHaveAttribute('href', 'https://www.example.com');
    await expect(page.getByRole('group', { name: 'staging.example.com/app' }).getByRole('menuitem', { name: 'Review' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toBeHidden();
    await expectNoAxeViolations(page);

    // The install guide, in Settings → Installation, is the whole guide on one page, without the onboarding progress
    await page.getByRole('link', { name: 'Settings', exact: true }).click();
    await page.getByRole('navigation', { name: 'Project settings' }).getByRole('link', { name: 'Installation' }).click();
    await expect(page).toHaveURL(new RegExp(`/app/projects/${projectId}/settings/installation$`));
    await expect(page.getByRole('heading', { name: 'Copy the script' })).toBeVisible();
    await expect(page.getByText(publicId)).toHaveCount(1);
    await expect(page.getByRole('region', { name: 'Check installation' })).toBeVisible();
    await expect(progress).toHaveCount(0);
    await expect(reviewerStep).toHaveCount(0);
    // Installation methods are keyboard accessible. The Firefox link works independently of the
    // configured Chrome store link, and the embed check belongs to the script tab.
    const scriptTab = page.getByRole('tab', { name: 'Install the script', exact: true });
    await scriptTab.focus(); await page.keyboard.press('ArrowRight');
    const extensionTab = page.getByRole('tab', { name: 'Use browser extension', exact: true });
    await expect(extensionTab).toBeFocused(); await page.keyboard.press('Enter');
    const extensionGuide = page.getByRole('region', { name: 'Browser extension setup' });
    await expect(extensionGuide.getByRole('heading', { name: 'Review without adding a script' })).toBeVisible();
    await expect(extensionGuide.getByRole('link', { name: firefoxExtensionRelease.storeLabel })).toHaveAttribute('href', firefoxExtensionRelease.storeUrl);
    await expect(extensionGuide.getByRole('link', { name: 'Read the extension setup guide' })).toHaveAttribute('href', '/guides/browser-extension');
    await expect(page.getByRole('link', { name: extensionRelease.storeLabel })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Check installation', exact: true })).toBeHidden();
    await expectNoAxeViolations(page);
    await extensionTab.focus(); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('Enter');
    await expect(scriptTab).toHaveAttribute('aria-selected', 'true');
    // The guide's old address (the toolbar links there) opens it too
    await page.goto(`/app/projects/${projectId}/install`);
    await expect(page).toHaveURL(new RegExp(`/app/projects/${projectId}/settings/installation$`));
});

test('review links open the project\'s own sites with the toolbar turned on', async ({ page }) => {
    const email = uniqueEmail();
    await signIn(page, email);
    const projectId = await createProject(page, { urls: ['https://example.com', 'https://staging.example.com'] });
    const request = page.request;

    // The target, without the single-use review code the toolbar exchanges for a review token
    const location = async (query: string) => {
        const response = await request.get(`/app/review/${projectId}${query}`, { maxRedirects: 0 });
        expect(response.status()).toBe(307);
        const target = new URL(response.headers()['location'] ?? '');
        expect(target.searchParams.get('uier-token')).toMatch(/^[A-Za-z0-9_-]{43}$/);
        target.searchParams.delete('uier-token');
        return target.toString();
    };

    expect(await location('')).toBe(`https://example.com/?toolbar-code=${await projectPublicId(page, projectId)}`);
    // Repeated keys arrive at the page as arrays, which it intentionally ignores.
    expect(await location('?comment=comment_missing&comment=comment_other&url=https://staging.example.com/&url=https://example.com/'))
        .toBe(`https://example.com/?toolbar-code=${await projectPublicId(page, projectId)}`);
    expect(await location(`?url=${encodeURIComponent('https://staging.example.com/pricing?plan=1')}`))
        .toBe(`https://staging.example.com/pricing?plan=1&toolbar-code=${await projectPublicId(page, projectId)}`);
    // A missing comment has no known original source and must not be retargeted to the main site.
    const missing = await request.get(`/app/review/${projectId}?comment=comment_abc123`, { maxRedirects: 0 });
    expect(missing.status()).toBe(404);
    expect(await missing.text()).toContain('original site address may have been removed');
    // Another site is never a redirect target
    expect(await location(`?url=${encodeURIComponent('https://evil.example.net/')}`)).toBe(`https://example.com/?toolbar-code=${await projectPublicId(page, projectId)}`);

    // Someone without access to the project gets nothing
    const response = await request.get('/app/review/aaaaaaaaaaaa', { maxRedirects: 0 });
    expect(response.status()).toBe(404);

    // A link that cannot open says why, who is signed in, and offers another account back to it
    const unavailable = `/app/review/${projectId}?comment=comment_abc123`;
    await page.goto(unavailable);
    await expect(page).toHaveTitle(/^Review link unavailable/);
    await expect(page.getByRole('heading', { name: 'This review link is unavailable', level: 1 })).toBeVisible();
    await expect(page.getByText(`You are signed in as ${email}.`)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Open your projects' })).toHaveAttribute('href', '/app/projects');
    const anotherAccount = new URL(await page.getByRole('link', { name: 'Use another account' }).getAttribute('href') ?? '', page.url());
    expect(anotherAccount.pathname).toBe('/app/sign-in');
    expect(anotherAccount.searchParams.get('add')).toBe('1');
    expect(anotherAccount.searchParams.get('next')).toBe(unavailable);
    await expectNoAxeViolations(page);
});

test('projects can be marked as done and reopened', async ({ page }) => {
    await signIn(page, uniqueEmail());
    await createProject(page, { urls: ['done.example.com'], name: 'Launch site' });

    await page.goto('/app/projects');
    const active = page.getByRole('list', { name: 'Active projects' });
    await expect(active.getByRole('link', { name: 'Launch site' })).toBeVisible();
    // Like the project header: who can comment under the name, then the open count (none open: no count), and no address line
    const card = active.getByRole('listitem').filter({ hasText: 'Launch site' });
    await expect(card.locator('[data-slot="card-description"]')).toHaveText('Invited people');
    // Open review is a small icon button on the name's line, named for the project
    const openReview = card.getByRole('button', { name: 'Open review for Launch site', exact: true });
    await expect(openReview).toBeVisible();
    expect((await openReview.boundingBox())!.height).toBeLessThanOrEqual(32);
    await expect(card).not.toContainText('done.example.com');
    await expect(page).toHaveTitle('Projects · uier');
    await expectNoAxeViolations(page);

    await active.getByRole('button', { name: 'More actions for Launch site' }).click();
    await page.getByRole('menuitem', { name: 'Mark as done' }).click();
    await expect(page.getByText('No active projects')).toBeVisible();

    await page.getByRole('link', { name: /^Done/ }).click();
    const done = page.getByRole('list', { name: 'Done projects' });
    await expect(done.getByRole('link', { name: 'Launch site' })).toBeVisible();

    // The saved state, after a reload
    await page.reload();
    await done.getByRole('button', { name: 'More actions for Launch site' }).click();
    await page.getByRole('menuitem', { name: 'Reopen' }).click();
    await expect(page.getByText('No done projects')).toBeVisible();
    await page.getByRole('link', { name: /^Active/ }).click();
    await expect(page.getByRole('list', { name: 'Active projects' }).getByRole('link', { name: 'Launch site' })).toBeVisible();
});

test('sidebar rows show their tooltip only while collapsed, beside the row, and it closes (uier #522)', async ({ page, isMobile }) => {
    test.skip(isMobile, 'The docked sidebar');
    await signIn(page, uniqueEmail());
    await createProject(page, { name: 'Tooltip site', urls: ['tooltip.example.com'] });
    const row = page.getByRole('navigation', { name: 'App' }).getByRole('link', { name: 'Tooltip site' });
    await hydrated(row);
    const tooltip = page.getByRole('tooltip').filter({ hasText: 'Tooltip site' });
    // Expanded, the row shows its name: no tooltip
    await row.hover();
    await page.waitForTimeout(300);
    await expect(tooltip).toBeHidden();

    await page.getByRole('main').getByRole('button', { name: 'Toggle sidebar' }).click();
    await row.hover();
    await expect(tooltip).toBeVisible();
    // The arrow points at the row from the tooltip's left edge, not over its text
    const content = (await tooltip.boundingBox())!;
    const arrow = (await tooltip.locator('[data-slot="tooltip-arrow"]').boundingBox())!;
    expect(arrow.x).toBeLessThan(content.x);
    await page.mouse.move(800, 600);
    await expect(tooltip).toBeHidden();
});

test('project settings sections save the name, comment access and addresses', async ({ page }) => {
    await signIn(page, uniqueEmail());
    const projectId = await createProject(page, { urls: ['settings.example.com'] });
    await page.goto(`/app/projects/${projectId}/settings`);
    await expect(page.getByRole('heading', { level: 1, name: 'settings.example.com' })).toBeVisible();
    // The tabs' Settings cog is current (the breadcrumb ends at Settings too, as a disabled link)
    const settingsButton = page.getByRole('link', { name: 'Settings', exact: true, disabled: false });
    await expect(settingsButton).toHaveAttribute('aria-current', 'page');
    // An icon (the cog), named by its label and a tooltip
    await settingsButton.hover();
    await expect(page.getByRole('tooltip')).toHaveText('Settings');
    await expect(page).toHaveTitle('Project settings · uier');
    // Every section has its own page; General is the settings page itself
    const sections = page.getByRole('navigation', { name: 'Project settings' });
    await expect(sections.getByRole('link')).toHaveText(['General', 'Review', 'Environments', 'Installation', 'People and teams', 'Integrations', 'Notifications', 'Danger zone']);
    await expect(sections.getByRole('link', { name: 'General' })).toHaveAttribute('aria-current', 'page');
    await expectNoAxeViolations(page);

    // Name and client, one save that waits for a change
    const general = page.getByRole('region', { name: 'General' });
    const saveGeneral = general.getByRole('button', { name: 'Save' });
    await expect(saveGeneral).toBeDisabled();
    await hydrated(general.locator('form'));
    await general.getByLabel('Project name').fill('Marketing site');
    await expect(general).toContainText('Unsaved changes');
    await general.getByRole('button', { name: 'Discard' }).click();
    await expect(general.getByLabel('Project name')).toHaveValue('settings.example.com');
    await expect(saveGeneral).toBeDisabled();
    await general.getByLabel('Project name').fill('Marketing site');
    await saveGeneral.click();
    await expect(general.getByRole('status')).toHaveText('Saved.');
    await expect(saveGeneral).toBeDisabled();

    // Who can comment, under Review
    await sections.getByRole('link', { name: 'Review' }).click();
    await expect(page).toHaveURL(new RegExp(`/app/projects/${projectId}/settings/review$`));
    await expect(page).toHaveTitle('Review · Project settings · uier');
    await expect(sections.getByRole('link', { name: 'Review' })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Review');
    const access = page.getByRole('region', { name: 'Review', exact: true });
    await expect(access.getByRole('radio', { name: 'Invited people' })).toBeChecked();
    // The page state is developer-level, under Advanced
    await expect(access.getByLabel('Meaningful query fields')).toBeHidden();
    await setProjectAccess(page, projectId, 'Anyone with the link');
    // The header's access label leads to Who can comment
    await page.goto(`/app/projects/${projectId}`);
    await page.getByRole('link', { name: 'Anyone with the link', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/app/projects/${projectId}/settings/review#who-can-comment$`));
    await expect(page.locator('[data-slot="popover-content"]').filter({ visible: true })).toHaveCount(0);
    await expect(page.locator('#who-can-comment')).toBeInViewport();

    // Addresses with their labels, under Environments
    await sections.getByRole('link', { name: 'Environments' }).click();
    await expect(page).toHaveURL(new RegExp(`/app/projects/${projectId}/settings/environments$`));
    // The new page scrolls to the top, where the header's access label (and its popover) comes under the pointer
    await page.mouse.move(0, 0);
    const addresses = page.getByRole('region', { name: 'Site addresses' });
    await hydrated(addresses.locator('form'));
    await addresses.getByRole('button', { name: 'Add address' }).click();
    await expect(addresses.getByLabel('Address 2', { exact: true })).toBeFocused();
    await addresses.getByLabel('Address 2', { exact: true }).fill('localhost:3000/');
    await addresses.getByLabel('Label for localhost:3000/', { exact: true }).fill('Local');
    await addresses.getByRole('button', { name: 'Save' }).click();
    await expect(addresses.getByRole('status')).toHaveText('Saved.');
    await addresses.getByLabel('Address 2', { exact: true }).fill('not a site');
    await addresses.getByRole('button', { name: 'Save' }).click();
    await expect(addresses.getByRole('alert')).toContainText('"not a site" is not a website address.');
    // Save fades back in from its disabled look (transition-all); scan once it is opaque
    await expect(addresses.getByRole('button', { name: 'Save' })).toHaveCSS('opacity', '1');
    await expectNoAxeViolations(page);

    await page.reload();
    // Shown without the default scheme: HTTPS, or HTTP for a local address
    await expect(addresses.getByLabel('Main site address')).toHaveValue('settings.example.com');
    await expect(addresses.getByLabel('Address 2', { exact: true })).toHaveValue('localhost:3000');
    await expect(addresses.getByLabel('Label for localhost:3000', { exact: true })).toHaveValue('Local');
    await sections.getByRole('link', { name: 'Review' }).click();
    await expect(access.getByRole('radio', { name: 'Anyone with the link' })).toBeChecked();
    // The new name in the header and the breadcrumbs, and on the projects page
    await expect(page.getByRole('heading', { level: 1, name: 'Marketing site' })).toBeVisible();
    await page.goto('/app/projects');
    await expect(page.getByRole('list', { name: 'Active projects' }).getByRole('link', { name: 'Marketing site' })).toBeVisible();
});

test('the header\'s Invited people shows who has access when it opens, and leads admins to People and teams', async ({ page, isMobile }) => {
    await signIn(page, uniqueEmail('access-people'));
    const projectId = await createProject(page, { urls: ['people.example.com'], name: 'People site' });
    // Who has access loads only when the popover opens
    const loads: string[] = [];
    page.on('request', (request) => {
        if (request.method() === 'POST' && request.headers()['next-action'])
            loads.push(request.url());
    });
    await page.goto(`/app/projects/${projectId}`);
    const access = page.getByRole('link', { name: 'Invited people', exact: true });
    const popover = page.getByRole('dialog', { name: 'Invited people' });
    await hydrated(access);
    expect(loads).toHaveLength(0);
    if (isMobile) {
        // A tap opens the popover instead of following the link
        await access.tap();
        await expect(popover).toBeVisible();
        await expect(page).toHaveURL(new RegExp(`/app/projects/${projectId}$`));
    } else {
        await access.hover();
    }
    const people = popover.getByRole('link', { name: '1 person', exact: true });
    await expect(people).toHaveAttribute('href', `/app/projects/${projectId}/settings/people`);
    expect(loads.length).toBeGreaterThan(0);
    await expect(popover.getByRole('button', { name: 'Invite', exact: true })).toBeVisible();
    await expect(popover.getByRole('link', { name: 'Who can comment', exact: true })).toHaveAttribute('href', `/app/projects/${projectId}/settings/review#who-can-comment`);
    // Scanned once it has faded in, in its final colours
    await animationsFinished(popover);
    await expectNoAxeViolations(page);
    if (isMobile) {
        await people.tap();
    } else {
        // A click goes straight to People and teams, without the popover over it
        await page.keyboard.press('Escape');
        await access.click();
    }
    await expect(page).toHaveURL(new RegExp(`/app/projects/${projectId}/settings/people$`));
    await expect(page.locator('[data-slot="popover-content"]').filter({ visible: true })).toHaveCount(0);
    await expect(page.getByRole('list', { name: 'People with access' }).getByRole('listitem')).toHaveCount(1);
});

test('on a phone, project settings fade the tabs hidden past an edge and keep the usage numbers in line', async ({ page }) => {
    await page.setViewportSize({ width: 402, height: 833 });
    await signIn(page, uniqueEmail());
    const projectId = await createProject(page, { urls: ['narrow-settings.example.com'] });
    await page.goto(`/app/projects/${projectId}/settings`);

    // The sections scroll sideways: an edge fades out only while more tabs are past it (uier #283)
    const sections = page.getByRole('navigation', { name: 'Project settings' });
    await expect(sections.getByRole('link', { name: 'General' })).toHaveAttribute('aria-current', 'page');
    await expect(sections).toHaveAttribute('data-hidden-end', 'true');
    await expect(sections).not.toHaveAttribute('data-hidden-start');
    await sections.evaluate(element => { element.scrollLeft = element.scrollWidth; });
    await expect(sections).toHaveAttribute('data-hidden-start', 'true');
    await expect(sections).not.toHaveAttribute('data-hidden-end');

    // A label that wraps (a longer one, as in a translation) leaves the numbers of its row on one line (uier #284)
    const usage = page.getByRole('region', { name: 'Usage' });
    const labels = usage.locator('dt');
    await labels.first().evaluate(element => { element.textContent = 'Comments left on every page of the site'; });
    // The text's own height (a dt stretches to its row)
    const textHeight = (index: number) => labels.nth(index).evaluate(element => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return range.getBoundingClientRect().height;
    });
    expect(await textHeight(0)).toBeGreaterThan(await textHeight(1) * 1.5);
    const values = usage.locator('dd');
    const [comments, open] = await Promise.all([values.nth(0).boundingBox(), values.nth(1).boundingBox()]);
    expect(Math.abs(comments!.y - open!.y)).toBeLessThan(1);
});

test('the sidebar has the sections, the active projects and the account', async ({ page }) => {
    await signIn(page, uniqueEmail('sidebar'));
    const projectId = await createProject(page, { urls: ['sidebar.example.com'], name: 'Sidebar site' });

    const navigation = await appNavigation(page);
    await expect(navigation.getByRole('link', { name: 'Projects', exact: true })).toHaveAttribute('href', '/app/projects');
    await expect(navigation.getByRole('link', { name: 'Create project' })).toBeVisible();
    // The workspace area opens from the workspace menu, not a link at the bottom (uier #471)
    await expect(navigation.getByRole('link', { name: 'Workspace', exact: true })).toHaveCount(0);
    await navigation.getByRole('link', { name: 'Sidebar site' }).click();
    await expect(page).toHaveURL(new RegExp(`/app/projects/${projectId}$`));
    // Small screens close the sheet after a link
    await closeAppNavigation(page);
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Sidebar site');
    await expect(page).toHaveTitle('Sidebar site · uier');
    await expectNoAxeViolations(page);
    await expect((await appNavigation(page)).getByRole('link', { name: 'Sidebar site' })).toHaveAttribute('aria-current', 'page');

    // Billing is gone: uier is free, so there is nothing to bill
    await expect(page.getByRole('link', { name: 'Billing' })).toHaveCount(0);
    expect((await page.request.get('/app/billing')).status()).toBe(404);

    // The account menu: account page and theme
    await page.getByRole('button', { name: /^Account: / }).click();
    // Let the menu settle before opening its Theme submenu.
    await animationsFinished(page.getByRole('menu'));
    await page.getByRole('menuitem', { name: 'Theme' }).click();
    await page.getByRole('menuitemradio', { name: 'Dark' }).click();
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
});

test('admins rename the workspace from its menu; commenters have no workspace settings', async ({ page }) => {
    const email = uniqueEmail('workspace-settings');
    await signIn(page, email);
    await createProject(page, { urls: ['workspace.example.com'], name: 'Workspace site' });

    // The workspace menu at the top of the sidebar opens the settings, a tab of the workspace area
    await appNavigation(page);
    await page.getByRole('button', { name: /^Workspace:/ }).click();
    await page.getByRole('menuitem', { name: 'Workspace settings' }).click();
    await expect(page).toHaveURL(/\/app\/workspace\/settings$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Personal' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Workspace' }).getByRole('link')).toHaveText(['Users', 'Teams', 'Clients', 'Usage', 'Activity', 'Settings']);
    await expect(page.getByRole('navigation', { name: 'Workspace' }).getByRole('link', { name: 'Settings' })).toHaveAttribute('aria-current', 'page');
    await expect(page).toHaveTitle('Workspace settings · uier');
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Settings');

    // A new workspace starts as Personal until an admin renames it
    const name = page.getByLabel('Workspace name');
    await expect(name).toHaveValue('Personal');
    await name.fill('  Acme   studio ');
    await page.getByRole('region', { name: 'General', exact: true }).getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'The workspace name is saved.' })).toBeVisible();
    await expectNoAxeViolations(page);

    // The sidebar and the area's header show the new name
    await appNavigation(page);
    await expect(page.getByRole('button', { name: /^Workspace:/ })).toContainText('Acme studio');
    await closeAppNavigation(page);
    await page.reload();
    await expect(page.getByLabel('Workspace name')).toHaveValue('Acme studio');

    // The menu always lists the current workspace, checked, also when it is the only one (uier #257).
    // Everyone joins uier's workspace to send feedback on the app; the menu leaves it out (uier #257).
    await appNavigation(page);
    await page.getByRole('button', { name: /^Workspace:/ }).click();
    await expect(page.getByRole('menuitem', { name: /Acme studio.*Admin.*current/ })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: /^Feedback on uier/ })).toHaveCount(0);
    await page.keyboard.press('Escape');
    // A saved selection can still have the person in it: listed then, checked, with their own workspace to
    // switch back to. There it has no settings link, and the page is not there.
    await openFeedbackWorkspace(page);
    await appNavigation(page);
    await page.getByRole('button', { name: /^Workspace:/ }).click();
    await expect(page.getByRole('menuitem', { name: /^Feedback on uier.*current/ })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Workspace settings' })).toHaveCount(0);
    await page.keyboard.press('Escape');
    // The old address of the settings goes to the area, which sends commenters to the projects
    await page.goto('/app/settings');
    await expect(page).toHaveURL(/\/app\/projects$/);
    await appNavigation(page);
    await page.getByRole('button', { name: /^Workspace:/ }).click();
    await page.getByRole('menuitem', { name: /Acme studio.*Admin/ }).click();
    // Back in their own workspace, with its settings again (on small screens the sheet closes on the way)
    await expect(async () => {
        await appNavigation(page);
        await expect(page.getByRole('button', { name: /^Workspace:/ })).toContainText('Acme studio', { timeout: 1000 });
    }).toPass();
    await expect((await workspaceMenu(page)).getByRole('menuitem', { name: 'Workspace settings' })).toBeVisible();
    await page.keyboard.press('Escape');
    await closeAppNavigation(page);
});

test('anyone creates a workspace from its menu and lands on its first project', async ({ page }) => {
    await signIn(page, uniqueEmail('workspace-create'));
    await createProject(page, { urls: ['first.example.com'], name: 'First site' });

    await appNavigation(page);
    await page.getByRole('button', { name: /^Workspace:/ }).click();
    await page.getByRole('menuitem', { name: 'Create workspace' }).click();
    const dialog = page.getByRole('dialog', { name: 'Create workspace' });
    await expect(dialog.getByLabel('Workspace name')).toBeFocused();
    // The menu fades out as the dialog fades in: scan once both are done
    await expect(page.getByRole('menu')).toHaveCount(0);
    await animationsFinished(dialog);
    await expectNoAxeViolations(page);
    await dialog.getByLabel('Workspace name').fill('  Client   work ');
    await dialog.getByRole('button', { name: 'Create workspace' }).click();

    // The new workspace is current, empty and the creator is its admin
    await expect(page).toHaveURL(/\/app\/projects\/new$/);
    await appNavigation(page);
    await expect(page.getByRole('button', { name: /^Workspace:/ })).toContainText('Client work');
    await expect(page.getByRole('button', { name: /^Workspace:/ })).toContainText('Admin');
    await page.getByRole('button', { name: /^Workspace:/ }).click();
    await expect(page.getByRole('menuitem', { name: /Client work.*Admin/ })).toBeVisible();
    await page.getByRole('menuitem', { name: /Personal.*Admin/ }).click();
    await expect(page).toHaveURL(/\/app\/projects$/);
    await expect(page.getByRole('link', { name: 'First site' }).first()).toBeVisible();
});

test('feedback on the app opens uier\'s toolbar and stays private', async ({ page, browser }, testInfo) => {
    // An earlier guest identity must not override the signed-in account.
    const guestWrite = await page.request.post('/api/comments', { data: {
        path: `/e2e/guest-before-sign-in-${Date.now()}-${testInfo.project.name}`, kind: 'feedback', position: { type: 'page' }, text: 'Guest feedback'
    } });
    expect(guestWrite.status(), await guestWrite.text()).toBe(201);
    const guest = await (await page.request.get('/api/visitor')).json();
    expect(guest.name).toMatch(/^Guest /);
    const email = uniqueEmail('feedback');
    await signIn(page, email);
    const name = email.split('@')[0]!;
    const member = await (await page.request.get('/api/visitor')).json();
    expect(member).toMatchObject({ name, member: true });
    expect(member.draftScope).not.toBe(guest.draftScope);
    await page.goto('/app/projects');
    // In the sidebar's footer, with the account (not in the navigation)
    const giveFeedback = page.getByRole('button', { name: 'Give feedback' });
    await appNavigation(page);
    await giveFeedback.click();

    // The toolbar mounts with its feedback form open
    const dialog = page.getByRole('dialog', { name: 'Send feedback' });
    const text = `Projects could use search ${Date.now().toString(36)}`;
    await expect(dialog.getByRole('textbox', { name: 'Feedback' })).toBeFocused();
    await expect(showcaseHint(page)).toHaveCount(0);
    await dialog.getByRole('textbox', { name: 'Feedback' }).fill(text);
    await dialog.getByRole('button', { name: 'Send feedback' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('status').filter({ hasText: 'Feedback sent' })).toBeAttached();
    // The app has no "About uier": only the landing page introduces uier
    await expect(page.getByRole('button', { name: 'About uier' })).toHaveCount(0);
    expect(await (await page.request.get('/api/visitor?path=%2Fapp%2Fprojects')).json()).toMatchObject({ privateAppFeedback: true });
    // An account's feedback is private anywhere on uier (the user feedback project); a guest's only on the app's pages
    expect(await (await page.request.get('/api/visitor?path=%2Fapplication')).json()).toMatchObject({ privateAppFeedback: true });
    const guestContext = await browser.newContext();
    try {
        expect(await (await guestContext.request.get(new URL('/api/visitor?path=%2Fapplication', page.url()).href)).json()).toMatchObject({ privateAppFeedback: false });
    } finally { await guestContext.close(); }
    await expect(showcaseHint(page)).toHaveCount(0);
    const profile = await openProfile(page);
    await expect(profile).toContainText(name);
    await expect(profile).toContainText('You are signed in to uier.');
    await page.keyboard.press('Escape');
    await expect(profile).toBeHidden();
    await expectNoAxeViolations(page);

    // App pages show private projects: only the author (and the team, in the app) sees it
    const pageComments = new URL('/api/comments?path=/app/projects', page.url()).href;
    const siteComments = new URL('/api/comments?scope=site', page.url()).href;
    const texts = (comments: { thread: { items: { text: string }[] } }[]) => comments.map(comment => comment.thread.items[0]?.text);
    const saved = (await (await page.request.get(pageComments)).json()).find((comment: { thread: { items: { text: string }[] } }) => comment.thread.items[0]?.text === text);
    expect(saved.isMine).toBe(true);
    expect(saved.thread.items[0].author).toEqual({ name, isMe: true });
    const other = await newVisitor(browser, testInfo);
    expect(texts(await (await other.context.request.get(pageComments)).json())).not.toContain(text);
    expect(texts(await (await other.context.request.get(siteComments)).json())).not.toContain(text);
    await other.context.close();

    // Closed from its options, and back with the button
    await toolbar(page).getByRole('button', { name: 'Options' }).click();
    await page.getByRole('button', { name: 'Close toolbar' }).click();
    await expect(toolbar(page)).toBeHidden();
    await appNavigation(page);
    await giveFeedback.click();
    await expect(dialog).toBeVisible();
    // Opened by the page, the toolbar's button shows it open and closes it (uier #325)
    const feedbackButton = toolbar(page).getByRole('button', { name: 'Send feedback', exact: true });
    await expect(feedbackButton).toHaveAttribute('aria-expanded', 'true');
    await feedbackButton.click();
    await expect(dialog).toBeHidden();
    await expect(feedbackButton).toHaveAttribute('aria-expanded', 'false');

    // All app users are commenters in uier's user feedback project, and see their own feedback
    // under the same identity used by the toolbar. A second account cannot see it.
    await openFeedbackWorkspace(page);
    await expect(page.getByRole('list', { name: 'Active projects' }).getByRole('link', { name: 'uier.io user feedback' }))
        .toHaveAttribute('href', '/app/projects/uier00000002');
    await page.goto('/app/projects/uier00000002');
    // This local feedback has a loopback origin, outside the public project's production environment.
    await expect((await openCommentFilters(page)).getByRole('button', { name: /, environment and page$/ })).toContainText('All environments and pages');
    await page.keyboard.press('Escape');
    await expect(await openComment(page, text)).toHaveAccessibleName('Comment by you');
    await page.getByRole('link', { name: 'Settings', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Email notifications', exact: true })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Review', exact: true })).toHaveCount(0);
    await expect(page.getByRole('region', { name: 'Email content', exact: true })).toHaveCount(0);

    const second = await newVisitor(browser, testInfo);
    await signIn(second.page, uniqueEmail('feedback-other'), { from: new URL('/app/sign-in', page.url()).href });
    expect(texts(await (await second.context.request.get(pageComments)).json())).not.toContain(text);
    await second.context.close();

    const staff = await newVisitor(browser, testInfo);
    const staffDevice = testInfo.project.name.startsWith('Mobile') ? 'mobile' : 'desktop';
    await signIn(staff.page, `e2e-public-staff-${staffDevice}@example.test`, { from: new URL('/app/sign-in', page.url()).href });
    // The same-origin toolbar stays author-only, including for staff.
    expect(texts(await (await staff.context.request.get(pageComments)).json())).not.toContain(text);
    await appNavigation(staff.page);
    await staff.page.getByRole('button', { name: /^Workspace:/ }).click();
    await staff.page.getByRole('menuitem', { name: /uier.*Admin/ }).click();
    await expect(staff.page.getByRole('list', { name: 'Active projects' }).getByRole('link', { name: 'uier.io user feedback', exact: true })).toBeVisible();
    await staff.page.goto(new URL('/app/projects/uier00000002?environment=all', page.url()).href);
    await expect(commentRowLink(staff.page, text)).toBeVisible();
    await staff.context.close();

    // The same account in a fresh browser can still read and manage its earlier feedback.
    const returning = await newVisitor(browser, testInfo);
    await signIn(returning.page, email, { from: new URL('/app/sign-in', page.url()).href });
    const sameAccount = (await (await returning.context.request.get(pageComments)).json()).find((comment: { id: string }) => comment.id === saved.id);
    expect(sameAccount.isMine).toBe(true);
    await returning.context.close();
});

test('the account page saves the name and signs out', async ({ page }) => {
    await signIn(page, uniqueEmail('account'));
    await page.goto('/app/account');
    await expect(page.getByLabel('Name')).toHaveValue(/^account-/);
    await hydrated(page.getByRole('region', { name: 'Profile' }).locator('form'));
    await page.getByLabel('Name').fill('Mia Reviewer');
    await expect(page.getByRole('region', { name: 'Profile' })).toContainText('Unsaved changes');
    await page.getByRole('region', { name: 'Profile' }).getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('region', { name: 'Profile' }).getByRole('status')).toHaveText('Your name is saved.');
    await appNavigation(page);
    await expect(page.getByRole('button', { name: 'Account: Mia Reviewer' })).toBeVisible();
    await closeAppNavigation(page);
    await expect(page).toHaveTitle('Account · uier');
    await expectNoAxeViolations(page);

    // The account's sections, like a project's settings: General is the account page itself
    const sections = page.getByRole('navigation', { name: 'Account' });
    await expect(sections.getByRole('link')).toHaveText(['General', 'Sign-in', 'Notifications', 'Usage', 'Coding agents', 'API tokens']);
    // The workspace access leaves out what is not set: a new account has no relationship and no teams
    const workspaceAccess = page.getByRole('region', { name: 'Your workspace access' });
    await expect(workspaceAccess.locator('dt')).toHaveText(['Role', 'Projects']);
    await expect(workspaceAccess).not.toContainText('Unspecified');
    await expect(sections.getByRole('link', { name: 'General' })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('region', { name: 'Sign out' })).toHaveCount(0);
    await sections.getByRole('link', { name: 'Sign-in' }).click();
    await expect(page).toHaveURL(/\/app\/account\/sign-in$/);
    await expect(page).toHaveTitle('Sign-in · Account · uier');
    await expect(sections.getByRole('link', { name: 'Sign-in' })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('region', { name: 'Profile' })).toHaveCount(0);
    await expectNoAxeViolations(page);

    await page.getByRole('region', { name: 'Sign out' }).getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/app\/sign-in$/);
    const companion = (await page.context().cookies()).find(cookie => cookie.name === '__Secure-uier_review_sso');
    expect(companion).toMatchObject({ httpOnly: true, secure: true, sameSite: 'None' });
    expect((await page.context().cookies()).some(cookie => cookie.name === 'uier_session')).toBe(false);
    await page.goto('/app/projects');
    await expect(page).toHaveURL(/\/app\/sign-in\?next=/);
});

test('only admins save and clear the plain-text review brief, with server validation', async ({ page, browser }, testInfo) => {
    await signIn(page, uniqueEmail('brief-admin'));
    const project = await createProject(page, { urls: [new URL(page.url()).origin], name: 'Brief review' });
    await page.goto(`/app/projects/${project}/settings/review`);
    const section = page.getByRole('region', { name: 'Review', exact: true });
    const input = section.getByLabel('Review brief');
    await expect(section).toContainText('Invited people read it in the toolbar.');
    await hydrated(section.locator('form'));
    await input.fill('  Review pricing.\nThen checkout.  ');
    const savedRequest = page.waitForRequest(request => request.method() === 'POST' && Boolean(request.headers()['next-action']));
    await section.getByRole('button', { name: 'Save' }).click();
    const actionRequest = await savedRequest;
    await expect(section.getByRole('status')).toContainText('Saved.');
    await page.reload();
    await expect(input).toHaveValue('Review pricing.\nThen checkout.');
    // Bypass the browser maxLength: the action must enforce the shared server limit too.
    await input.evaluate((element: HTMLTextAreaElement) => element.removeAttribute('maxlength'));
    await input.fill('x'.repeat(2001));
    await section.getByRole('button', { name: 'Save' }).click();
    await expect(section.getByRole('alert')).toBeVisible();
    await page.reload();
    await expect(input).toHaveValue('Review pricing.\nThen checkout.');

    const email = uniqueEmail('brief-member');
    await page.goto(`/app/projects/${project}`);
    await openProjectInvite(page);
    const invitation = page.getByRole('dialog');
    await invitation.getByLabel('Email').fill(email);
    await invitation.getByRole('button', { name: 'Send invitation' }).click();
    const link = await invitation.getByRole('link', { name: 'Open the invitation link' }).getAttribute('href');
    const member = await newVisitor(browser, testInfo);
    try {
        await member.page.goto(link!);
        await member.page.getByRole('button', { name: 'Accept invitation' }).click();
        const publicId = await projectPublicId(page, project);
        await member.page.waitForURL(url => url.searchParams.get('toolbar-code') === publicId);
        // Wait for invitation acceptance and its cookies before inspecting settings.
        await member.page.goto(`/app/projects/${project}/settings`);
        await expect(member.page.getByRole('heading', { name: 'Settings', exact: true })).toBeAttached();
        await expect(member.page.getByRole('region', { name: 'Review', exact: true })).toHaveCount(0);
        const response = await member.page.request.post(actionRequest.url(), {
            headers: { 'Next-Action': actionRequest.headers()['next-action']!, 'Content-Type': actionRequest.headers()['content-type']!, Origin: new URL(actionRequest.url()).origin },
            data: Buffer.from(actionRequest.postDataBuffer()!.toString().replace('Review pricing.', 'Changed by member.'))
        });
        expect(await response.text()).toContain('Only admins can do this.');
    } finally { await member.context.close(); }
    await page.goto(`/app/projects/${project}/settings/review`);
    await expect(input).toHaveValue('Review pricing.\nThen checkout.');
    await hydrated(section.locator('form'));
    // Clear the existing brief explicitly before exercising a whitespace-only submission.
    await input.clear();
    await input.fill(' \n ');
    await expect(input).toHaveValue(' \n ');
    await section.getByRole('button', { name: 'Save' }).click();
    await expect(section.getByRole('status')).toContainText('Saved.');
    await page.reload();
    await expect(input).toHaveValue('');
});


test('a suppressed address can sign in and then receive invitations again', async ({ page, browser }) => {
    const email = uniqueEmail('bounced-sign-in');
    await seedEmailBounce(page.request, email);
    await signIn(page, email);
    await expect(page.getByText('Email to this address bounced.', { exact: false })).toHaveCount(0);
    const admin = await browser.newPage();
    await signIn(admin, uniqueEmail('invite-admin'));
    await admin.goto('/app/users');
    await admin.getByRole('button', { name: 'Invite', exact: true }).click();
    const dialog = admin.getByRole('dialog');
    await dialog.getByLabel('Email', { exact: true }).fill(email);
    await dialog.getByRole('radio', { name: 'All projects, now and later' }).click();
    await dialog.getByRole('button', { name: 'Send invitation' }).click();
    await expect(dialog).toHaveAccessibleName('Invitation sent');
    await admin.close();
});

test('staff moderate public feedback with opaque author filters, single-reply deletion and screenshot cleanup', async ({ page, browser }, testInfo) => {
    const key = `${Date.now()}-${testInfo.project.name}`;
    const guest = await newVisitor(browser, testInfo);
    const other = await newVisitor(browser, testInfo);
    const create = async (context: typeof guest.context, text: string, screenshot = false) => {
        const response = await context.request.post(new URL('/api/comments', page.url()).href, { data: {
            path: `/moderation-${key}`, kind: 'feedback', position: { type: 'page' }, text, ...(screenshot ? { screenshot: pngImage } : {})
        } });
        expect(response.status()).toBe(201); return response.json();
    };
    await page.goto('/');
    const opened = await create(guest.context, `Opened by target ${key}`, true);
    const replied = await create(other.context, `Replied by target ${key}`);
    const unrelated = await create(other.context, `Unrelated author ${key}`);
    const replyResponse = await guest.context.request.post(new URL(`/api/comments/${replied.id}/replies`, page.url()).href, { data: { text: `Target reply ${key}` } });
    expect(replyResponse.ok()).toBe(true);
    expect((await replyResponse.json()).thread.items).toHaveLength(2);
    const device = testInfo.project.name.startsWith('Mobile') ? 'mobile' : 'desktop';
    await signIn(page, `e2e-public-staff-${device}@example.test`);
    // Becoming staff must not select the shared workspace or bypass personal onboarding.
    await expect(page).toHaveURL(/\/app\/projects\/new$/);
    await appNavigation(page);
    await page.getByRole('button', { name: /^Workspace:/ }).click();
    await page.getByRole('menuitem', { name: /uier.*Admin/ }).click();
    await expect(page.getByRole('list', { name: 'Active projects' }).getByRole('link', { name: 'uier.io public feedback', exact: true })).toBeVisible();
    await page.goto('/app/projects/uier00000001?environment=all');
    // Rows in the list; a row opens its thread
    const row = (text: string) => commentRowLink(page, `${text} ${key}`);
    const open = (text: string) => openComment(page, `${text} ${key}`);
    await expect(row('Opened by target')).toBeVisible();
    await expect(row('Unrelated author')).toBeVisible();
    await (await open('Opened by target')).getByRole('button', { name: /^More actions/ }).click();
    await page.getByRole('menuitem', { name: 'More from this author', exact: true }).click();
    await expect(page).toHaveURL(/author=[A-Za-z0-9_-]{43}/);
    expect(page.url()).not.toContain('user:');
    await backToComments(page);
    await expect(row('Opened by target')).toBeVisible();
    await expect(row('Replied by target')).toBeVisible();
    await expect(row('Unrelated author')).toHaveCount(0);
    const authorQuery = new URL(page.url()).searchParams.get('author');
    await page.reload();
    await backToComments(page);
    await expect(row('Replied by target')).toBeVisible();
    const replyActions = (await open('Replied by target')).getByRole('button', { name: /^More actions for reply by/ });
    await replyActions.click();
    await page.getByRole('menuitem', { name: 'Delete reply', exact: true }).click();
    const confirm = page.getByRole('alertdialog', { name: 'Delete this reply?' });
    await expect(confirm).toContainText('The reply is deleted for everyone.');
    for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme });
        await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${colorScheme}\\b`));
        await page.waitForFunction(() => document.getAnimations().every(animation => animation.playState !== 'running'));
        await expectNoAxeViolations(page);
    }
    await confirm.getByRole('button', { name: 'Delete', exact: true }).click();
    await backToComments(page);
    await expect(row('Replied by target')).toHaveCount(0); // No remaining participation by that author.
    await page.getByRole('button', { name: /^Author: .*, clear filter$/ }).click();
    await backToComments(page);
    await expect(row('Replied by target')).toBeVisible();
    await expect((await open('Replied by target')).getByText(`Target reply ${key}`)).toHaveCount(0);
    await backToComments(page);
    expect((await page.request.get(`/app/projects/uier00000001/comments/${opened.id}/screenshot`)).status()).toBe(200);
    await (await open('Opened by target')).getByRole('button', { name: /^More actions/ }).click();
    await page.getByRole('menuitem', { name: 'Delete', exact: true }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
    await backToComments(page);
    await expect(row('Opened by target')).toHaveCount(0);
    expect((await page.request.get(`/app/projects/uier00000001/comments/${opened.id}/screenshot`)).status()).toBe(404);
    expect((await guest.context.request.get(new URL(`/api/comments?path=/moderation-${key}`, page.url()).href)).ok()).toBe(true);
    const commenter = await newVisitor(browser, testInfo);
    try {
        await signIn(commenter.page, uniqueEmail('no-author-filter'), { from: new URL('/app/sign-in', page.url()).href });
        await openFeedbackWorkspace(commenter.page);
        // Accounts see their own feedback in the user feedback project; the guests' public project is staff only
        const projects = commenter.page.getByRole('list', { name: 'Active projects' });
        await expect(projects.getByRole('link', { name: 'uier.io user feedback', exact: true })).toBeVisible();
        await expect(projects.getByRole('link', { name: 'uier.io public feedback', exact: true })).toHaveCount(0);
        expect((await commenter.context.request.get(new URL('/app/projects/uier00000001?environment=all', page.url()).href)).status()).toBe(404);
        const ownFeedback = await commenter.context.request.post(new URL('/api/comments', page.url()).href, { data: {
            path: `/moderation-${key}`, kind: 'feedback', position: { type: 'page' }, text: `Own feedback ${key}` } });
        expect(ownFeedback.status()).toBe(201);
        await commenter.page.goto(new URL('/app/projects/uier00000002?environment=all', page.url()).href);
        const ownCard = await openComment(commenter.page, `Own feedback ${key}`);
        await ownCard.getByRole('button', { name: /^More actions/ }).click();
        await expect(commenter.page.getByRole('menuitem', { name: 'More from this author', exact: true })).toHaveCount(0);
        await commenter.page.keyboard.press('Escape');
        await expect(commenter.page.getByRole('button', { name: /^Author: .*, clear filter$/ })).toHaveCount(0);
        expect((await commenter.context.request.get(new URL(`/app/projects/uier00000001?author=${authorQuery}`, page.url()).href)).status()).toBe(404);
    } finally { await commenter.context.close(); await guest.context.close(); await other.context.close(); }
});

const replyThreadTitle = 'Reply without finding a pin';
const replyTest = test.extend<{ replyThread: {
    project: string;
    email: string;
    headers: Awaited<ReturnType<typeof verifiedReviewHeaders>>;
    commentId: string;
} }>({
    // Account, project and guest-thread provisioning have a separate budget from reply interactions.
    replyThread: [async ({ page, request }, use) => {
        // Keep the thread unread and exclude read acknowledgement from intercepted actions.
        await inBackground(page);
        const email = uniqueEmail('app-reply');
        const origin = 'https://reviewed.example';
        await signIn(page, email, { from: '/app/sign-in?with=email' });
        const project = await createProject(page, { urls: [origin] });
        await setProjectAccess(page, project, 'Anyone with the link');
        const headers = await verifiedReviewHeaders(request, project, origin);
        const response = await request.post(`/api/review/${project}/comments`, { headers, data: {
            path: '/removed-page', position: { type: 'point', selector: '#missing-anchor', xNormal: 0.5, yNormal: 0.5 }, text: replyThreadTitle, authorName: 'Guest reviewer'
        } });
        expect(response.status()).toBe(201);
        const { id: commentId } = await response.json();
        await page.goto(`/app/projects/${project}`, { waitUntil: 'domcontentloaded' });
        await use({ project, email, headers, commentId });
    }, { timeout: 45_000 }],
});

replyTest('reply drafts survive list and board navigation, then clear on sign-out', { tag: ['@smoke', '@mobile-smoke'] }, async ({ page, replyThread }) => {
    const { project } = replyThread;
    await expect(page.getByRole('textbox', { name: 'Reply', exact: true })).toHaveCount(0);
    // The open thread: beside the list, in its place on a phone, in a sheet on the board
    const card = await openComment(page, replyThreadTitle);
    await card.getByRole('button', { name: 'Reply', exact: true }).click();
    const input = card.getByRole('textbox', { name: 'Reply', exact: true });
    await expect(input).toBeFocused();
    // The shared message composer: its hints and buttons in one box
    await expect(input).toHaveAccessibleDescription('Type @ to mention someone with access. Enter to send. Shift+Enter for a new line.');
    // Mentions are said to screen readers only, with no visible hint (uier #287)
    await expect(card.getByText('@ to mention', { exact: true })).toHaveCount(0);
    await expect(card.getByRole('form', { name: 'Reply to thread' }).getByRole('group').getByRole('button', { name: 'Post reply' })).toBeDisabled();
    // No close button: Escape in the empty box closes it and gives the focus back to Reply (uier #288)
    await expect(card.getByRole('button', { name: 'Close reply' })).toHaveCount(0);
    await input.press('Escape');
    await expect(input).toHaveCount(0);
    await expect(card.getByRole('button', { name: 'Reply', exact: true })).toBeFocused();
    await card.getByRole('button', { name: 'Reply', exact: true }).click();
    await input.fill('Keep this draft');
    await backToComments(page);
    await page.getByRole('button', { name: 'Board', exact: true }).click();
    await openComment(page, replyThreadTitle);
    await card.getByRole('button', { name: 'Reply', exact: true }).click();
    await expect(input).toHaveText('Keep this draft', { useInnerText: true });
    await page.reload();
    await card.getByRole('button', { name: 'Reply', exact: true }).click();
    await expect(input).toHaveText('Keep this draft', { useInnerText: true });
    await card.getByRole('button', { name: 'Discard', exact: true }).click();
    await expect(input).toHaveText('', { useInnerText: true });
    const storedDrafts = () => page.evaluate(projectId => Object.entries(localStorage)
        .filter(([key]) => key.startsWith(`uier:draft:v1:${JSON.stringify([location.origin, 'app', projectId]).slice(0, -1)},`))
        .map(([, value]) => (JSON.parse(value) as { text: string }).text), project);
    expect(await storedDrafts()).toEqual([]);
    await input.fill('Clear on sign-out');
    expect(await storedDrafts()).toEqual(['Clear on sign-out']);

    await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('Full', 'QuotaExceededError'); }; });
    await input.fill('Keep this edit in memory');
    await expect(card.getByText('Browser storage is unavailable. Keep this page open to keep your draft.')).toBeVisible();
    await expect(input).toHaveText('Keep this edit in memory', { useInnerText: true });
    expect(await storedDrafts()).toEqual(['Clear on sign-out']);

    await page.goto('/app/account/sign-in');
    const signOut = page.getByRole('region', { name: 'Sign out' }).getByRole('button', { name: 'Sign out' });
    await hydrated(signOut);
    await signOut.click();
    await expect(page).toHaveURL(/\/app\/sign-in$/);
    expect(await storedDrafts()).toEqual([]);
});

replyTest('board replies preserve mentions, keyboard input and pending updates', { tag: ['@smoke', '@mobile-smoke'] }, async ({ page, request, replyThread }, testInfo) => {
    const { project, email, headers, commentId } = replyThread;
    await page.getByRole('button', { name: 'Board', exact: true }).click();
    const card = await openComment(page, replyThreadTitle);
    await card.getByRole('button', { name: 'Reply', exact: true }).click();
    const input = card.getByRole('textbox', { name: 'Reply', exact: true });
    await input.fill('Please check @');
    const people = card.getByRole('listbox', { name: 'Mention people' });
    await expect(people.getByRole('option')).toHaveCount(1);
    await input.press('Tab');
    await expect(input).toHaveText(`Please check @${email.split('@')[0]} `, { useInnerText: true });
    await input.press('Shift+Enter');
    await input.pressSequentially('Second line');
    const text = await input.innerText();
    await input.dispatchEvent('keydown', { key: 'Enter', code: 'Enter', isComposing: true });
    await expect(input).toHaveText(text, { useInnerText: true });
    let release!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    let posts = 0;
    await page.route(`**/app/projects/${project}*`, async route => {
        if (route.request().method() === 'POST' && route.request().headers()['next-action']) { posts++; await held; }
        await route.continue();
    });
    try {
        await input.press('Enter');
        await expect.poll(() => posts).toBe(1);
        await expect(card.getByText(text.trim(), { exact: true })).toBeVisible();
        await expect(input).toHaveText('', { useInnerText: true });
        await input.fill('New text while sending');
        await expect(card.getByRole('button', { name: 'Post reply' })).toBeDisabled();
        // "Sending…" is in the reply's header (uier #377); the saved reply then takes the pending one's place in
        // the same list item, which never leaves the thread in between
        const sending = card.getByRole('listitem').filter({ hasText: text.trim() });
        await expect(sending.getByRole('status')).toHaveText('Sending…');
        await sending.evaluate(element => {
            element.setAttribute('data-sent-reply', '');
            const list = element.parentElement!;
            new MutationObserver(() => { if (!element.isConnected) list.setAttribute('data-reply-left', ''); }).observe(list, { childList: true });
        });
        release();
        await expect(card.getByRole('button', { name: 'Post reply' })).toBeEnabled();
        await expect(sending.getByRole('status')).toHaveCount(0);
        await expect(card.locator('[data-sent-reply]')).toContainText(text.trim());
        await expect(card.locator('[data-reply-left]')).toHaveCount(0);
        await expect(input).toHaveText('New text while sending', { useInnerText: true });
        await expect(card.getByText(text.trim(), { exact: true })).toHaveCount(1);
    } finally { release(); }
    await page.unroute(`**/app/projects/${project}*`);
    // This read can retry a connection reset without repeating the reply submission.
    const response = await request.get(`/api/review/${project}/comments?scope=site`, { headers, maxRetries: 1 });
    expect(response.status()).toBe(200);
    const threads = await response.json();
    const thread = threads.find((item: { id: string }) => item.id === commentId);
    expect(thread.thread.items).toHaveLength(2);
    // Replying is independent of status and read acknowledgement.
    await expect(card.getByRole('button', { name: 'Unread. Mark as read' })).toBeVisible();
    await card.getByRole('button', { name: 'Status: Open. Change status', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Done', exact: true }).click();
    await expect(card.getByRole('button', { name: 'Status: Done. Change status' })).toBeEnabled();
    // The open thread keeps its reply box and draft through the status change
    await expect(input).toHaveText('New text while sending', { useInnerText: true });
    await input.fill('Reply on a done thread');
    await input.press('Enter');
    await expect(card.getByText('Reply on a done thread', { exact: true })).toBeVisible();
    await expect(card.getByRole('button', { name: 'Status: Done. Change status' })).toBeVisible();
    await expect(input).toHaveText('', { useInnerText: true });
    // The optimistic message and cleared draft precede action revalidation. Wait for the
    // saved reply before axe snapshots the document while streamed metadata is changing.
    await expect(card.getByRole('status').filter({ hasText: /^Reply posted$/ })).toHaveText('Reply posted');
    for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme });
        await expect(page.locator('html')).toHaveClass(new RegExp(colorScheme));
        // Flush the new theme so its colour transitions have started before waiting for them
        await page.evaluate(() => getComputedStyle(document.body).color);
        await animationsFinished(page.locator('body'));
        await page.waitForFunction(() => document.getAnimations().every(animation => animation.playState !== 'running'));
        await expectNoAxeViolations(page);
        await page.screenshot({ path: testInfo.outputPath(`app-reply-${colorScheme}.png`) });
    }
});

test('app replies retry a lost response once and reject forged or unauthorized action arguments', async ({ page, request, browser, baseURL }) => {
    const { startReviewedSite } = await import('./support/reviewedSite');
    const site = await startReviewedSite(baseURL!);
    try {
        // The first server action is the reply this test loses the response of
        await inBackground(page);
        await signIn(page, uniqueEmail('app-retry'));
        const project = await createProject(page, { urls: [site.origin()] });
        await setProjectAccess(page, project, 'Anyone with the link');
        const headers = await verifiedReviewHeaders(request, project, site.origin());
        const saved = await (await request.post(`/api/review/${project}/comments`, { headers, data: {
            path: '/old-page', position: { type: 'page' }, kind: 'feedback', text: 'Retry thread', authorName: 'Guest'
        } })).json();
        await page.goto(`/app/projects/${project}`);
        const card = await openComment(page, 'Retry thread');
        await card.getByRole('button', { name: 'Reply', exact: true }).click();
        const input = card.getByRole('textbox', { name: 'Reply', exact: true });
        await input.fill('Save once after response loss');
        let captured: import('@playwright/test').Request | undefined;
        let first = true;
        await page.route(`**/app/projects/${project}*`, async route => {
            if (first && route.request().method() === 'POST') {
                first = false; captured = route.request();
                expect((await route.fetch()).ok()).toBe(true);
                await route.abort('failed');
            } else await route.continue();
        });
        await input.press('Enter');
        await expect(card.getByRole('alert')).toBeVisible();
        await expect(input).toHaveText('Save once after response loss', { useInnerText: true });
        await page.reload();
        await card.getByRole('button', { name: 'Reply', exact: true }).click();
        await expect(input).toHaveText('Save once after response loss', { useInnerText: true });
        await input.press('Enter');
        await expect(input).toHaveText('', { useInnerText: true });
        await expect(card.getByText('Save once after response loss', { exact: true })).toHaveCount(1);
        await page.unroute(`**/app/projects/${project}*`);
        expect((await (await request.get(`/api/review/${project}/comments?scope=site`, { headers })).json()).find((item: { id: string }) => item.id === saved.id).thread.items).toHaveLength(2);
        await expect(card.getByText('Sending…', { exact: true })).toHaveCount(0);
        // A fresh send with identical words is a separate message, not a receipt replay.
        await input.fill('Save once after response loss');
        await input.press('Enter');
        await expect(card.getByRole('status').filter({ hasText: /^Reply posted$/ })).toHaveText('Reply posted');
        await expect(card.getByText('Save once after response loss', { exact: true })).toHaveCount(2);
        expect((await (await request.get(`/api/review/${project}/comments?scope=site`, { headers })).json()).find((item: { id: string }) => item.id === saved.id).thread.items).toHaveLength(3);
        const action = captured!;
        const post = (client: import('@playwright/test').APIRequestContext, input: unknown) => client.post(action.url(), {
            headers: { 'Next-Action': action.headers()['next-action']!, 'Content-Type': 'text/plain;charset=UTF-8', Origin: new URL(action.url()).origin }, maxRedirects: 0, data: JSON.stringify([input])
        });
        const valid = { projectId: project, commentId: saved.id, text: 'Forged reply', idempotencyKey: '0123456789abcdef' };
        const signedOut = await post(request, valid);
        expect(signedOut.status()).toBe(307);
        expect(signedOut.headers().location).toContain('/app/sign-in?next=');
        expect(await (await post(page.request, { ...valid, text: '' })).text()).toContain('Check the request and try again.');
        expect(await (await post(page.request, { ...valid, idempotencyKey: 'short' })).text()).toContain('Check the request and try again.');
        expect(await (await post(page.request, { ...valid, text: '@Missing', mentions: [{ userId: 'u_missing', start: 0, end: 8 }] })).text()).toContain('Choose someone who still has access');
        const other = await browser.newPage();
        try {
            await signIn(other, uniqueEmail('foreign-reply'));
            expect(await (await post(other.request, valid)).text()).toContain('This project no longer exists.');
        } finally { await other.close(); }
        await setProjectAccess(page, project, 'Comments off');
        expect(await (await post(page.request, valid)).text()).toContain('Comments are turned off');
        expect((await request.post(`/api/review/${project}/comments/${saved.id}/replies`, { headers, data: valid })).status()).toBe(403);
    } finally { await site.close(); }
});
