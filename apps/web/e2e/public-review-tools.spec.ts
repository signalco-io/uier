import { expect, test } from '@playwright/test';
import sharp from 'sharp';
import { expectNoAxeViolations } from './accessibility';
import { KnownPages } from '../src/knownPages';

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
        configurable: true, value: { writeText: async (text: string) => { Reflect.set(window, 'lastCopy', text); } }
    }));
});

for (const [path, count] of [[KnownPages.ReviewChecklist, 9], [KnownPages.UserAcceptanceTesting, 8]] as const) {
    test(`tool: ${path} copies explicit outcomes, gaps and scope`, async ({ page }) => {
        await page.goto(`${path}#tool`);
        const tool = page.locator('#tool');
        await tool.getByLabel('Review scope and environment').fill('Menu on staging');
        await tool.getByRole('button', { name: 'Pass', exact: true }).first().press('Enter');
        await tool.getByRole('button', { name: 'Finding' }).nth(1).click();
        await tool.getByRole('textbox', { name: /Notes for/ }).nth(1).fill('Wrong version');
        await expect(tool).toContainText(`1 passed · 1 finding · ${count - 2} unchecked`);
        await tool.getByRole('button', { name: 'Copy review notes' }).click();
        const text = await page.evaluate(() => Reflect.get(window, 'lastCopy') as string);
        expect(text).toBe(await tool.locator('pre').textContent());
        expect(text).toContain('Menu on staging');
        expect(text).toContain('Wrong version');
        expect(text.match(/\[Not checked\]/g)).toHaveLength(count - 2);
        await tool.getByRole('button', { name: 'Not checked' }).first().click();
        await expect(tool.getByText('Copied.')).toHaveCount(0);
        await expect(tool.locator('pre')).not.toContainText('[Pass]');
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
}

test('tool: bug report numbers steps and preserves unknown details locally', async ({ page }) => {
    await page.goto(`${KnownPages.BugReportTemplate}#tool`);
    const tool = page.locator('#tool');
    await tool.getByLabel('Title', { exact: true }).fill('Menu clips');
    await tool.getByLabel('Steps to reproduce').fill('Open menu\n\nChoose dinner');
    await tool.getByLabel('Expected').fill('Dinner');
    await tool.getByLabel('Actual').fill('Blank page');
    expect(await page.evaluate(() => Reflect.get(window, 'lastCopy'))).toBeUndefined();
    await tool.getByRole('button', { name: 'Copy generated report' }).click();
    const text = await page.evaluate(() => Reflect.get(window, 'lastCopy') as string);
    expect(text).toBe(await tool.locator('pre').textContent());
    expect(text).toContain('1. Open menu\n2. Choose dinner');
    expect(text).toContain('Expected: Dinner\nActual: Blank page');
    expect(text).toContain('Evidence: unknown');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.reload();
    await expect(tool.getByLabel('Title', { exact: true })).toHaveValue('');
});

test('tool: annotate, undo and download a local screenshot at original resolution', async ({ page, isMobile }) => {
    await page.goto(`${KnownPages.Screenshots}#tool`);
    const tool = page.locator('#tool');
    const input = tool.locator('input[type=file]');
    const buffer = await sharp({ create: { width: 800, height: 480, channels: 3, background: 'white' } }).png().toBuffer();
    const uploads: string[] = [];
    page.on('request', request => {
        if (request.postDataBuffer()?.includes(buffer)) uploads.push(request.url());
    });
    await input.setInputFiles({ name: 'picture.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg/>') });
    await expect(tool.getByRole('alert')).toContainText('PNG, JPEG or WebP');
    await input.setInputFiles({ name: 'picture.png', mimeType: 'image/png', buffer });
    const canvas = tool.getByRole('application');
    await expect(canvas).toBeVisible();
    const download = tool.getByRole('button', { name: 'Download PNG' });
    await expect(download).toBeDisabled();
    if (isMobile) {
        await canvas.tap({ position: { x: 20, y: 30 } });
        await canvas.tap({ position: { x: 130, y: 100 } });
    } else {
        await canvas.dragTo(canvas, { sourcePosition: { x: 20, y: 30 }, targetPosition: { x: 130, y: 100 } });
    }
    await expect(download).toBeEnabled();
    await tool.getByRole('button', { name: 'Undo' }).click();
    await expect(download).toBeDisabled();
    await tool.getByRole('button', { name: 'Box' }).click();
    for (const key of ['Enter', 'Shift+ArrowRight', 'Shift+ArrowDown', 'Enter']) await canvas.press(key);
    const pending = page.waitForEvent('download');
    await download.click();
    const file = await pending;
    const image = sharp(await file.path());
    expect(await image.metadata()).toMatchObject({ format: 'png', width: 800, height: 480 });
    // The box starts where the previous pointer gesture ended, which depends on screen width.
    const pixels = await image.removeAlpha().raw().toBuffer();
    expect(pixels.some((red, i) => i % 3 === 0 && red > pixels[i + 1]! + 100)).toBe(true);
    expect(uploads).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expectNoAxeViolations(page, { include: ['#tool'] });
    await tool.getByRole('button', { name: 'Remove image' }).click();
    await expect(canvas).toHaveCount(0);
});
