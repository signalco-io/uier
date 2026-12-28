import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { brand } from '@uier/brand';
import { kitLicense, kitPackages } from '@uier/ui-primitives/notice';
import { assertAccessibility } from './accessibility';
import { MAX_BODY_BYTES, MAX_BULK_READ_BYTES, MAX_COMMENT_BODY_BYTES, MAX_NEW_COMMENT_BODY_BYTES } from '../src/lib/comments/limits';

const repositoryRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

/** The license a package declares in its package.json */
function declaredLicense(path: string) {
    return (JSON.parse(readFileSync(join(repositoryRoot, path, 'package.json'), 'utf8')) as { license: string }).license;
}

test('security page publishes the reporting contact and the controls', async ({ page }) => {
    const response = await page.goto('/security');
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(`Security · ${brand.name}`);
    await expect(page.getByRole('heading', { level: 1, name: 'Security' })).toBeVisible();
    // The shield cover is decorative: visible, hidden from assistive technology
    await expect(page.getByRole('main').locator('[aria-hidden="true"]').filter({ has: page.locator('svg') }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: 'Report a vulnerability' })).toHaveAttribute('href', `mailto:${brand.contact.security}`);
    await expect(page.getByRole('main').getByRole('link', { name: brand.contact.security })).toHaveAttribute('href', `mailto:${brand.contact.security}`);
    await expect(page.getByRole('region', { name: 'How uier is protected' }).getByRole('heading', { level: 3 })).not.toHaveCount(0);
    await expect(page.getByRole('heading', { level: 3, name: 'Continuous backups', exact: true })).toBeVisible();
    await expect(page.getByText('Production data has continuous backup with a seven-day point-in-time restore window in West Europe.', { exact: true })).toBeVisible();
    await expect(page.getByText('Keys live in the hosting environment, set by the infrastructure code. CI signs in to Azure with short-lived OIDC tokens instead of stored credentials. Deletion protection for data resources applies to Pulumi changes.', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { level: 3, name: 'Passkey sign-in', exact: true })).toBeVisible();
    await expect(page.getByText('Each challenge works once within five minutes, in the browser that asked for it.', { exact: false })).toBeVisible();
    await expect(page.getByRole('heading', { level: 3, name: 'Checked changes', exact: true })).toBeVisible();
    await expect(page.getByText('Production changes go through pull requests with passing checks. An approving review is not required. Renovate can merge eligible non-major dependency and action updates after required checks pass. Major upgrades require a maintainer to review and merge them. Infrastructure is applied only by CI.', { exact: true })).toBeVisible();
    await expect(page.getByRole('main').getByRole('link', { name: 'privacy policy' })).toHaveAttribute('href', '/legal/privacy-policy');
    const main = page.getByRole('main');
    await expect(main).toContainText('X-Uier-Visitor');
    await expect(main).toContainText('a separate authorized whole-thread deletion removes the discussion');
    await expect(main).toContainText('Signed-in feedback on uier is private to its author and the uier team');
    await expect(main).toContainText('Messages support Markdown');
    await expect(main).toContainText('Cosmos account-key authentication is disabled');
    for (const limit of [MAX_BODY_BYTES, MAX_BULK_READ_BYTES, MAX_COMMENT_BODY_BYTES, MAX_NEW_COMMENT_BODY_BYTES])
        await expect(main).toContainText(`${limit.toLocaleString('en-US')} bytes`);
    for (const unsupported of ['16 KB per request', 'no HTML, Markdown or links', 'Only the author of a comment or reply can'])
        await expect(main).not.toContainText(unsupported);
    for (const bundle of ['/toolbar.js', '/review.js', '/audit.js'])
        await expect(main).toContainText(bundle);
});

test('open source page links the repository, licenses and contribution guide', async ({ page }) => {
    const response = await page.goto('/open-source');
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(`Open-source website feedback tool · ${brand.name}`);
    await expect(page.getByRole('heading', { level: 1, name: 'Open source' })).toBeVisible();
    const main = page.getByRole('main');
    await expect(main.getByRole('link', { name: 'pin a comment', exact: true })).toHaveAttribute('href', '/features/pinned-comments');
    const contribute = main.getByRole('region', { name: 'Contribute' });
    await expect(contribute.getByRole('link', { name: 'contributing guide' })).toHaveAttribute('href', `${brand.repository}/blob/main/CONTRIBUTING.md`);

    // Each package shows the license its package.json declares
    const licenses = page.getByRole('region', { name: 'Licenses' });
    for (const path of ['apps/web', 'apps/extension', 'apps/extension-firefox', 'packages/extension', 'packages/toolbar', 'packages/ui-primitives', 'packages/brand', 'infra']) {
        const license = declaredLicense(path);
        const row = licenses.getByRole('listitem').filter({ has: page.getByRole('link', { name: path, exact: true }) });
        await expect(row.getByRole('link', { name: path, exact: true })).toHaveAttribute('href', `${brand.repository}/tree/main/${path}`);
        await expect(row.getByRole('link', { name: license, exact: true })).toBeVisible();
    }

    // The UI kit's MIT notice (signalco) is served with the website, whole
    const notices = page.getByRole('region', { name: 'Third-party notices' });
    for (const name of kitPackages) await expect(notices).toContainText(name);
    await expect(notices.locator('pre')).toHaveText(kitLicense.trim(), { useInnerText: true });
});

