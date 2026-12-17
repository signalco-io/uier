import { expect, test, type Locator, type Page } from '@playwright/test';
import { animationsFinished, isolatedOrigin, newVisitor, openLanding, openThread, toolbar } from './support/toolbar';
import { expectNoAxeViolations } from './accessibility';
import { pngImage } from './support/images';

async function middleOf(target: Locator): Promise<[number, number]> {
    const box = (await target.boundingBox())!;
    return [box.x + box.width / 2, box.y + box.height / 2];
}

async function pointAt(page: Page, target: Locator) {
    const box = (await target.boundingBox())!;
    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await page.mouse.move(point.x, point.y);
    const outline = page.locator('[data-uier-outline]');
    await expect(outline).toBeVisible();
    await expect.poll(async () => Math.abs((await outline.boundingBox())!.width - box.width)).toBeLessThan(1);
    if (await page.evaluate(() => matchMedia('(pointer: coarse)').matches)) await page.touchscreen.tap(point.x, point.y);
    else await page.mouse.click(point.x, point.y);
}

type Box = { x: number; y: number; width: number; height: number };

/** Whether `inner`'s middle is inside `outer`, with `margin` pixels around it (a pin is beside its anchor's corner) */
function contains(outer: Box, inner: Box, margin = 0) {
    const x = inner.x + inner.width / 2;
    const y = inner.y + inner.height / 2;
    return x >= outer.x - margin && x <= outer.x + outer.width + margin && y >= outer.y - margin && y <= outer.y + outer.height + margin;
}

/** A pin of a comment in a closed popover or panel is beside the button that opens it */
async function expectBeside(pin: Locator, opener: Locator) {
    await expect.poll(async () => contains((await opener.boundingBox())!, (await pin.boundingBox())!, 40)).toBe(true);
}

type SavedComment = { id: string; number: number; position: { selector: string; layer?: { opener: string; label?: string; nested?: string[] } }; screenshot?: { width: number; height: number } };

/** Writes the open new comment and sends it: the saved comment, whose thread opens */
async function send(page: Page, text: string) {
    const response = page.waitForResponse(response => response.request().method() === 'POST'
        && new URL(response.url()).pathname === '/api/comments');
    const composer = page.getByRole('dialog', { name: 'New comment', exact: true }).getByRole('textbox', { name: 'Comment', exact: true });
    await expect(composer).toBeFocused();
    await composer.fill(text);
    await composer.press('Enter');
    const saved = await response;
    expect(saved.status()).toBe(201);
    return await saved.json() as SavedComment;
}

/** A saved thread's popover, by a message in it (several can be open) */
const threadWith = (page: Page, text: string) => page.getByRole('dialog', { name: 'Comment thread', exact: true }).filter({ hasText: text });

