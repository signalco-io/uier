import { expect, test } from '@playwright/test';
import { createProject, signIn, uniqueEmail } from './support/app';
import { checkRenameRetry } from './support/rename';

for (const label of ['Name', 'Workspace name', 'Project name']) {
    test(`${label} keeps the submitted draft through a failed rename and retry`, async ({ page }) => {
        await signIn(page, uniqueEmail('rename'));
        const url = label === 'Name' ? '/app/account'
            : label === 'Workspace name' ? '/app/workspace/settings'
            : `/app/projects/${await createProject(page, { urls: ['https://rename.example'] })}/settings`;
        await page.goto(url);
        const card = page.locator(label === 'Name' ? '#profile' : '#general');
        await checkRenameRetry(card, label, 'Waterfall');
        await expect(card.getByRole('status')).toContainText(/saved/i);
        await page.reload();
        await expect(card.getByRole('textbox', { name: label, exact: true })).toHaveValue('Waterfall');
    });
}
