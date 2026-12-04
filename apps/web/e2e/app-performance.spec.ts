import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { commentRowLink, commentRows, createProject, hydrated, openBoardMove, inBackground, openComment, openCommentFilters, setProjectAccess, signIn, uniqueEmail } from './support/app';
import { verifiedReviewHeaders } from './support/reviewVerification';
import { startReviewedSite } from './support/reviewedSite';
import { animationsFinished, setThreadStatus, toolbar } from './support/toolbar';

let site: Awaited<ReturnType<typeof startReviewedSite>>;
test.beforeAll(async ({ baseURL }) => { site = await startReviewedSite(new URL(baseURL!).origin); });
test.afterAll(async () => { await site.close(); });

async function fixture(page: Page, request: APIRequestContext) {
    // These tests hold or fail the page's server actions and check the unread dot: no thread is read by being shown
    await inBackground(page);
    await signIn(page, uniqueEmail('responsive-app'));
    const project = await createProject(page, { urls: [site.origin()] });
    await setProjectAccess(page, project, 'Anyone with the link');
    const headers = await verifiedReviewHeaders(request, project, site.origin());
    const response = await request.post(`/api/review/${project}/comments`, { headers, data: {
        path: `/${project}/pricing`, text: 'Fast feedback', authorName: 'Performance reviewer', position: { type: 'page' }, kind: 'feedback'
    } });
    expect(response.status()).toBe(201);
    const comment = await response.json();
    return { project, comment, headers };
}

function gate() {
    let release!: () => void;
    const wait = new Promise<void>(resolve => { release = resolve; });
    return { wait, release };
}