async function postDraft(page: Page, text: string) {
    const response = page.waitForResponse(response => response.request().method() === 'POST'
        && new URL(response.url()).pathname === '/api/comments');
    const composer = openThread(page).getByRole('textbox', { name: 'Comment', exact: true });
    await expect(composer).toBeFocused();
    await composer.fill(text);
    await composer.press('Enter');
    const saved = await response;
    expect(saved.status()).toBe(201);
    const comment = await saved.json() as { id: string; position: { selector: string }; screenshot?: { width: number; height: number } };
    expect(comment.position.selector).toMatch(/^#uier-toolbar>>>/);
    await expect(openThread(page).getByText(text, { exact: true })).toBeVisible();
    await expect(openThread(page).getByRole('textbox', { name: 'Reply' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(openThread(page)).toHaveCount(0);
    return comment;
}

test('uier pages can review toolbar controls, keep their anchors after reload and capture the control', async ({ browser }, testInfo) => {
    const { context, page } = await newVisitor(browser, testInfo);
    await openLanding(page, isolatedOrigin(testInfo), { dismissHint: true });
    await page.emulateMedia({ colorScheme: 'light' });
    const about = toolbar(page).getByRole('button', { name: 'About uier' });
    await toolbar(page).getByRole('button', { name: 'Add comment' }).click();
    await pointAt(page, about);
    // Targeting a control does not activate it.
    await expect(page.getByRole('region', { name: 'Try uier on this page' })).toHaveCount(0);
    const comment = await postDraft(page, 'Explain this toolbar icon.');
    expect(comment.screenshot).toBeDefined();
    const darkPixels = await page.evaluate(async id => {
        const image = await createImageBitmap(await (await fetch(`/api/comments/${id}/screenshot`)).blob());
        const canvas = document.createElement('canvas');
        canvas.width = image.width; canvas.height = image.height;
        const context = canvas.getContext('2d')!;
        context.drawImage(image, 0, 0);
        const pixels = context.getImageData(0, 0, image.width, image.height).data;
        let dark = 0;
        for (let i = 0; i < pixels.length; i += 4) if (pixels[i]! < 35 && pixels[i + 1]! < 35 && pixels[i + 2]! < 35) dark++;
        return dark / (image.width * image.height);
    }, comment.id);
    expect(darkPixels).toBeGreaterThan(0.1);

    await page.reload();
    const pin = page.locator(`[data-uier-comment="${comment.id}"]`);
    await expect(pin).toBeVisible();
    await pin.click();
    await expect(openThread(page).getByText('Explain this toolbar icon.', { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await toolbar(page).getByRole('button', { name: 'Collapse toolbar' }).click();
    await expect(pin).toHaveCount(0);
    await toolbar(page).getByRole('button', { name: 'Expand toolbar' }).click();
    await expect(pin).toBeVisible();
    await context.close();
});

test('uier inbox elements support pointer and keyboard anchors, panel movement and cancellation', async ({ browser }, testInfo) => {
    const { context, page } = await newVisitor(browser, testInfo);
    await openLanding(page, isolatedOrigin(testInfo), { dismissHint: true });
    await toolbar(page).getByRole('button', { name: /^Inbox/ }).click();
    const inbox = page.getByRole('complementary', { name: 'Comments' });
    const search = inbox.getByRole('button', { name: 'Search comments', exact: true });
    await animationsFinished(inbox);
    await toolbar(page).getByRole('button', { name: 'Add comment' }).click();
    await pointAt(page, search);
    const comment = await postDraft(page, 'Clarify the inbox search.');
    expect(comment.position.selector).toContain('#uier-panel-inbox>');
    await inbox.getByRole('article').filter({ hasText: 'Clarify the inbox search.' })
        .getByRole('button', { name: 'Show on page' }).click();
    await expect(openThread(page).getByText('Clarify the inbox search.', { exact: true })).toBeVisible();
    await expect(openThread(page).getByRole('textbox', { name: 'Reply' })).toBeFocused();
    await expect(inbox).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(openThread(page)).toHaveCount(0);
    await expect(inbox).toBeVisible();
    const pin = page.locator(`[data-uier-comment="${comment.id}"]`);
    const initialX = (await pin.boundingBox())!.x;
    const handle = inbox.getByRole('button', { name: 'Move comments panel' });
    if (!testInfo.project.use.hasTouch) {
        await handle.focus();
        await handle.press('ArrowLeft');
        await expect.poll(async () => (await pin.boundingBox())!.x).toBeLessThan(initialX - 100);
    }
    // The inbox is its opener: while it is closed, the pin is beside the Inbox button
    expect(comment.position).toMatchObject({ layer: { opener: expect.stringMatching(/^#uier-toolbar>>>#uier-feedback-toolbar>/), label: 'Inbox' } });
    await inbox.getByRole('button', { name: 'Close sidebar' }).click();
    await expect(pin).toBeVisible();
    await expectBeside(pin, toolbar(page).getByRole('button', { name: /^Inbox/ }));
    await toolbar(page).getByRole('button', { name: /^Inbox/ }).click();
    await expect(pin).toBeVisible();
    await expect.poll(async () => contains((await search.boundingBox())!, (await pin.boundingBox())!, 40)).toBe(true);

    // Keyboard Add comment uses the last focused inbox element, across the shadow boundary.
    await search.focus();
    await toolbar(page).getByRole('button', { name: 'Add comment' }).focus();
    await page.keyboard.press('Enter');
    const second = await postDraft(page, 'A keyboard review of search.');
    expect(second.position.selector).toBe(comment.position.selector);
    await toolbar(page).getByRole('button', { name: 'Add comment' }).click();
    await search.focus();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('status').filter({ hasText: 'to pin a comment' })).toHaveCount(0);
    await expect(inbox).toBeVisible();
    await expect(toolbar(page).getByRole('button', { name: 'Add comment' })).toBeFocused();
    await toolbar(page).getByRole('button', { name: 'Add comment' }).click();
    const cancel = page.getByRole('status').getByRole('button', { name: 'Cancel', exact: true });
    await expect(cancel).toBeVisible();
    await animationsFinished(cancel);
    await expectNoAxeViolations(page);
    await cancel.click();
    await expect(page.getByRole('status').filter({ hasText: 'to pin a comment' })).toHaveCount(0);
    await expect(toolbar(page).getByRole('button', { name: 'Add comment' })).toBeFocused();
    await expect(openThread(page)).toHaveCount(0);
    await context.close();
});

test('uier pages can comment on an open thread: it stays open, and the comment opens it again with its pin', async ({ browser }, testInfo) => {
    const { context, page } = await newVisitor(browser, testInfo);
    const origin = isolatedOrigin(testInfo);
    await openLanding(page, origin, { dismissHint: true });
    await toolbar(page).getByRole('button', { name: 'Add comment' }).click();
    await page.mouse.click(...await middleOf(page.getByRole('heading', { level: 1 })));
    const first = await send(page, 'The heading could be shorter.');
    const thread = threadWith(page, 'The heading could be shorter.');
    await expect(thread.getByRole('textbox', { name: 'Reply' })).toBeFocused();

    // Add comment keeps the thread open, and its parts can be pointed at like the page
    await toolbar(page).getByRole('button', { name: 'Add comment' }).click();
    await expect(thread).toBeVisible();
    const copy = thread.getByRole('button', { name: 'Thread options', exact: true });
    await pointAt(page, copy);
    await expect(page.getByRole('dialog', { name: 'Thread options', exact: true })).toHaveCount(0);
    await expect(thread).toBeVisible();
    const comment = await send(page, 'Name what Copy copies.');
    expect(comment.position.selector).toMatch(/^#uier-toolbar>>>div\.uier-thread>/);
    expect(comment.position.layer).toEqual({ opener: `#uier-toolbar>>>#uier-pin-${first.id}`, label: `Comment #${first.number}` });
    expect(comment.screenshot).toBeDefined();
    // Its own thread opens on the thread it is about, which stays open
    const reply = threadWith(page, 'Name what Copy copies.');
    await expect(reply.getByRole('textbox', { name: 'Reply' })).toBeFocused();
    await expect(thread).toBeVisible();
    const pin = page.locator(`[data-uier-comment="${comment.id}"]`);
    await expect.poll(async () => contains((await copy.boundingBox())!, (await pin.boundingBox())!, 40)).toBe(true);

    // Its screenshot opens above every toolbar popover, this thread too (uier #500); its header drags it (uier #497)
    await reply.getByRole('button', { name: 'Screenshot of the commented part of the page' }).click();
    const viewer = page.getByRole('dialog', { name: 'Screenshot', exact: true });
    await expect(viewer.getByRole('img', { name: 'Expanded screenshot' })).toBeVisible();
    const [threadX, threadY] = await middleOf(reply);
    await page.mouse.move(...await middleOf(viewer.getByText('Screenshot', { exact: true })));
    await page.mouse.down();
    await page.mouse.move(threadX, threadY, { steps: 5 });
    await page.mouse.up();
    expect(await viewer.evaluate((element, [x, y]) => element.contains((element.getRootNode() as ShadowRoot).elementFromPoint(x!, y!)), [threadX, threadY])).toBe(true);
    // Presses in it keep the thread the comment is about open
    await viewer.getByRole('button', { name: 'Close screenshot' }).click();
    await expect(viewer).toBeHidden();
    await expect(reply).toBeVisible();
    await expect(thread).toBeVisible();

    // Closed, the comment's pin is beside the pin that opens the thread
    await page.keyboard.press('Escape');
    await expect(reply).toHaveCount(0);
    await expect(thread).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(thread).toHaveCount(0);
    const firstPin = page.locator(`[data-uier-comment="${first.id}"]`);
    await expectBeside(pin, firstPin);
    await pin.click();
    await expect(reply.getByText(`Open “Comment #${first.number}” to see the comment in place.`)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(reply).toHaveCount(0);

    // A link to the comment opens the thread first, then the comment on its part
    await page.goto(`${origin}/?uier-comment=${comment.id}`);
    await expect(thread).toBeVisible();
    await expect(reply.getByRole('textbox', { name: 'Reply' })).toBeFocused();
    await expect(reply.getByText('to see the comment in place')).toHaveCount(0);
    await expect.poll(async () => contains((await copy.boundingBox())!, (await pin.boundingBox())!, 40)).toBe(true);
    await context.close();
});

test('uier pages can comment on the screenshot viewer: its pin is above it, and it moves with the keyboard', async ({ browser }, testInfo) => {
    const { context, page } = await newVisitor(browser, testInfo);
    await openLanding(page, isolatedOrigin(testInfo), { dismissHint: true });
    await toolbar(page).getByRole('button', { name: 'Add comment' }).click();
    await page.mouse.click(...await middleOf(page.getByRole('heading', { level: 1 })));
    await send(page, 'The heading could be shorter.');
    const thread = threadWith(page, 'The heading could be shorter.');
    await thread.getByRole('button', { name: 'Screenshot of the commented part of the page' }).click();
    const viewer = page.getByRole('dialog', { name: 'Screenshot', exact: true });
    const image = viewer.getByRole('img', { name: 'Expanded screenshot' });
    await expect(image).toBeVisible();
    await animationsFinished(viewer);

    // Without dragging: Move takes the arrow keys, and Enter puts it back in the middle
    const middle = (await viewer.boundingBox())!;
    const move = viewer.getByRole('button', { name: 'Move screenshot' });
    await expect(move).toHaveAccessibleDescription(/arrow keys/);
    await move.focus();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Shift+ArrowDown');
    await expect.poll(async () => { const box = (await viewer.boundingBox())!; return [middle.x - box.x, box.y - middle.y]; }).toEqual([16, 64]);
    await page.keyboard.press('Enter');
    await expect.poll(async () => { const box = (await viewer.boundingBox())!; return [box.x, box.y]; }).toEqual([middle.x, middle.y]);
    await expect(viewer).toBeVisible();

    // A comment on the viewer: the new comment's Attach menu and the saved comment's pin are above it
    const topmost = (element: Element) => {
        const box = element.getBoundingClientRect();
        return element.contains((element.getRootNode() as ShadowRoot).elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
    };
    await toolbar(page).getByRole('button', { name: 'Add comment' }).click();
    await expect(viewer).toBeVisible();
    await pointAt(page, image);
    const draft = page.getByRole('dialog', { name: 'New comment', exact: true });
    await draft.getByRole('button', { name: 'Attach', exact: true }).click();
    const attachMenu = page.getByRole('dialog', { name: 'Attach', exact: true });
    await expect(attachMenu).toBeVisible();
    // Over the viewer, where it is drawn above it
    expect(contains((await viewer.boundingBox())!, (await attachMenu.boundingBox())!)).toBe(true);
    expect(await attachMenu.evaluate(topmost)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(attachMenu).toBeHidden();
    await draft.getByRole('textbox', { name: 'Comment', exact: true }).focus();
    const comment = await send(page, 'The image could be larger.');
    expect(comment.position.selector).toMatch(/^#uier-toolbar>>>div\.uier-screenshot>/);
    await expect(viewer).toBeVisible();
    const pin = page.locator(`[data-uier-comment="${comment.id}"]`);
    await expect(pin).toBeVisible();
    expect(contains((await viewer.boundingBox())!, (await pin.boundingBox())!)).toBe(true);
    expect(await pin.evaluate(topmost)).toBe(true);
    await context.close();
});

test('uier pages can comment on a menu inside an open thread, and the comment opens both again', async ({ browser }, testInfo) => {
    const { context, page } = await newVisitor(browser, testInfo);
    const origin = isolatedOrigin(testInfo);
    await openLanding(page, origin, { dismissHint: true });
    await toolbar(page).getByRole('button', { name: 'Add comment' }).click();
    await page.mouse.click(...await middleOf(page.getByRole('heading', { level: 1 })));
    const first = await send(page, 'The heading could be shorter.');
    const thread = threadWith(page, 'The heading could be shorter.');
    // Copy issue is in Thread options (uier #528)
    const copy = thread.getByRole('button', { name: 'Thread options', exact: true });
    await copy.click();
    const copyMenu = page.getByRole('dialog', { name: 'Thread options', exact: true });
    const copyIssue = copyMenu.getByRole('button', { name: /^Copy issue/ });
    await expect(copyIssue).toBeVisible();
    await animationsFinished(copyMenu);

    // Both the thread and its Thread options stay open while Copy issue is pointed at and commented on
    await toolbar(page).getByRole('button', { name: 'Add comment' }).click();
    await pointAt(page, copyIssue);
    const comment = await send(page, 'Say where the issue is copied to.');
    expect(comment.position.selector).toMatch(/^#uier-toolbar>>>div\.uier-thread-menu>/);
    expect(comment.position.layer).toEqual({
        opener: `#uier-toolbar>>>#uier-pin-${first.id}`,
        label: `Comment #${first.number}`,
        nested: [expect.stringMatching(/^#uier-toolbar>>>div\.uier-thread>/)]
    });
    const reply = threadWith(page, 'Say where the issue is copied to.');
    await expect(reply.getByRole('textbox', { name: 'Reply' })).toBeFocused();
    await expect(copyMenu).toBeVisible();
    await expect(thread).toBeVisible();
    const pin = page.locator(`[data-uier-comment="${comment.id}"]`);
    await expect.poll(async () => contains((await copyIssue.boundingBox())!, (await pin.boundingBox())!, 40)).toBe(true);

    // Closed layer by layer, the pin moves to the opener of the closed one
    await page.keyboard.press('Escape');
    await expect(reply).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(copyMenu).toHaveCount(0);
    await expect(thread).toBeVisible();
    await expectBeside(pin, copy);
    await page.keyboard.press('Escape');
    await expect(thread).toHaveCount(0);
    await expectBeside(pin, page.locator(`[data-uier-comment="${first.id}"]`));

    // A link to the comment opens the thread, then its Thread options, then the comment on Copy issue
    await page.goto(`${origin}/?uier-comment=${comment.id}`);
    await expect(thread).toBeVisible();
    await expect(copyMenu).toBeVisible();
    await expect(reply.getByRole('textbox', { name: 'Reply' })).toBeFocused();
    await expect(reply.locator('[data-uier-anchor-state]')).toHaveAttribute('data-uier-anchor-state', 'exact');
    await expect.poll(async () => contains((await copyIssue.boundingBox())!, (await pin.boundingBox())!, 40)).toBe(true);
    await context.close();
});

/** A visitor's first comment, on the landing page's heading, with its thread open */
async function firstThread(page: Page, origin: string) {
    await openLanding(page, origin, { dismissHint: true });
    await toolbar(page).getByRole('button', { name: 'Add comment' }).click();
    await page.mouse.click(...await middleOf(page.getByRole('heading', { level: 1 })));
    await send(page, 'The heading could be shorter.');
    return threadWith(page, 'The heading could be shorter.');
}

test('comments saved on Thread options before Attach and Copy moved into it keep their items (uier #528)', async ({ browser }, testInfo) => {
    const { context, page } = await newVisitor(browser, testInfo);
    await page.setViewportSize({ width: page.viewportSize()!.width, height: 1200 });
    const origin = isolatedOrigin(testInfo);
    const thread = await firstThread(page, origin);
    // The number is a span for a guest as for a member (whose span holds the link), so what follows it keeps its anchor
    const number = thread.locator('[data-uier-thread-number]');
    expect(await number.evaluate(element => element.tagName)).toBe('SPAN');
    await expect(number.getByRole('link')).toHaveCount(0);
    await thread.getByRole('button', { name: 'Thread options', exact: true }).click();
    const menu = page.getByRole('dialog', { name: 'Thread options', exact: true });
    const remove = menu.getByRole('button', { name: 'Delete…', exact: true });
    await expect(remove).toBeVisible();
    await animationsFinished(menu);

    await toolbar(page).getByRole('button', { name: 'Add comment' }).click();
    await pointAt(page, remove);
    const comment = await send(page, 'Say what deleting removes.');
    // The paths a toolbar saved before uier #528: Delete… after the buttons before it (Attach and Copy, in spans, are not
    // among them), and Thread options' button straight in the header's row of actions
    const before = await menu.evaluate(element => [...element.querySelectorAll(':scope > div > button')].map(button => button.textContent?.trim()));
    expect(before.at(-1)).toBe('Delete…');
    expect(before).not.toContain(expect.stringMatching(/^Copy|^Attach$/));
    expect(comment.position.selector).toBe(`#uier-toolbar>>>div.uier-thread-menu>div:nth-of-type(1)>button:nth-of-type(${before.length})`);
    expect(comment.position.layer?.nested).toEqual([expect.stringMatching(/>div:nth-of-type\(\d+\)>button:nth-of-type\(\d+\)$/)]);

    // A link to it opens the thread, then Thread options, then the comment on Delete… (not on what took its place)
    await page.goto(`${origin}/?uier-comment=${comment.id}`);
    await expect(thread).toBeVisible();
    await expect(menu).toBeVisible();
    const own = threadWith(page, 'Say what deleting removes.');
    await expect(own.locator('[data-uier-anchor-state]')).toHaveAttribute('data-uier-anchor-state', 'exact');
    const pin = page.locator(`[data-uier-comment="${comment.id}"]`);
    await expect.poll(async () => contains((await remove.boundingBox())!, (await pin.boundingBox())!, 40)).toBe(true);
    await context.close();
});

test('a comment saved on the old Copy menu opens Thread options on Copy issue (uier #528)', async ({ browser }, testInfo) => {
    const { context, page } = await newVisitor(browser, testInfo);
    const origin = isolatedOrigin(testInfo);
    const thread = await firstThread(page, origin);
    await thread.getByRole('button', { name: 'Thread options', exact: true }).click();
    const menu = page.getByRole('dialog', { name: 'Thread options', exact: true });
    const copyIssue = menu.getByRole('button', { name: /^Copy issue/ });
    await expect(copyIssue).toBeVisible();
    await animationsFinished(menu);

    // Saved as toolbars before uier #528 saved it: on the Copy menu's first item, opened by Copy in the thread's header
    const legacyCopyMenu = '#uier-toolbar>>>div.uier-copy-menu>div:nth-of-type(1)>button:nth-of-type(1)';
    let optionsSelector = '';
    await page.route('**/api/comments', async route => {
        const request = route.request();
        if (request.method() !== 'POST') return route.fallback();
        const body = request.postDataJSON();
        optionsSelector = body.position.layer.nested[0];
        body.position.selector = legacyCopyMenu;
        // The old Copy button was in a span of its own in the header's row of actions, where Thread options' button is
        body.position.layer.nested = [optionsSelector.replace(/>button:nth-of-type\(\d+\)$/, '>span:nth-of-type(9)>button:nth-of-type(1)')];
        await route.fallback({ postData: JSON.stringify(body) });
    });
    await toolbar(page).getByRole('button', { name: 'Add comment' }).click();
    await pointAt(page, copyIssue);
    const legacy = await send(page, 'Say where the issue is copied to.');
    await page.unroute('**/api/comments');
    expect(optionsSelector).toMatch(/>div:nth-of-type\(\d+\)>button:nth-of-type\(\d+\)$/);
    expect(legacy.position.selector).toBe(legacyCopyMenu);
    expect(legacy.position.layer?.nested).toEqual([expect.stringMatching(/>span:nth-of-type\(9\)>button:nth-of-type\(1\)$/)]);

    // A link to it opens the thread, then Thread options, then the comment on Copy issue
    await page.goto(`${origin}/?uier-comment=${legacy.id}`);
    await expect(thread).toBeVisible();
    await expect(menu).toBeVisible();
    const reply = threadWith(page, 'Say where the issue is copied to.');
    await expect(reply.locator('[data-uier-anchor-state]')).toHaveAttribute('data-uier-anchor-state', 'exact');
    const pin = page.locator(`[data-uier-comment="${legacy.id}"]`);
    await expect.poll(async () => contains((await copyIssue.boundingBox())!, (await pin.boundingBox())!, 40)).toBe(true);
    await context.close();
});

test('a comment on an item under Attach opens Thread options and its items again (uier #528)', async ({ browser }, testInfo) => {
    const { context, page } = await newVisitor(browser, testInfo);
    // Tall enough that Thread options with Attach's items open leaves the pill's Add comment uncovered
    await page.setViewportSize({ width: page.viewportSize()!.width, height: 1200 });
    const origin = isolatedOrigin(testInfo);
    const thread = await firstThread(page, origin);
    await thread.getByRole('button', { name: 'Thread options', exact: true }).click();
    const menu = page.getByRole('dialog', { name: 'Thread options', exact: true });
    const attach = menu.getByRole('button', { name: 'Attach', exact: true });
    await attach.click();
    // Its items are a layer of their own, which Attach opens
    const items = menu.getByRole('group', { name: 'Attach', exact: true });
    await expect(attach).toHaveAttribute('aria-controls', (await items.getAttribute('id'))!);
    const upload = items.getByRole('button', { name: 'Upload recording', exact: true });
    await expect(upload).toBeVisible();
    await animationsFinished(menu);

    await toolbar(page).getByRole('button', { name: 'Add comment' }).click();
    await pointAt(page, upload);
    const comment = await send(page, 'Say which formats work.');
    expect(comment.position.selector).toMatch(/^#uier-toolbar>>>div\.uier-thread-menu>.*>button\[data-anchor="attach-upload"\]$/);
    expect(comment.position.layer?.nested).toHaveLength(2);

    // A saved screenshot takes the image actions away, and Upload recording moves up: the comment stays on it
    await page.keyboard.press('Escape');
    await expect(threadWith(page, 'Say which formats work.')).toHaveCount(0);
    await thread.getByLabel('Upload screenshot image').setInputFiles({ name: 'evidence.png', mimeType: 'image/png', buffer: Buffer.from(pngImage.split(',')[1]!, 'base64') });
    await expect(thread.getByRole('button', { name: 'Screenshot of the commented part of the page' })).toBeVisible();

    // A link to it opens the thread, Thread options and Attach's items, then the comment on Upload recording
    await page.goto(`${origin}/?uier-comment=${comment.id}`);
    await expect(thread).toBeVisible();
    await expect(upload).toBeVisible();
    await expect(items.getByRole('button', { name: 'Attach image', exact: true })).toHaveCount(0);
    const reply = threadWith(page, 'Say which formats work.');
    await expect(reply.locator('[data-uier-anchor-state]')).toHaveAttribute('data-uier-anchor-state', 'exact');
    const pin = page.locator(`[data-uier-comment="${comment.id}"]`);
    await expect.poll(async () => contains((await upload.boundingBox())!, (await pin.boundingBox())!, 40)).toBe(true);
    await context.close();
});

test('uier pages can comment on a toolbar popover, which Show on page opens again', async ({ browser }, testInfo) => {
    const { context, page } = await newVisitor(browser, testInfo);
    await openLanding(page, isolatedOrigin(testInfo), { dismissHint: true });
    await toolbar(page).getByRole('button', { name: 'Options' }).click();
    const options = page.getByRole('dialog', { name: 'Options', exact: true });
    const poweredBy = options.getByRole('link', { name: 'Powered by uier' });
    await expect(poweredBy).toBeVisible();
    await animationsFinished(options);
    await toolbar(page).getByRole('button', { name: 'Add comment' }).click();
    await expect(options).toBeVisible();
    await pointAt(page, poweredBy);
    const comment = await send(page, 'Say where this link goes.');
    expect(comment.position.selector).toMatch(/^#uier-toolbar>>>div\.uier-options>/);
    expect(comment.position.layer).toEqual({ opener: expect.stringMatching(/^#uier-toolbar>>>#uier-feedback-toolbar>/), label: 'Options' });
    const reply = threadWith(page, 'Say where this link goes.');
    await expect(reply.getByRole('textbox', { name: 'Reply' })).toBeFocused();
    await expect(options).toBeVisible();
    // Escape closes the comment's thread, then the options
    await page.keyboard.press('Escape');
    await expect(reply).toHaveCount(0);
    await expect(options).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(options).toHaveCount(0);
    const pin = page.locator(`[data-uier-comment="${comment.id}"]`);
    await expectBeside(pin, toolbar(page).getByRole('button', { name: 'Options' }));

    // Show on page opens the options, then the thread on the link
    await toolbar(page).getByRole('button', { name: /^Inbox/ }).click();
    const inbox = page.getByRole('complementary', { name: 'Comments' });
    await inbox.getByRole('article').filter({ hasText: 'Say where this link goes.' })
        .getByRole('button', { name: 'Show on page' }).click();
    await expect(options).toBeVisible();
    await expect(reply.getByRole('textbox', { name: 'Reply' })).toBeFocused();
    await expect.poll(async () => contains((await poweredBy.boundingBox())!, (await pin.boundingBox())!, 40)).toBe(true);
    await context.close();
});
