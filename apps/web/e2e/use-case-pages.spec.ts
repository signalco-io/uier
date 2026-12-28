import { expect, test } from '@playwright/test';
import { brand } from '@uier/brand';
import { useCases } from '../src/lib/useCases';
import { assertAccessibility } from './accessibility';

const pages = [
    {
        ...useCases.stagingFeedback,
        heading: 'Collect feedback on a staging website',
        sections: ['Decide which sites share comments', 'Open the right preview', 'Check the same path after release', 'Report the result where it started']
    },
    {
        ...useCases.copyReview,
        heading: 'Review website copy in context',
        sections: ['Show the shorter version in place', 'Check one sentence before publishing', 'Give the editor an exact replacement', 'Publish from your own editor', 'Read the published sentence again']
    },
    {
        ...useCases.clientFeedback,
        heading: 'Collect client feedback on the live site',
        sections: ['A comment everyone can find', 'One agency, two client sites', 'Choose who takes part', 'One round, from brief to handoff', 'Send the context the review needs', 'Check the result, then close the round']
    },
    {
        ...useCases.bugReporting,
        heading: 'Report website bugs with the context to reproduce them',
        sections: ['A booking bug, ready to hand off', 'Add evidence you chose to send', 'Give the fix a next owner', 'Keep private details out of the report', 'Check the result with the reporter']
    },
    {
        ...useCases.userAcceptanceTesting,
        heading: 'Run a manual acceptance review on the live site',
        sections: ['Agree what this round should prove', 'Review one environment at a time', 'Record findings and gaps', 'Keep the fix and its review distinct', 'Hand off what remains']
    }
];

for (const useCase of pages) {
    test(`${useCase.path} explains a distinct review with useful next steps`, async ({ page }) => {
        expect((await page.goto(useCase.path))?.status()).toBe(200);
        await expect(page).toHaveTitle(`${useCase.title} · ${brand.name}`);
        const main = page.getByRole('main');
        await expect(main.getByRole('heading', { level: 1 })).toHaveText(useCase.heading);
        for (const name of useCase.sections)
            await expect(main.getByRole('region', { name, exact: true })).toBeVisible();
        await expect(main.getByRole('link', { name: 'Create a project', exact: true })).toHaveAttribute('href', '/app');
        await expect(main.getByRole('link', { name: 'privacy policy', exact: true })).toHaveAttribute('href', '/legal/privacy-policy');
        await expect(main).toContainText('off by default');
        await expect(main).toContainText('override');
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });

    test(`${useCase.path} is accessible in light and dark`, async ({ page }) => {
        await assertAccessibility(page, useCase.path);
        await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
        await assertAccessibility(page, useCase.path);
        await expect(page.locator('html')).toHaveClass(/dark/);
    });
}

test('the agency example separates client access and links to the reusable brief', async ({ page }) => {
    await page.goto(useCases.clientFeedback.path);
    const agency = page.getByRole('region', { name: 'One agency, two client sites' });
    await expect(agency).toContainText('Invited people on both projects');
    await expect(agency).toContainText('Leo cannot open the restaurant review');
    await expect(agency).toContainText('Mia to check the hours and Leo to check the deadline');
    await expect(agency).toContainText('a client label does not grant access');
    await page.getByRole('link', { name: 'example review brief' }).click();
    await expect(page).toHaveURL('/guides/client-website-reviews#agree-a-review-brief');
    await expect(page.getByRole('region', { name: 'Agree a review brief' })).toBeVisible();
});

