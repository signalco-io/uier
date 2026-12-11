import { enableProjectVerification } from './support/app';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { startReviewedSite } from './support/reviewedSite';
import { createProject, signIn, uniqueEmail } from './support/app';
import { animationsFinished, commentBubble, openThread, threadOptions, toolbar } from './support/toolbar';
import { expectNoAxeViolations } from './accessibility';

let site: Awaited<ReturnType<typeof startReviewedSite>>;
test.beforeAll(async ({ baseURL }) => { site = await startReviewedSite(baseURL!); });
test.afterAll(async () => { await site.close(); });

/** A member's new thread on the project's site, open in its popover */
async function memberThread(page: Page) {
    await signIn(page, uniqueEmail('popover'));
    const projectId = await createProject(page, { urls: [site.origin()] });
    await enableProjectVerification(page, projectId);
    await page.goto(`/app/review/${projectId}?url=${encodeURIComponent(`${site.origin()}/${projectId}/pricing`)}`);
    await page.getByRole('button', { name: 'Add comment', exact: true }).click();
    const heading = (await page.getByRole('heading', { level: 1 }).boundingBox())!;
    await page.mouse.click(heading.x + 20, heading.y + heading.height / 2);
    const composer = page.getByRole('textbox', { name: 'Comment', exact: true });
    await composer.fill('The plan names are hard to tell apart.');
    await composer.press('Enter');
    await expect(commentBubble(page, 1, 1)).toBeVisible();
    const thread = openThread(page);
    await expect(thread.getByRole('textbox', { name: 'Reply', exact: true })).toBeFocused();
    return thread;
}

/** The visible name an icon button shows (its tooltip, in the toolbar's shadow root) */
const tooltip = (page: Page, text: string) => page.locator('[data-uier-tooltip]').filter({ hasText: new RegExp(`^${text}$`) });