test('comment filters work without server requests and survive history and reload', async ({ page, request }) => {
    const { project } = await fixture(page, request);
    await page.goto(`/app/projects/${project}`);
    await expect(commentRows(page)).toHaveCount(1);
    const requests: string[] = [];
    page.on('request', request => {
        if (new URL(request.url()).pathname === `/app/projects/${project}` && request.headers().rsc === '1'
            && !request.headers()['next-router-prefetch']) requests.push(request.url());
    });
    // A regression cannot silently pass on a fast local server: refuse every filter round trip.
    await page.route(`**/app/projects/${project}?*`, route => route.request().method() === 'GET' ? route.abort() : route.continue());
    await page.getByRole('button', { name: 'Done 0', exact: true }).click();
    await expect(page.getByText('Nothing done yet', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'All 1', exact: true }).click();
    await expect(commentRows(page)).toHaveCount(1);
    await page.getByRole('button', { name: 'Board', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Done comments', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'List', exact: true }).click();
    await expect(page.getByRole('button', { name: 'All 1', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.goBack();
    await expect(page.getByRole('button', { name: 'Board', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.goForward();
    await expect(page.getByRole('button', { name: 'List', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await (await openCommentFilters(page)).getByRole('combobox', { name: 'People', exact: true }).click();
    await page.getByRole('option', { name: 'Assigned to me', exact: true }).click();
    await expect(commentRows(page)).toHaveCount(0);
    expect(requests).toEqual([]);
    await page.unroute(`**/app/projects/${project}?*`);
    await page.reload();
    await expect(page.getByRole('button', { name: 'People: Assigned to me, clear filter', exact: true })).toBeVisible();
    await expect((await openCommentFilters(page)).getByRole('combobox', { name: 'People', exact: true })).toContainText('Assigned to me');
    await expect(commentRows(page)).toHaveCount(0);
});

test('the open thread and the filters follow clicks and Back while a write waits for the server', async ({ page, request }) => {
    const { project, comment, headers } = await fixture(page, request);
    const response = await request.post(`/api/review/${project}/comments`, { headers, data: {
        path: `/${project}/pricing`, text: 'Second thread', authorName: 'Performance reviewer', position: { type: 'page' }, kind: 'feedback'
    } });
    expect(response.status()).toBe(201);
    const second = await response.json() as { number: number };
    await page.goto(`/app/projects/${project}?view=board`);
    const column = (name: string) => page.getByRole('region', { name: `${name} comments`, exact: true });
    await expect(column('Open').getByRole('listitem')).toHaveCount(2);
    const pending = gate();
    let posts = 0;
    await page.route(`**/app/projects/${project}*`, async route => {
        if (route.request().method() === 'POST' && route.request().headers()['next-action']) {
            posts++;
            await pending.wait;
        }
        await route.continue();
    });
    // Short waits: the UI must not wait for the held write (it would only catch up once it is released)
    const now = { timeout: 2_000 };
    try {
        await openBoardMove(page, comment.number, column('Open'));
        await page.getByRole('menuitem', { name: 'Done', exact: true }).click();
        await expect(column('Done').getByRole('listitem')).toHaveCount(1);
        await expect.poll(() => posts).toBe(1);
        const thread = page.getByRole('article');
        await commentRowLink(page, second.number).click();
        await expect(thread).toContainText(`Comment #${second.number}`, now);
        await page.keyboard.press('Escape');
        await expect(thread).toBeHidden(now);
        await expect(page).not.toHaveURL(/[?&]comment=/, now);
        // Back closes a thread the board opened
        await commentRowLink(page, second.number).click();
        await expect(thread).toBeVisible(now);
        await page.goBack();
        await expect(thread).toBeHidden(now);
        await page.getByRole('button', { name: 'List', exact: true }).click();
        await page.getByRole('button', { name: 'Done 1', exact: true }).click(now);
        // The filter follows at once. Its count is 1 only until the server's Done window arrives: that window does not
        // have the thread while its write is held (the limitation in docs/optimistic-status.md), so a fast answer shows 0
        await expect(page.getByRole('button', { name: /^Done [01]$/ })).toHaveAttribute('aria-pressed', 'true', now);
        await page.goBack();
        await expect(page.getByRole('button', { name: 'Active 1', exact: true })).toHaveAttribute('aria-pressed', 'true', now);
        expect(posts).toBe(1);
    } finally { pending.release(); }
    await expect(page.getByRole('button', { name: 'Active 1', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('status, assignment, follow and read changes render before the server confirms and persist', async ({ page, request }) => {
    const { project, comment } = await fixture(page, request);
    await page.goto(`/app/projects/${project}?status=all`);
    const card = await openComment(page, comment.number);
    let pending = gate();
    let posts = 0;
    await page.route(`**/app/projects/${project}?*`, route => route.continue());
    await page.route(`**/app/projects/${project}*`, async route => {
        if (route.request().method() === 'POST' && route.request().headers()['next-action']) {
            posts++;
            await pending.wait;
        }
        await route.continue();
    });
    try {
        await card.getByRole('button', { name: 'Status: Open. Change status', exact: true }).click();
        await page.getByRole('menu', { name: /^Status:/ }).getByRole('menuitem', { name: 'Done', exact: true }).click();
        await expect(card.getByRole('button', { name: 'Status: Done. Change status', exact: true })).toBeVisible();
        // The status tabs update at once (behind the thread where it takes the whole width)
        await expect(page.getByRole('button', { name: 'Done 1', exact: true, includeHidden: true })).toBeAttached();
        await expect.poll(() => posts).toBe(1);
        pending.release();
        await expect(card.getByRole('button', { name: 'Status: Done. Change status', exact: true })).toBeEnabled();
        pending = gate();
        await card.getByRole('button', { name: 'Unassigned. Change assignee', exact: true }).click();
        await page.getByRole('menuitemcheckbox').first().click();
        await expect(card.getByRole('button', { name: 'Assigned to you. Change assignee', exact: true })).toBeVisible();
        pending.release();
        await expect(card.getByRole('button', { name: 'Assigned to you. Change assignee', exact: true })).toBeEnabled();
        await page.getByRole('menu', { name: /^Assigned to you/ }).getByRole('menuitem', { name: 'Done', exact: true }).click();
        pending = gate();
        await card.getByRole('button', { name: /^More actions/ }).click();
        await page.getByRole('menuitem', { name: 'Follow thread', exact: true }).click();
        // Follow is reflected in the menu while its write is still pending.
        pending.release();
        await expect(card.getByRole('button', { name: /^More actions/ })).toBeEnabled();
        await card.getByRole('button', { name: /^More actions/ }).click();
        await expect(page.getByRole('menuitem', { name: 'Unfollow thread', exact: true })).toBeVisible();
        // Wait for the opening animation before dismissing the menu.
        await animationsFinished(page.getByRole('menu'));
        await page.keyboard.press('Escape');
        pending = gate();
        await card.getByRole('button', { name: 'Unread. Mark as read', exact: true }).click();
        await expect(card.getByRole('button', { name: 'Unread. Mark as read', exact: true })).toHaveCount(0);
        pending.release();
        await expect(card.getByRole('button', { name: /^More actions/ })).toBeEnabled();
    } finally { pending.release(); }
    await page.unroute(`**/app/projects/${project}*`);
    await page.reload();
    await expect(card.getByRole('button', { name: 'Status: Done. Change status', exact: true })).toBeVisible();
    await expect(card.getByRole('button', { name: 'Assigned to you. Change assignee', exact: true })).toBeVisible();
    await expect(card.getByRole('button', { name: 'Unread. Mark as read', exact: true })).toHaveCount(0);
});

test('failed optimistic status changes restore the card and counts', async ({ page, request }) => {
    const { project, comment } = await fixture(page, request);
    await page.goto(`/app/projects/${project}?status=all`);
    const card = await openComment(page, comment.number);
    const pending = gate();
    await page.route(`**/app/projects/${project}*`, async route => {
        if (route.request().method() !== 'POST') return route.continue();
        await pending.wait;
        await route.abort('failed');
    });
    try {
        await card.getByRole('button', { name: 'Status: Open. Change status', exact: true }).click();
        await page.getByRole('menuitem', { name: 'Done', exact: true }).click();
        await expect(card.getByRole('button', { name: 'Status: Done. Change status', exact: true })).toBeVisible();
        pending.release();
        await expect(card.getByRole('button', { name: 'Status: Open. Change status', exact: true })).toBeEnabled();
        // The status tabs update at once (behind the thread where it takes the whole width)
        await expect(page.getByRole('button', { name: 'Active 1', exact: true, includeHidden: true })).toBeAttached();
        await expect(page.getByText('Could not save the change. Try again.', { exact: true })).toBeVisible();
    } finally { pending.release(); }
});

test('toolbar status changes appear during a delayed save and roll back on failure', async ({ page, request }) => {
    const { project } = await fixture(page, request);
    // Guests use the optimistic category menu; members use the confirmation-based custom workflow menu.
    await page.context().clearCookies();
    await page.goto(`${site.origin()}/${project}/guest?toolbar-code=${project}`);
    await expect(toolbar(page)).toBeVisible();
    await toolbar(page).getByRole('button', { name: 'Send feedback', exact: true }).click();
    const composer = page.getByRole('dialog', { name: 'Send feedback', exact: true });
    await composer.getByRole('textbox', { name: 'Your name', exact: true }).fill('Status reviewer');
    await composer.getByRole('textbox', { name: 'Feedback', exact: true }).fill('Guest status rollback');
    const created = page.waitForResponse(response => response.request().method() === 'POST'
        && new URL(response.url()).pathname === `/api/review/${project}/comments`);
    await composer.getByRole('button', { name: 'Send feedback', exact: true }).click();
    const comment = await (await created).json() as { id: string };
    await expect(composer).toBeHidden();
    await toolbar(page).getByRole('button', { name: /^Inbox/ }).click();
    const inbox = page.getByRole('complementary', { name: 'Comments', exact: true });
    await expect(inbox.getByRole('article')).toHaveCount(1);
    // Each save waits for its gate, then fails
    let pending = gate();
    await page.route(`**/api/review/${project}/comments/${comment.id}`, async route => {
        if (route.request().method() !== 'PATCH') return route.continue();
        await pending.wait;
        await route.fulfill({ status: 503, json: { error: 'unavailable', message: 'Try again.' } });
    });
    try {
        await setThreadStatus(page, inbox.getByRole('article'), 'Done');
        await expect(inbox.getByRole('article')).toHaveCount(0);
        pending.release();
        await expect(inbox.getByRole('article')).toHaveCount(1);
        const open = inbox.getByRole('button', { name: 'Status: Open. Change status', exact: true });
        await expect(open).toBeEnabled();

        // In progress from the status menu: also at once, and back on failure
        pending = gate();
        await setThreadStatus(page, inbox.getByRole('article'), 'In progress');
        await expect(open).toHaveCount(0);
        pending.release();
        await expect(open).toBeEnabled();
    } finally { pending.release(); }
});

test('mark all as read clears the rendered unread snapshot before confirmation', async ({ page, request }) => {
    const { project } = await fixture(page, request);
    await page.goto(`/app/projects/${project}`);
    // The row says it is unread, as does the count beside Mark all as read
    const unreadRow = page.getByRole('link', { name: /, unread$/ });
    await expect(unreadRow).toHaveCount(1);
    await expect(page.getByRole('button', { name: '1 unread, show only unread', exact: true })).toBeVisible();
    const pending = gate();
    await page.route(`**/app/projects/${project}*`, async route => {
        if (route.request().method() === 'POST') await pending.wait;
        await route.continue();
    });
    try {
        await page.getByRole('button', { name: 'Mark all as read', exact: true }).click();
        await expect(unreadRow).toHaveCount(0);
        await expect(page.getByText('1 unread', { exact: true })).toHaveCount(0);
        pending.release();
        await expect(page.getByText('1 thread marked as read.', { exact: true })).toBeVisible();
        await page.reload();
        await expect(unreadRow).toHaveCount(0);
    } finally { pending.release(); }
});

test('confirmed bulk reads survive a delayed stale page after the success toast', async ({ page, request }) => {
    const { project } = await fixture(page, request);
    let headers: Record<string, string> = {};
    for (let index = 0; index < 25; index++) {
        if (index % 10 === 0) headers = await verifiedReviewHeaders(request, project, site.origin());
        const response = await request.post(`/api/review/${project}/comments`, { headers, data: {
            path: `/${project}/pricing`, text: `Bulk read extra ${index}`, authorName: 'Bulk reviewer', position: { type: 'page' }, kind: 'feedback'
        } });
        expect(response.status()).toBe(201);
    }
    await page.goto(`/app/projects/${project}?view=board`);
    const column = page.getByRole('region', { name: 'Open comments', exact: true });
    const window = column.locator('[data-comment-window]');
    await expect(window).toHaveAttribute('data-loaded-count', '25');
    await window.evaluate(element => element.lastElementChild?.scrollIntoView({ block: 'end' }));
    await expect(window).toHaveAttribute('data-loaded-count', '26');
    const snapshot = await page.request.post(`/api/projects/${project}/comments/pages`, { data: { params: { view: 'board', status: 'active' }, depths: { open: 2 } } });
    expect(snapshot.ok()).toBe(true);
    const stale = await snapshot.json();
    for (const comment of stale.comments) comment.title = 'Stale page response applied';
    const mutation = gate(), reads = gate();
    await page.route(`**/api/projects/${project}/comments/pages`, async route => {
        await reads.wait;
        await route.fulfill({ json: stale });
    });
    await page.route(`**/app/projects/${project}*`, async route => {
        if (route.request().method() === 'POST' && route.request().headers()['next-action']) await mutation.wait;
        await route.continue();
    });
    const unreadRows = page.getByRole('link', { name: /, unread$/ });
    try {
        await page.getByRole('button', { name: 'Mark all as read', exact: true }).click();
        await expect(unreadRows).toHaveCount(0);
        mutation.release();
        await expect(page.getByText('26 threads marked as read.', { exact: true })).toBeVisible();
        await expect(unreadRows).toHaveCount(0);
        reads.release();
        // This title proves the stale response rendered; the read cursor must still win.
        await expect(column.getByRole('link').first()).toContainText('Stale page response applied');
        await expect(unreadRows).toHaveCount(0);
        await expect(page.getByRole('button', { name: '26 unread, show only unread', exact: true })).toHaveCount(0);
    } finally { mutation.release(); reads.release(); }
    await page.unroute(`**/api/projects/${project}/comments/pages`);
    await page.unroute(`**/app/projects/${project}*`);
    await page.reload();
    await expect(unreadRows).toHaveCount(0);
});

test('confirmed status survives stale detail and yields to newer server changes', async ({ page, request }) => {
    const { project, comment, headers } = await fixture(page, request);
    await page.goto(`/app/projects/${project}?status=all&view=list`);
    const card = await openComment(page, comment.number);
    const detailUrl = `**/api/projects/${project}/comments/${comment.id}`;
    const response = await page.request.get(`/api/projects/${project}/comments/${comment.id}`);
    expect(response.ok()).toBe(true);
    const stale = await response.json();
    stale.title = 'Stale detail response applied';
    const reads = gate();
    await page.route(detailUrl, async route => {
        await reads.wait;
        await route.fulfill({ json: stale });
    });
    try {
        await card.getByRole('button', { name: 'Status: Open. Change status', exact: true }).click();
        await page.getByRole('menuitem', { name: 'Done', exact: true }).click();
        await expect(card.getByRole('button', { name: 'Status: Done. Change status', exact: true })).toBeEnabled();
        reads.release();
        await expect(card.getByRole('heading', { name: 'Stale detail response applied', exact: true })).toBeVisible();
        await expect(card.getByRole('button', { name: 'Status: Done. Change status', exact: true })).toBeEnabled();
        await expect(page.getByRole('button', { name: 'Done 1', exact: true, includeHidden: true })).toBeAttached();
    } finally { reads.release(); }
    await page.unroute(detailUrl);
    // Another reviewer changes the same field before the first saved detail arrives. A snapshot
    // at or beyond our receipt must release the overlay even though its value differs from ours.
    const reopened = await request.patch(`/api/review/${project}/comments/${comment.id}`, { headers, data: { resolved: false } });
    expect(reopened.ok()).toBe(true);
    await card.getByRole('button', { name: /^More actions/ }).click();
    await page.getByRole('menuitem', { name: /^(Follow|Unfollow) thread$/ }).click();
    await expect(card.getByRole('button', { name: 'Status: Open. Change status', exact: true })).toBeEnabled();
    await page.reload();
    await expect(card.getByRole('button', { name: 'Status: Open. Change status', exact: true })).toBeEnabled();
});

test('the unread count toggles Only unread and stays while it is on (uier #193)', async ({ page, request }) => {
    const { project } = await fixture(page, request);
    await page.goto(`/app/projects/${project}`);
    const count = page.getByRole('button', { name: '1 unread, show only unread', exact: true });
    await expect(count).toHaveAttribute('aria-pressed', 'false');
    await count.click();
    await expect(count).toHaveAttribute('aria-pressed', 'true');
    await expect(page).toHaveURL(/[?&]unread=true/);
    await expect(page.getByRole('button', { name: 'Only unread, clear filter', exact: true })).toBeVisible();
    // With nothing unread left it stays, pressed, so the filter can be turned off where it was turned on
    await page.getByRole('button', { name: 'Mark all as read', exact: true }).click();
    const none = page.getByRole('button', { name: '0 unread, show only unread', exact: true });
    await expect(none).toHaveAttribute('aria-pressed', 'true');
    await none.focus();
    await page.keyboard.press('Enter');
    await expect(page).not.toHaveURL(/[?&]unread=/);
    await expect(page.getByRole('button', { name: /unread, show only unread$/ })).toHaveCount(0);
    await expect(commentRows(page)).toHaveCount(1);
});

test('new feedback appears and the composer closes while submission waits for the server', async ({ page, request }) => {
    const { project } = await fixture(page, request);
    await page.goto(`/app/review/${project}?url=${encodeURIComponent(`${site.origin()}/${project}/pricing`)}`);
    await expect(toolbar(page)).toBeVisible();
    const pending = gate();
    await page.route(`**/api/review/${project}/comments`, async route => {
        if (route.request().method() === 'POST') await pending.wait;
        await route.continue();
    });
    try {
        await toolbar(page).getByRole('button', { name: 'Send feedback', exact: true }).click();
        const composer = page.getByRole('dialog', { name: 'Send feedback', exact: true });
        await composer.getByRole('textbox', { name: 'Feedback', exact: true }).fill('Posted in the background');
        await composer.getByRole('button', { name: 'Send feedback', exact: true }).click();
        await expect(composer).toBeHidden();
        await toolbar(page).getByRole('button', { name: /^Inbox/ }).click();
        const inbox = page.getByRole('complementary', { name: 'Comments', exact: true });
        await expect(inbox.getByText('Posted in the background', { exact: true })).toBeVisible();
        pending.release();
        await expect(page.getByRole('status').filter({ hasText: 'Feedback sent' })).toBeAttached();
        await page.reload();
        if (await toolbar(page).getByRole('button', { name: /^Inbox/ }).getAttribute('aria-expanded') !== 'true')
            await toolbar(page).getByRole('button', { name: /^Inbox/ }).click();
        await expect(inbox.getByText('Posted in the background', { exact: true })).toBeVisible();
    } finally { pending.release(); }
});

test('a settings section link shows no spinner and nothing moves while the section loads', async ({ page }) => {
    await signIn(page, uniqueEmail('pending-link'));
    const project = await createProject(page, { urls: ['pending.example.com'] });
    await page.goto(`/app/projects/${project}/settings`);
    const sections = page.getByRole('navigation', { name: 'Project settings' });
    await hydrated(sections);
    const link = sections.getByRole('link', { name: 'Integrations' });
    // Where the label is, relative to the link
    const layout = () => link.evaluate(a => {
        const range = document.createRange();
        range.selectNodeContents(a.firstChild!);
        const box = a.getBoundingClientRect(), label = range.getBoundingClientRect();
        return { label: [label.left - box.left, label.top - box.top], width: box.width };
    });
    const before = await layout();
    const pending = gate();
    await page.route(`**/app/projects/${project}/settings/integrations*`, async route => {
        await pending.wait;
        await route.continue().catch(() => undefined);
    });
    try {
        await link.click();
        await expect(sections.locator('[data-slot="spinner"]')).toHaveCount(0);
        expect(await layout()).toEqual(before);
        pending.release();
        await expect(link).toHaveAttribute('aria-current', 'page');
    } finally { pending.release(); }
});

test('the project tabs line up with the page content, evenly spaced, with no spinner', async ({ page }) => {
    await signIn(page, uniqueEmail('project-tabs'));
    const project = await createProject(page, { urls: ['tabs.example.com'] });
    await page.goto(`/app/projects/${project}`);
    const tabs = page.getByRole('navigation', { name: 'Project' });
    await hydrated(tabs);
    await expect(tabs.locator('[data-slot="spinner"]')).toHaveCount(0);
    const edges = await tabs.evaluate(nav => [...nav.querySelectorAll('a')].map(a => {
        const range = document.createRange();
        range.selectNodeContents(a);
        const box = a.getBoundingClientRect(), label = range.getBoundingClientRect();
        return { left: box.left, right: box.right, labelLeft: label.left, labelRight: label.right, navLeft: nav.getBoundingClientRect().left };
    }));
    // The first label starts at the content edge, and each tab's underline is exactly its label
    const [first] = edges;
    expect(first && Math.round(first.labelLeft - first.navLeft)).toBe(0);
    for (const tab of edges) {
        expect(Math.round(tab.labelLeft - tab.left)).toBe(0);
        expect(Math.round(tab.right - tab.labelRight)).toBe(0);
    }
    const gaps = edges.slice(1).map((tab, i) => Math.round(tab.left - edges[i]!.right));
    expect(new Set(gaps).size).toBe(1);
});

test('one underline slides between the project tabs and Settings, and the card shows the open count in the pin', async ({ page, request }) => {
    const { project } = await fixture(page, request);
    // The card's pin holds the open count, named in words (uier #430)
    await page.goto('/app/projects');
    await expect(page.getByRole('list', { name: 'Active projects' }).getByRole('img', { name: '1 open comment', exact: true })).toHaveText('1');

    await page.goto(`/app/projects/${project}`);
    const row = page.locator('[data-sticky-tabs]');
    const tabs = page.getByRole('navigation', { name: 'Project' });
    await hydrated(tabs);
    const indicator = row.locator('[data-slot="tab-indicator"]');
    // Under the current tab, which hides its own underline (uier #427)
    const under = async (name: string) => {
        const tab = row.getByRole('link', { name, exact: true });
        await expect(tab).toHaveAttribute('aria-current', 'page');
        await expect(tab).toHaveCSS('border-bottom-color', 'rgba(0, 0, 0, 0)');
        await expect.poll(async () => {
            const [a, b] = await Promise.all([tab.boundingBox(), indicator.boundingBox()]);
            return a && b && [Math.round(b.x - a.x), Math.round(b.width - a.width), Math.round(a.y + a.height - b.y - b.height)];
        }).toEqual([0, 0, 0]);
    };
    await under('Comments');
    await tabs.getByRole('link', { name: 'Page checks', exact: true }).click();
    await expect(indicator).toHaveCSS('transition-property', /translate/);
    await under('Page checks');
    await row.getByRole('link', { name: 'Settings', exact: true }).click();
    await under('Settings');

    // Reduced motion: it moves without sliding
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await tabs.getByRole('link', { name: 'Comments', exact: true }).click();
    await under('Comments');
    await expect(indicator).toHaveCSS('transition-duration', '0s');
});

test('Active and Done switch the projects list at once, with no spinner or space for one', async ({ page }) => {
    await signIn(page, uniqueEmail('project-status'));
    await createProject(page, { urls: ['ongoing.example.com'], name: 'Ongoing site' });
    await createProject(page, { urls: ['finished.example.com'], name: 'Finished site' });
    await page.goto('/app/projects');
    const active = page.getByRole('list', { name: 'Active projects' });
    const done = page.getByRole('list', { name: 'Done projects' });
    await active.getByRole('button', { name: 'More actions for Finished site' }).click();
    await page.getByRole('menuitem', { name: 'Mark as done' }).click();
    await expect(active.getByRole('listitem')).toHaveCount(1);
    const tabs = page.getByRole('navigation', { name: 'Project status' });
    const activeTab = tabs.getByRole('link', { name: 'Active 1', exact: true });
    const doneTab = tabs.getByRole('link', { name: 'Done 1', exact: true });
    await hydrated(tabs);
    // No spinner, and no space kept for one: the label and count sit in the middle of their tab
    const insets = () => doneTab.evaluate(a => {
        const range = document.createRange();
        range.selectNodeContents(a);
        const box = a.getBoundingClientRect(), content = range.getBoundingClientRect();
        return [Math.round(content.left - box.left), Math.round(box.right - content.right)];
    });
    await expect(tabs.locator('[data-slot="spinner"]')).toHaveCount(0);
    const [left, right] = await insets();
    expect(right).toBe(left);

    const requests: string[] = [];
    page.on('request', request => {
        if (new URL(request.url()).pathname === '/app/projects' && request.method() === 'GET' && !request.headers()['next-router-prefetch']) requests.push(request.url());
    });
    // A regression cannot silently pass on a fast local server: refuse every round trip for the list
    await page.route('**/app/projects?*', route => route.request().method() === 'GET' ? route.abort() : route.continue());
    await doneTab.click();
    await expect(done.getByRole('link', { name: 'Finished site' })).toBeVisible();
    await expect(active).toBeHidden();
    await expect(doneTab).toHaveAttribute('aria-current', 'page');
    await expect(activeTab).not.toHaveAttribute('aria-current');
    await expect(page).toHaveURL(url => url.pathname === '/app/projects' && url.searchParams.get('status') === 'done');
    await expect(tabs.locator('[data-slot="spinner"]')).toHaveCount(0);
    expect(await insets()).toEqual([left, right]);
    // The keyboard switches back
    await activeTab.focus();
    await page.keyboard.press('Enter');
    await expect(active.getByRole('link', { name: 'Ongoing site' })).toBeVisible();
    await expect(done).toBeHidden();
    await expect(activeTab).toHaveAttribute('aria-current', 'page');
    await expect(page).toHaveURL(url => url.pathname === '/app/projects' && !url.searchParams.has('status'));
    await page.goBack();
    await expect(doneTab).toHaveAttribute('aria-current', 'page');
    await expect(done.getByRole('link', { name: 'Finished site' })).toBeVisible();
    await page.goForward();
    await expect(activeTab).toHaveAttribute('aria-current', 'page');
    await expect(active.getByRole('link', { name: 'Ongoing site' })).toBeVisible();
    await page.goBack();
    await expect(doneTab).toHaveAttribute('aria-current', 'page');
    expect(requests).toEqual([]);
    await page.unroute('**/app/projects?*');

    // A reload keeps the tab, and a done project reopens from it as before
    await page.reload();
    await expect(doneTab).toHaveAttribute('aria-current', 'page');
    await done.getByRole('button', { name: 'More actions for Finished site' }).click();
    await page.getByRole('menuitem', { name: 'Reopen' }).click();
    await expect(page.getByText('No done projects', { exact: true })).toBeVisible();
    await expect(tabs.getByRole('link', { name: 'Done 0', exact: true })).toHaveAttribute('aria-current', 'page');
    await tabs.getByRole('link', { name: 'Active 2', exact: true }).click();
    await expect(active.getByRole('listitem')).toHaveCount(2);
});
