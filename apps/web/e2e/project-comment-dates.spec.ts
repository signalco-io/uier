import { expect, test } from '@playwright/test';
import { commentRowLink, commentRows, createProject, expectArchiveCount, hydrated, openCommentFilters, selectionBar, selectShownResults, selectThread, setProjectAccess, signIn, toggleArchive, uniqueEmail } from './support/app';
import { verifiedReviewHeaders } from './support/reviewVerification';
import { startReviewedSite } from './support/reviewedSite';

let site: Awaited<ReturnType<typeof startReviewedSite>>;
test.use({ timezoneId: 'UTC' });
test.beforeAll(async ({ baseURL }) => { site = await startReviewedSite(baseURL!); });
test.afterAll(async () => { await site.close(); });

test('date filters follow list, board, history and archive and limit bulk selection', async ({ page, request }) => {
    test.setTimeout(60_000);
    await signIn(page, uniqueEmail('dates'));
    const project = await createProject(page, { urls: [site.origin()] });
    await setProjectAccess(page, project, 'Anyone with the link');
    const headers = await verifiedReviewHeaders(request, project, site.origin());
    const endpoint = `/api/review/${project}/comments`;
    const threads = [];
    for (const [index, title] of ['Finished checkout', 'Finished pricing', 'Still open', 'Previously archived'].entries()) {
        const created = await request.post(endpoint, { headers, data: {
            path: `/${project}/pricing`, text: title, authorName: 'Reviewer', position: { type: 'page' }, kind: 'feedback'
        } });
        expect(created.status(), await created.text()).toBe(201);
        const thread = await created.json() as { id: string; number: number };
        threads.push(thread);
        const data = index < 2 ? { resolved: true } : index === 3 ? { archived: true } : undefined;
        if (data) {
            const updated = await request.patch(`${endpoint}/${thread.id}`, { headers, data });
            expect(updated.status(), await updated.text()).toBe(200);
        }
    }

    await page.goto(`/app/projects/${project}?view=list&status=all`);
    const filterButton = page.getByRole('button', { name: /^Filter ?\d*$/ });
    await hydrated(filterButton);
    await expect(commentRows(page)).toHaveCount(3);
    await selectThread(page, threads[2]!.number);
    await expect(selectionBar(page)).toBeVisible();
    let filters = await openCommentFilters(page);
    await filters.getByRole('combobox', { name: 'Date field' }).click();
    await page.getByRole('option', { name: 'Completed', exact: true }).click();
    await filters.getByRole('combobox', { name: 'Date range' }).click();
    await page.getByRole('option', { name: 'Last 7 days', exact: true }).click();
    await filters.getByRole('button', { name: 'Apply date filter' }).click();
    const chip = page.getByRole('button', { name: 'Completed: Last 7 days, clear filter', exact: true });
    await expect(chip).toBeVisible();
    await expect(page).toHaveURL(/dateField=completed.*dateRange=last-7/);
    await expect(selectionBar(page)).toHaveCount(0);
    const status = page.getByRole('group', { name: 'Status', exact: true });
    await expect(status.getByRole('button', { name: 'Active 0' })).toBeVisible();
    await expect(status.getByRole('button', { name: 'Done 2' })).toBeVisible();
    await expect(commentRows(page)).toHaveCount(2);
    await expectArchiveCount(page, 0);

    await page.getByRole('button', { name: 'Board', exact: true }).click();
    const done = page.getByRole('region', { name: 'Done comments', exact: true });
    await expect(done.getByRole('heading')).toHaveText('Done2');
    await expect(done.getByRole('listitem')).toHaveCount(2);
    await expect(chip).toBeVisible();
    await page.goBack();
    await expect(status.getByRole('button', { name: 'All 2' })).toBeVisible();

    filters = await openCommentFilters(page);
    await filters.getByRole('combobox', { name: 'Date range' }).click();
    await page.getByRole('option', { name: 'Custom range', exact: true }).click();
    const apply = filters.getByRole('button', { name: 'Apply date filter' });
    await expect(apply).toBeDisabled();
    await filters.getByLabel('Start date', { exact: true }).fill('2020-06-02');
    await filters.getByLabel('End date', { exact: true }).fill('2020-06-01');
    await expect(filters.getByText('End date must be on or after the start date.')).toBeVisible();
    await expect(apply).toBeDisabled();
    await filters.getByLabel('End date', { exact: true }).fill('2020-06-02');
    await apply.click();
    await expect(page).toHaveURL(/dateRange=custom.*dateFrom=2020-06-02.*dateTo=2020-06-02.*dateZone=UTC/);
    await expect(page.getByText('No comments match these filters.', { exact: true })).toBeVisible();
    await page.goBack();
    await expect(chip).toBeVisible();
    await expect(commentRows(page)).toHaveCount(2);
    await page.reload();
    await expect(chip).toBeVisible();
    await expect(commentRows(page)).toHaveCount(2);

    await selectShownResults(page);
    await expect(selectionBar(page).getByText('2 selected', { exact: true })).toBeVisible();
    await selectionBar(page).getByRole('button', { name: 'Archive selected', exact: true }).click();
    await expect(selectionBar(page).getByText('2 changed, 0 unchanged, 0 stale, 0 unavailable, 0 failed.', { exact: true })).toBeVisible();
    await expectArchiveCount(page, 2);
    await toggleArchive(page);
    await expect(chip).toBeVisible();
    await expect(status.getByRole('button', { name: 'All 2' })).toBeVisible();
    await expect(commentRows(page)).toHaveCount(2);
    await chip.click();
    await expect(chip).toHaveCount(0);
    await expect(status.getByRole('button', { name: 'All 3' })).toBeVisible();
    await expect(commentRowLink(page, threads[3]!.number)).toBeVisible();
});