test('a new thread shows its comment and reply box; triage and email controls are in Thread options', async ({ page }) => {
    const thread = await memberThread(page);
    await expect(thread).toContainText('The plan names are hard to tell apart.');
    // Not in the thread itself any more
    for (const name of [/Change priority/, /Change assignee/, /^Request verification$/, /follow thread$/i, /project emails$/, /^Copy issue$/, /^Copy link$/])
        await expect(thread.getByRole('button', { name })).toHaveCount(0);
    await expect(thread).not.toContainText('Priority: Normal');
    // The header: the status menu, number, then Thread options (no separate Mark as done; Copy is in Thread options, uier #528)
    for (const name of ['Status: Open. Change status', 'Thread options'])
        await expect(thread.getByRole('button', { name, exact: true })).toBeVisible();
    await expect(thread.getByRole('button', { name: 'Copy', exact: true })).toHaveCount(0);
    // A member opens the thread in the app from its number (uier #531), in a new tab
    const number = thread.getByRole('link', { name: /^Comment #\d+$/ });
    // In a span, as a guest's number is, so the header's anchors are the same for every reviewer
    expect(await number.evaluate(element => element.parentElement?.tagName)).toBe('SPAN');
    await expect(number).toHaveAttribute('href', /\/app\/projects\/[^/?]+\?comment=comment_/);
    await expect(number).toHaveAttribute('target', '_blank');
    // The first message's author has their avatar, as a reply's does (uier #530)
    await expect(thread.locator('[data-uier-thread-author]').getByRole('img', { name: /\(you\)$/ })).toBeVisible();
    await expect(thread.getByRole('button', { name: /^(Mark as done|Reopen)$/ })).toHaveCount(0);

    // The status menu: every status, as in the app, the current one pressed and focused
    await thread.getByRole('button', { name: 'Status: Open. Change status', exact: true }).click();
    const statusMenu = page.getByRole('dialog', { name: 'Status', exact: true });
    await expect(statusMenu.getByRole('button')).toHaveText(['Open', 'In progress', 'Ready to verify', 'Done']);
    await expect(statusMenu.getByRole('button', { name: 'Open', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(statusMenu.getByRole('button', { name: 'Open', exact: true })).toBeFocused();
    await animationsFinished(statusMenu);
    await expectNoAxeViolations(page);
    await page.keyboard.press('Escape');
    await expect(statusMenu).toBeHidden();
    await expect(thread.getByRole('button', { name: 'Status: Open. Change status', exact: true })).toBeFocused();

    const options = await threadOptions(page, thread);
    for (const name of ['Unassigned. Change assignee', 'Priority: Normal. Change priority', 'Request verification', 'Unfollow thread', 'Mute project emails'])
        await expect(options.getByRole('button', { name, exact: true })).toBeVisible();
    // The thread in the app, for members (uier #445), in a new tab like Options → View project
    const openInApp = options.getByRole('link', { name: 'Open in app', exact: true });
    await expect(openInApp).toHaveAttribute('href', /\/app\/projects\/[^/?]+\?comment=comment_/);
    await expect(openInApp).toHaveAttribute('target', '_blank');
    await animationsFinished(options);
    await expectNoAxeViolations(page);
    await page.keyboard.press('Escape');
    await expect(options).toBeHidden();
    await expect(thread.getByRole('button', { name: 'Thread options', exact: true })).toBeFocused();

    // Copy issue and Copy link are in Thread options too, each saying what it copies (uier #528)
    const copy = await threadOptions(page, thread);
    await expect(copy.getByRole('button', { name: /^Copy issue/ })).toContainText('for an issue or a coding tool');
    await expect(copy.getByRole('button', { name: /^Copy link/ })).toContainText('Opens this page at the thread');
});

test('on a phone the header\'s actions never cover the status, and Thread options scrolls on a short screen (uier #470)', async ({ browser, baseURL }, testInfo) => {
    test.skip(Boolean(testInfo.project.use.hasTouch), 'Sets its own touch viewports');
    const context = await browser.newContext({ baseURL, viewport: { width: 320, height: 640 }, hasTouch: true });
    try {
        const page = await context.newPage();
        const thread = await memberThread(page);
        await thread.getByRole('button', { name: 'Status: Open. Change status', exact: true }).tap();
        await page.getByRole('dialog', { name: 'Status', exact: true }).getByRole('button', { name: 'In progress', exact: true }).tap();
        const status = thread.getByRole('button', { name: 'Status: In progress. Change status', exact: true });
        await expect(status).toBeVisible();
        // Every control stays on screen, and every point of the status (its right end too) is the status: the actions wrap instead of covering it
        for (const name of ['Add reaction', 'Thread options'])
            await expect(thread.getByRole('button', { name, exact: true })).toBeInViewport();
        // The member number link (uier #531) is a 44 × 44 px target of its own, beside the status, not over it
        const [numberBox, statusBox] = await Promise.all([thread.getByRole('link', { name: /^Comment #\d+$/ }).boundingBox(), status.boundingBox()]);
        expect(numberBox!.width).toBeGreaterThanOrEqual(44);
        expect(numberBox!.height).toBeGreaterThanOrEqual(44);
        expect(numberBox!.x >= statusBox!.x + statusBox!.width || numberBox!.y >= statusBox!.y + statusBox!.height).toBe(true);
        const hits = await status.evaluate(element => {
            const box = element.getBoundingClientRect();
            const root = element.getRootNode() as Document | ShadowRoot;
            return [box.left + 2, box.left + box.width / 2, box.right - 2].map(x => element.contains(root.elementFromPoint(x, box.top + box.height / 2)));
        });
        expect(hits).toEqual([true, true, true]);
        const box = (await status.boundingBox())!;
        await status.tap({ position: { x: box.width - 4, y: box.height / 2 } });
        const statusMenu = page.getByRole('dialog', { name: 'Status', exact: true });
        await expect(statusMenu).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(statusMenu).toBeHidden();

        // A short landscape phone: the menu fits the window and scrolls, so Delete (last) is reachable by touch and keyboard
        await page.setViewportSize({ width: 480, height: 320 });
        await thread.getByRole('button', { name: 'Thread options', exact: true }).tap();
        const options = page.getByRole('dialog', { name: 'Thread options', exact: true });
        await expect(options).toBeVisible();
        await animationsFinished(options);
        const menu = (await options.boundingBox())!;
        expect(menu.y).toBeGreaterThanOrEqual(0);
        expect(menu.y + menu.height).toBeLessThanOrEqual(320);
        const remove = options.getByRole('button', { name: 'Delete…', exact: true });
        await page.keyboard.press('End');
        await expect(remove).toBeFocused();
        await expect(remove).toBeInViewport({ ratio: 1 });
        await remove.tap();
        await expect(options.getByRole('button', { name: 'Delete', exact: true })).toBeInViewport({ ratio: 1 });
    } finally { await context.close(); }
});

test('the toolbar\'s icon buttons show their names on hover and keyboard focus', async ({ page }, testInfo) => {
    test.skip(Boolean(testInfo.project.use.hasTouch), 'A tap acts; there is no hover');
    const thread = await memberThread(page);
    await thread.getByRole('button', { name: 'Thread options', exact: true }).hover();
    await expect(tooltip(page, 'Thread options')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(openThread(page)).toBeHidden();
    // Keyboard focus shows it at once, above the pill (the pill's buttons are one tab stop: the arrows move between them)
    const add = toolbar(page).getByRole('button', { name: 'Add comment', exact: true });
    await add.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowLeft');
    await expect(add).toBeFocused();
    // The name, then its shortcut (C)
    const name = page.locator('[data-uier-tooltip]').filter({ hasText: /^Add comment/ });
    await expect(name).toBeVisible();
    const box = (await name.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual((await add.boundingBox())!.y);
    await page.keyboard.press('Tab');
    await expect(name).toBeHidden();
    await toolbar(page).getByRole('button', { name: /^Inbox/ }).hover();
    await expect(tooltip(page, 'Inbox')).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('toolbar-tooltip.png') });
});

test('a pin shows its thread\'s status but Open, in its dot and its name (uier #364)', async ({ page }) => {
    const thread = await memberThread(page);
    const pin = commentBubble(page, 1, 1);
    await expect(pin.locator('[data-uier-pin-status]')).toHaveCount(0);

    await thread.getByRole('button', { name: 'Status: Open. Change status', exact: true }).click();
    await page.getByRole('dialog', { name: 'Status', exact: true }).getByRole('button', { name: 'In progress', exact: true }).click();
    // At once (optimistic), the status dot on the pin and the status in its name; the pin keeps its size
    const inProgress = page.getByRole('button', { name: 'Comment #1, 1 message, In progress', exact: true });
    await expect(inProgress.locator('[data-uier-pin-status="in-progress"]')).toBeVisible();
    const box = (await inProgress.boundingBox())!;
    expect(Math.round(box.width)).toBeLessThanOrEqual(44);
    // On the pin's top-right edge, the bottom-right left for the message count (uier #397)
    const dot = (await inProgress.locator('[data-uier-pin-status]').boundingBox())!;
    expect(dot.y + dot.height / 2).toBeLessThan(box.y + box.height / 2);
    expect(dot.x + dot.width / 2).toBeGreaterThan(box.x + box.width / 2);
    // The same colour as the thread's (and the app's) status dot, in light and dark (uier #426)
    const colour = (locator: Locator) => locator.evaluate(element => getComputedStyle(element).backgroundColor);
    const pinDot = inProgress.locator('[data-uier-pin-status] > span').last();
    const threadDot = thread.locator('[data-status-dot="in-progress"]').first();
    const light = await colour(threadDot);
    expect(await colour(pinDot)).toBe(light);
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect.poll(() => colour(threadDot)).not.toBe(light);
    expect(await colour(pinDot)).toBe(await colour(threadDot));
    await page.emulateMedia({ colorScheme: 'light' });
    // The thread's status chip glows like the app's (uier #462)
    await expect(thread.getByRole('button', { name: 'Status: In progress. Change status', exact: true }).locator('[data-status-glow="in-progress"]')).toHaveCount(1);

    await thread.getByRole('button', { name: 'Status: In progress. Change status', exact: true }).click();
    await page.getByRole('dialog', { name: 'Status', exact: true }).getByRole('button', { name: 'Open', exact: true }).click();
    await expect(pin.locator('[data-uier-pin-status]')).toHaveCount(0);
});