test.describe('open source without page scripts', () => {
    test.use({ javaScriptEnabled: false });

    test('a visitor can choose a draft or local setup before reading the licenses', async ({ page }) => {
        await page.goto('/open-source');
        const description = 'Pin comments to a live website with uier. Try a draft without an account, inspect the code on GitHub or run the open-source app locally.';
        for (const selector of ['meta[name="description"]', 'meta[property="og:description"]', 'meta[name="twitter:description"]'])
            await expect(page.locator(selector)).toHaveAttribute('content', description);
        const main = page.getByRole('main');
        const header = main.locator('header');
        await expect(header.getByRole('link', { name: 'View on GitHub' })).toHaveAttribute('href', brand.repository);
        await expect(header).toContainText('Choose Discard to close it without posting. Guest comments posted on the demo page are public.');
        await expect(main.getByRole('heading', { level: 2 })).toHaveText(['Run it locally', 'Licenses', 'Third-party notices', 'Contribute']);
        const local = main.getByRole('region', { name: 'Run it locally' });
        await expect(local.getByRole('link', { name: 'local sandbox' })).toHaveAttribute('href', '/developers#sandbox');
        await expect(local.getByRole('link', { name: 'setup commands' })).toHaveAttribute('href', `${brand.repository}#run-locally`);
        await expect(local.getByRole('link', { name: '.nvmrc' })).toHaveAttribute('href', `${brand.repository}/blob/main/.nvmrc`);
        for (const text of ['without database or email credentials', 'pnpm through Corepack', 'pnpm install', 'pnpm dev', 'Restarting the server clears them.', 'Cosmos DB in production'])
            await expect(local).toContainText(text);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

        await header.getByRole('link', { name: 'Try a draft' }).click();
        await expect(page).toHaveURL(/\/features\/pinned-comments#try-it$/);
        const exercise = page.getByRole('region', { name: 'Try it', exact: true });
        await expect(exercise).toContainText('Guest comments on this page are public.');
        await expect(exercise).toContainText('Choose Discard to close the draft without posting.');
    });
});

test('security page is accessible', ({ page }) => assertAccessibility(page, '/security'));
test('open source page is accessible', ({ page }) => assertAccessibility(page, '/open-source'));

test('about identifies the operator and documents the project', async ({ page }) => {
    const response = await page.goto('/about');
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(`About uier · ${brand.name}`);
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { level: 1, name: 'About uier' })).toBeVisible();
    await expect(main.getByRole('link', { name: 'Compare file review workflows' })).toHaveAttribute('href', '/compare/website-feedback-tools');
    await expect(main).toContainText('Aleksandar Toplek operates and funds uier from Croatia');
    await expect(main.getByRole('link', { name: 'signalco project' })).toHaveAttribute('href', brand.parent.url);
    await expect(main.getByRole('link', { name: 'contact page' })).toHaveAttribute('href', '/contact');
    await expect(main.getByRole('link', { name: 'privacy policy' })).toHaveAttribute('href', '/legal/privacy-policy');
    expect((await main.innerText()).trim().length).toBeGreaterThanOrEqual(500);
});

test('contact gives visitors a direct route for each request', async ({ page }) => {
    const response = await page.goto('/contact');
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(`Contact uier · ${brand.name}`);
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { level: 1, name: 'Contact uier' })).toBeVisible();
    for (const address of Object.values(brand.contact)) {
        await expect(main.getByRole('link', { name: address })).toHaveAttribute('href', `mailto:${address}`);
    }
    await expect(main.getByRole('link', { name: 'GitHub issues' })).toHaveAttribute('href', brand.issues);
    expect((await main.innerText()).trim().length).toBeGreaterThanOrEqual(500);
});

test('the short privacy URL leads to the canonical policy', async ({ page, request }) => {
    const redirect = await request.get('/privacy', { maxRedirects: 0 });
    expect(redirect.status()).toBe(308);
    expect(new URL(redirect.headers().location!, redirect.url()).pathname).toBe('/legal/privacy-policy');
    const response = await page.goto('/privacy');
    expect(response?.status()).toBe(200);
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { level: 1, name: 'Privacy policy' })).toBeVisible();
    expect((await main.innerText()).trim().length).toBeGreaterThanOrEqual(500);
});

test('about is accessible', ({ page }) => assertAccessibility(page, '/about'));
test('contact is accessible', ({ page }) => assertAccessibility(page, '/contact'));

test('developer tools is accessible', async ({ page }) => {
    await assertAccessibility(page, '/developers');
    const example = page.getByLabel('List local projects');
    await expect(example).toHaveAttribute('tabindex', '0');
    await example.focus();
    await expect(example).toBeFocused();
});
test('the MCP server page is accessible', ({ page }) => assertAccessibility(page, '/mcp'));
