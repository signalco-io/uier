import { expect, test } from '@playwright/test';
import { brand } from '@uier/brand';

// Every public page shares the footer from the marketing layout
const publicPages = [
    '/guides/private-comment-counts',
    '/about', '/contact', '/developers', '/mcp',
    '/guides/gredice-website-review',
    '/guides/feedback-to-pull-request', '/guides/ai-feedback-triage', '/guides/review-ai-generated-websites', '/use-cases/staging-feedback', '/use-cases/website-copy-review',
    '/compare/userback', '/compare/ruttl', '/guides/wordpress', '/guides/html', '/guides/react', '/guides/webflow', '/guides/shopify', '/guides/mcp', '/use-cases/client-feedback', '/use-cases/bug-reporting', '/use-cases/user-acceptance-testing','/compare', '/compare/website-feedback-tools', '/compare/bugherd', '/compare/marker-io', '/compare/usersnap', '/compare/pastel', '/guides', '/guides/client-website-reviews', '/guides/nextjs', '/guides/website-review-checklist', '/guides/website-bug-report-template', '/', '/brand', '/brand/components', '/features/ai', '/features/board', '/features/feedback-triage', '/features/fix-verification', '/features/inbox', '/features/page-checks', '/features/pinned-comments', '/features/screenshots', '/features/threads', '/legal/privacy-policy', '/security', '/open-source', '/status'];

test('footer is on every public page', async ({ page }) => {
    for (const path of publicPages) {
        await page.goto(path);
        const footer = page.getByRole('contentinfo');
        await expect(footer, path).toBeVisible();
        await expect(footer.getByText(new RegExp(`© \\d{4} ${brand.name}`)), path).toBeVisible();
    }
});

test('footer links to the contact and social destinations', async ({ page }) => {
    await page.goto('/');
    const footer = page.getByRole('contentinfo');
    await expect(footer.getByRole('link', { name: brand.contact.email })).toHaveAttribute('href', `mailto:${brand.contact.email}`);
    await expect(footer.getByRole('link', { name: 'Report an issue' })).toHaveAttribute('href', brand.issues);
    await expect(footer.getByRole('link', { name: 'GitHub', exact: true })).toHaveAttribute('href', brand.social.github);
    await expect(footer.getByRole('link', { name: 'GitHub organization' })).toHaveAttribute('href', 'https://github.com/signalco-io/');
    await expect(footer.getByRole('link', { name: 'Website copy review' })).toHaveAttribute('href', '/use-cases/website-copy-review');
    await expect(footer.getByRole('link', { name: 'Gredice review example' })).toHaveAttribute('href', '/guides/gredice-website-review');
    await expect(footer.getByRole('link', { name: 'Staging feedback' })).toHaveAttribute('href', '/use-cases/staging-feedback');
    await expect(footer.getByRole('link', { name: 'About uier' })).toHaveAttribute('href', '/about');
    await expect(footer.getByRole('link', { name: 'Contact uier' })).toHaveAttribute('href', '/contact');
    await expect(footer.getByRole('link', { name: 'Developer tools' })).toHaveAttribute('href', '/developers');
    await expect(footer.getByRole('link', { name: 'uier MCP server' })).toHaveAttribute('href', '/mcp');
    await expect(footer.getByRole('link', { name: 'Private comment counts' })).toHaveAttribute('href', '/guides/private-comment-counts');
    await expect(footer.getByRole('link', { name: 'Compare website feedback tools' })).toHaveAttribute('href', '/compare');
    const parent = footer.getByRole('link', { name: `A ${brand.parent.name} project` });
    await expect(parent).toHaveAttribute('href', brand.parent.url);
    await expect(parent.locator('svg')).toBeVisible();
});

test('every internal footer link resolves', async ({ page, request }) => {
    await page.goto('/');
    const hrefs = await page.getByRole('contentinfo').locator('a[href^="/"]')
        .evaluateAll(links => links.map(link => link.getAttribute('href') ?? ''));
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) {
        const response = await request.get(href);
        expect(response.status(), href).toBe(200);
    }
});
