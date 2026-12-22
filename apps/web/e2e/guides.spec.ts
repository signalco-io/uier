import { expect, test } from '@playwright/test';
import { brand } from '@uier/brand';
import { guides } from '../src/lib/guides';
import { nextJsSnippet } from '../src/lib/app/integration';
import { assertAccessibility } from './accessibility';

test('guides link the shipped workflow and show the same Next.js snippet as installation', async ({ page }) => {
    await page.goto('/guides');
    await expect(page.getByRole('heading', { level: 1, name: 'Guides' })).toBeVisible();
    await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Guides', exact: true })).toHaveAttribute('href', '/guides');
    await page.locator(`main a[href="${guides.nextJs.path}"]`).click();
    await expect(page.getByRole('heading', { level: 1, name: guides.nextJs.title })).toBeVisible();
    await expect(page.locator('main pre code')).toHaveText(nextJsSnippet(brand.url, 'YOUR_PROJECT_CODE'));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.getByRole('link', { name: 'Plan a client review' }).click();
    await expect(page.getByRole('heading', { level: 1, name: guides.clientReviews.title })).toBeVisible();
    await expect(page.locator('main a[href="/features/fix-verification"]')).toBeVisible();
    await expect(page.locator('main a[href="/features/feedback-triage"]')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('each guide links back to the guides and outlines its sections', async ({ page }) => {
    for (const guide of Object.values(guides).filter(guide => guide.path !== guides.index.path)) {
        await page.goto(guide.path);
        await expect(page.getByRole('main').getByRole('link', { name: 'Guides', exact: true })).toHaveAttribute('href', guides.index.path);
        const hrefs = await page.getByRole('navigation', { name: 'In this guide' }).getByRole('link')
            .evaluateAll(links => links.map(link => link.getAttribute('href') ?? ''));
        expect(hrefs.length, guide.path).toBeGreaterThan(2);
        for (const href of hrefs) await expect(page.locator(`main section${href}`), `${guide.path}${href}`).toHaveCount(1);
    }
});

for (const guide of Object.values(guides))
    test(`${guide.path} is accessible`, ({ page }) => assertAccessibility(page, guide.path));

test.describe('Gredice website review example', () => {
    test.use({ javaScriptEnabled: false });

    test('the open suggestion, full-size screenshot and proposed checks work without scripts', async ({ page }) => {
        await page.goto(guides.index.path);
        await page.getByRole('main').getByRole('link', { name: guides.grediceReview.title, exact: true }).click();
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(guides.grediceReview.title);

        const figure = page.getByRole('figure');
        const image = figure.getByRole('img', { name: /open uier thread next to the Gredice garden preview/ });
        await image.scrollIntoViewIfNeeded();
        await expect.poll(() => image.evaluate(node => node instanceof HTMLImageElement && node.complete && node.naturalWidth > 0)).toBe(true);
        await expect(figure).toContainText('Open · Comment 1');
        await expect(figure.locator('blockquote')).toHaveText('Could we add a “Drag to rotate” hint above the garden?');
        await expect(page.getByRole('heading', { name: 'Proposed reply' })).toBeVisible();
        const checks = page.getByRole('region', { name: 'Proposed checks for the hint' });
        await expect(checks.getByRole('heading', { level: 3 })).toHaveText(['Timing', 'Placement', 'Mouse', 'Touch']);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

        const original = figure.getByRole('link', { name: 'Open full-size screenshot (2400 × 1500)' });
        await expect(original).toHaveAttribute('href', '/guides/gredice-website-review.png');
        await original.click();
        await expect(page.locator('img')).toHaveJSProperty('naturalWidth', 2400);
        await expect(page.locator('img')).toHaveJSProperty('naturalHeight', 1500);
    });
});

test('practical guides have useful scope, examples and working crosslinks', async ({ page }) => {
    await page.goto('/guides');
    await page.getByRole('main').getByRole('link', { name: guides.reviewChecklist.title, exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(guides.reviewChecklist.title);
    await expect(page.getByRole('region', { name: 'A filled review example' })).toContainText('screen-reader behavior not checked');
    await expect(page.getByRole('main')).toContainText('not accessibility certification or a security audit');
    await page.getByRole('link', { name: 'Use the bug-report template' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(guides.bugReport.title);
    const template = page.getByRole('region', { name: 'Write the report' });
    for (const field of ['Expected:', 'Actual:', 'Steps to reproduce:', 'Browser / operating system:', 'Evidence:'])
        await expect(template).toContainText(field);
    await expect(template).toContainText('does not record session replay, console logs or network traffic');
    await expect(page.getByRole('region', { name: 'A filled bug report' })).toContainText('restaurant.example/booking');
    const handoff = page.getByRole('region', { name: 'Hand it to the developer' });
    await expect(handoff.getByRole('link', { name: 'GitHub Issues' })).toHaveAttribute('href', '/integrations/github');
    await expect(handoff.getByRole('link', { name: 'Linear' })).toHaveAttribute('href', '/integrations/linear');
    await page.goto(guides.clientReviews.path);
    const services = page.getByRole('list', { name: 'Supported services' });
    for (const [name, slug] of [['GitHub', 'github'], ['Linear', 'linear'], ['Notion', 'notion'], ['Slack', 'slack'], ['Azure DevOps', 'azure-devops']])
        await expect(services.getByRole('link', { name, exact: true })).toHaveAttribute('href', `/integrations/${slug}`);
    await expect(page.getByRole('link', { name: 'send shared feedback to a Slack channel' })).toHaveAttribute('href', '/integrations/slack');
    const feedback = page.getByRole('region', { name: 'Keep feedback attached to the page' });
    await expect(feedback).toContainText('Start review session');
    await expect(feedback).toContainText('Send review');
    await expect(page.getByRole('region', { name: 'Agree a review brief' })).toContainText('Out of scope:');
    await expect(page.getByRole('region', { name: 'Plan review rounds and handoff' })).toContainText('confirming one fix does not approve the whole release');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('the report template copies only its visible text after an explicit action', async ({ page }) => {
    await page.addInitScript(() => {
        Reflect.set(window, '__guideCopies', [] as string[]);
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
            writeText: async (text: string) => { (Reflect.get(window, '__guideCopies') as string[]).push(text); },
            readText: async () => { throw new Error('Guide copy must never read the clipboard'); }
        } });
    });
    await page.goto(guides.bugReport.path);
    expect(await page.evaluate(() => Reflect.get(window, '__guideCopies'))).toEqual([]);
    const region = page.getByRole('region', { name: 'Write the report' });
    const expected = await region.locator('pre').textContent();
    const copy = region.getByRole('button', { name: 'Copy bug report template' });
    await copy.focus();
    await copy.press('Enter');
    await expect(region.getByRole('status')).toHaveText('Copied.');
    expect(await page.evaluate(() => Reflect.get(window, '__guideCopies'))).toEqual([expected]);
});

test('a denied copy selects the checklist for manual copying', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
        writeText: async () => { throw new Error('Clipboard permission denied'); }
    } }));
    await page.goto(guides.reviewChecklist.path);
    const region = page.getByRole('region', { name: 'The checklist' });
    await region.getByRole('button', { name: 'Copy review checklist' }).click();
    await expect(region.getByRole('status')).toContainText('copy it with your browser');
    await expect(region.locator('pre')).toBeFocused();
    expect(await page.evaluate(() => window.getSelection()?.toString())).toBe(await region.locator('pre').textContent());
});

for (const { guide, sample, expected } of [
    { guide: guides.aiReview, sample: 'Booking regression test brief', expected: 'Never send a real booking' },
    { guide: guides.aiTriage, sample: 'Claude Code polling command', expected: '/loop 5m' },
    { guide: guides.feedbackToPr, sample: 'Codex diagnosis prompt', expected: 'get_feedback' }
]) {
    test(`${guide.path} exposes the example and outline without client scripts`, async ({ browser, baseURL }) => {
        const page = await browser.newPage({ baseURL, javaScriptEnabled: false, viewport: { width: 375, height: 812 } });
        try {
            await page.goto(guides.index.path);
            await page.getByRole('main').getByRole('link', { name: guide.title, exact: true }).click();
            await expect(page.getByRole('heading', { level: 1 })).toHaveText(guide.title);
            const example = page.getByLabel(sample, { exact: true });
            await expect(example).toContainText(expected);
            expect(await example.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
            await expect(page.getByRole('navigation', { name: 'In this guide' }).getByRole('link')).toHaveCount(4);
            expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        } finally {
            await page.close();
        }
    });
}

test('sidebar privacy walkthrough shows both viewers and the published tests without client scripts', async ({ browser, baseURL }) => {
    const page = await browser.newPage({ baseURL, javaScriptEnabled: false, viewport: { width: 375, height: 812 } });
    try {
        await page.goto(guides.index.path);
        const main = page.getByRole('main');
        await main.getByRole('link', { name: guides.privateCommentCounts.title, exact: true }).click();
        await expect(page).toHaveURL(guides.privateCommentCounts.path);
        const counts = main.getByRole('table', { name: 'Open comments by view' });
        for (const [view, shared, visiblePrivate, total] of [['Unfiltered', '4', '2', '6'], ['Author', '4', '1', '5'], ['Reader', '4', '0', '4']] as const) {
            const row = counts.getByRole('row').filter({ has: page.getByRole('rowheader', { name: view }) });
            await expect(row.getByRole('cell')).toHaveText([shared, visiblePrivate, total]);
        }
        await expect(main.getByRole('link', { name: 'Read pull request 809' })).toHaveAttribute('href', `${brand.repository}/pull/809/files`);
        await expect(main.getByRole('link', { name: 'test project' })).toHaveAttribute('href', /sidebarActivity\.api\.spec\.ts#L139-L159$/);
        await expect(main.getByRole('link', { name: 'query test' })).toHaveAttribute('href', /sidebarActivity\.api\.spec\.ts#L161-L179$/);
        await expect(main.getByRole('link', { name: 'browser assertions' })).toHaveAttribute('href', /sidebar-projects\.spec\.ts#L66-L84$/);
        await expect(main).toContainText('516');
        await expect(main).toContainText('1 open comment');
        await expect(main).toContainText('Only an admin can change');
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    } finally {
        await page.close();
    }
});

test('the AI review connects the copy and staging workflows with their limits', async ({ page }) => {
    await page.goto(guides.aiReview.path);
    await page.getByRole('link', { name: 'suggest the verified wording' }).click();
    await expect(page.getByRole('main')).toContainText('temporary preview');
    await page.getByRole('link', { name: 'staging feedback workflow' }).click();
    await expect(page.getByRole('main')).toContainText('Sharing works in both directions');
    await page.getByRole('link', { name: 'booking flow test' }).click();
    await expect(page).toHaveURL(guides.aiReview.path);
});
