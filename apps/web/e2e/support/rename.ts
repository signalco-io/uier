import { expect, type Locator, type Route } from '@playwright/test';
import { hydrated } from './app';

/** Hold each write. Reject the first before it reaches the server, then let the real retry save. */
export async function checkRenameRetry(scope: Locator, label: string, draft: string) {
    const page = scope.page();
    const field = scope.getByRole('textbox', { name: label, exact: true });
    await hydrated(field);
    const writes: Route[] = [];
    const intercept = (route: Route) => {
        const request = route.request();
        const action = request.method() === 'POST' && request.headers()['next-action'];
        const proof = request.method() === 'PATCH' && request.url().includes('/api/proofs/');
        if (!(action || proof) || !request.postData()?.includes(draft)) return route.fallback();
        writes.push(route);
    };
    await page.route('**/*', intercept);
    const thread = label === 'Thread title';
    const save = scope.getByRole('button', { name: 'Save', exact: true });
    const alert = scope.getByRole('alert');
    const saving = scope.getByRole('status').filter({ hasText: 'Saving…' });
    await field.fill(draft);
    if (thread) await field.press('Enter');
    else await save.click();
    await expect.poll(() => writes.length).toBe(1);
    await expect(field).toBeVisible();
    await expect(field).not.toBeEditable();
    await expect(saving).toBeVisible();
    if (!thread) await expect(save).toBeDisabled();
    if (label === 'Passkey name') await expect(scope.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await field.press('Enter');
    await field.press('Escape');
    await field.blur();
    await expect(field).toHaveValue(draft);
    expect(writes).toHaveLength(1);
    await writes[0]!.fulfill({ status: 503, contentType: 'text/plain', body: 'Unavailable' });
    await expect(alert).toBeVisible();
    await expect(saving).toBeHidden();
    await expect(field).toBeEditable();
    await expect(field).toHaveValue(draft);
    await expect(field).toHaveAccessibleDescription(await alert.innerText());
    const retry = scope.getByRole('button', { name: 'Try again', exact: true });
    if (thread) {
        await field.press('Tab');
        await expect(retry).toBeFocused();
        expect(writes).toHaveLength(1);
    }
    await retry.press('Enter');
    await expect.poll(() => writes.length).toBe(2);
    await expect(saving).toBeVisible();
    await expect(alert).toBeHidden();
    await expect(field).not.toBeEditable();
    await expect(field).toHaveAccessibleDescription('');
    await writes[1]!.continue();
    await expect(saving).toBeHidden();
    expect(writes).toHaveLength(2);
    await page.unroute('**/*', intercept);
}