test('a client review distinguishes guest access and a checked fix from release approval', async ({ page }) => {
    await page.goto(useCases.clientFeedback.path);
    const access = page.getByRole('region', { name: 'Choose who takes part' });
    await expect(access).toContainText('if the site already runs the uier script');
    await expect(access).toContainText('Anyone who can open that review can read its shared threads');
    await expect(access).toContainText('Only its author and workspace admins');
    await expect(access).toContainText('sign in to uier');
    await expect(access).toContainText('Guests and mobile reviewers need the script');
    await expect(access.getByRole('link', { name: 'desktop browser extension' })).toHaveAttribute('href', '/browser-extension#script-or-extension');
    const handoff = page.getByRole('region', { name: 'Check the result, then close the round' });
    await expect(handoff).toContainText('same visitor identity');
    await expect(handoff).toContainText('Confirming one fix does not approve a release');
    await handoff.getByRole('link', { name: 'manual acceptance-review workflow' }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(useCases.userAcceptanceTesting.path);
    await expect(page.getByRole('table')).toContainText('Not checked: the reviewer ran out of time');
});

test('bug reporting distinguishes chosen clips from automatic diagnostics', async ({ page }) => {
    await page.goto(useCases.bugReporting.path);
    const report = page.getByRole('region', { name: 'A booking bug, ready to hand off' });
    for (const label of ['Expected', 'Actual', 'Steps', 'Environment', 'Evidence', 'Screenshot', 'What to record'])
        await expect(report.getByText(label, { exact: true })).toBeVisible();
    await expect(report).toContainText('the button and the shaded area');
    await expect(report).toContainText('Open it, close it and tap the button');
    await expect(report.getByRole('link', { name: 'bug report generator' })).toHaveAttribute('href', '/guides/website-bug-report-template#tool');
    const evidence = page.getByRole('region', { name: 'Add evidence you chose to send' });
    await expect(evidence).toContainText('60 seconds and 25 MiB');
    await expect(evidence).toContainText('A full page load ends the recording');
    await expect(evidence).toContainText('in a reply on the same thread');
    await expect(evidence).toContainText('no automatic session replay, console-log capture or network-traffic recording');
    await expect(page.getByRole('region', { name: 'Keep private details out of the report' })).toContainText('Video redaction is not available');
    await evidence.getByRole('link', { name: 'compare bug reports in uier and Marker.io' }).click();
    await expect(page).toHaveURL('/compare/marker-io');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('uier vs Marker.io');
});

test.describe('copy review without page scripts', () => {
    test.use({ javaScriptEnabled: false });

    test('the general checklist links directly to four checks for a sentence', async ({ page }) => {
        await page.goto('/guides/website-review-checklist');
        const checks = page.getByRole('region', { name: 'Work through the page' });
        await checks.getByRole('link', { name: 'review a sentence with a client' }).click();
        await expect(page).toHaveURL('/use-cases/website-copy-review#check-one-sentence');
        await expect(page).toHaveTitle('Website copy review and editing suggestions · uier');
        const review = page.getByRole('region', { name: 'Check one sentence before publishing' });
        await expect(review).toBeInViewport();
        await expect(review.getByRole('listitem')).toContainText([
            'replace “every night” with “Tuesday to Sunday”', 'Original and Proposed on a phone',
            'the exact sentence, its replacement and who confirmed the hours', 'reload at the same width and check each language'
        ]);
        const editor = page.getByRole('region', { name: 'Give the editor an exact replacement' });
        await expect(editor).toContainText('access to Text rewrites');
        await expect(editor).toContainText('to Anthropic');
        await expect(page.getByRole('region', { name: 'Publish from your own editor' })).toContainText('temporary preview');
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
});

test('a client wording change leads to a copy preview and a visual editing comparison', async ({ page }) => {
    await page.goto(useCases.clientFeedback.path);
    const example = page.getByRole('region', { name: 'A comment everyone can find' });
    await example.getByRole('link', { name: 'preview the new wording on the page' }).click();
    await expect(page).toHaveURL(useCases.copyReview.path);
    const publish = page.getByRole('region', { name: 'Publish from your own editor' });
    await publish.getByRole('link', { name: 'Compare visual edits in uier and ruttl' }).click();
    await expect(page).toHaveURL('/compare/ruttl');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('uier vs ruttl');
});

test('the canonical annotation page connects the bug and manual acceptance journeys', async ({ page }) => {
    await page.goto('/features/pinned-comments');
    const workflows = page.getByRole('region', { name: 'Put the annotation to work' });
    await workflows.getByRole('link', { name: 'Website bug reporting' }).click();
    await expect(page).toHaveURL(useCases.bugReporting.path);
    await page.getByRole('region', { name: 'Check the result with the reporter' }).getByRole('link', { name: 'manual acceptance review' }).click();
    await expect(page).toHaveURL(useCases.userAcceptanceTesting.path);
    await expect(page.getByRole('region', { name: 'Keep the fix and its review distinct' })).toContainText('Fix verification is off by default');
    await expect(page.getByRole('region', { name: 'Hand off what remains' })).toContainText('Confirming one fix does not approve the whole release');
});
