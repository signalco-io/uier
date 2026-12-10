import { expect, test } from '@playwright/test';
import { assertAccessibility } from './accessibility';

const documents = [
    { path: '/legal/privacy-policy', title: 'Privacy policy' },
    { path: '/legal/terms-of-service', title: 'Terms of service' },
    { path: '/legal/cookie-policy', title: 'Cookie policy' },
    { path: '/legal/acceptable-use-policy', title: 'Acceptable use policy' },
    { path: '/legal/sla', title: 'Service level agreement' }
];

for (const document of documents) {
    test(`${document.title} is published`, async ({ page }) => {
        const response = await page.goto(document.path);
        expect(response?.status()).toBe(200);
        await expect(page.getByRole('heading', { level: 1, name: document.title })).toBeVisible();
        await expect(page.getByText(/^Effective \d{1,2} \w+ \d{4}$/)).toBeVisible();
        if (document.path === '/legal/privacy-policy') {
            await expect(page.getByRole('listitem').filter({ hasText: /^Deleted data can stay in backups for up to seven days\.$/ })).toBeVisible();
            await expect(page.getByRole('listitem').filter({ hasText: /^Passkeys: until you remove them on your Account page, or with your account\./ })).toBeVisible();
            await expect(page.getByText(/Your fingerprint, face or screen lock only unlocks the passkey on your device; none of it reaches us\./)).toBeVisible();
            await expect(page.getByRole('main')).toContainText('Account → General → Delete account');
            await expect(page.getByRole('main')).toContainText('including signed-in feedback');
            await expect(page.getByRole('main')).toContainText('X-Uier-Visitor');
            await expect(page.getByRole('main')).toContainText('Signed-in feedback on our site and app is private');
            await expect(page.getByRole('main')).toContainText('captures no microphone or tab audio');
            await expect(page.getByRole('main')).toContainText('Recordings are not sent to our AI providers');
            await expect(page.getByRole('heading', { name: 'Screen recordings', exact: true })).toBeVisible();
            await expect(page.locator('#file-reviews')).toHaveText('Files, versions and approvals');
            await expect(page.getByRole('main')).toContainText('Screenshot and recording uploads to Slack are currently unavailable');
            await expect(page.getByRole('main')).toContainText('People with access to the thread can see it before the review is sent');
            await expect(page.getByRole('main')).toContainText('public hostname to an external checker');
            await expect(page.getByRole('listitem').filter({ hasText: /^Review delivery: Vercel/ })).toContainText('Dublin, Ireland');
        }
        if (document.path === '/legal/cookie-policy') {
            await expect(page.getByRole('main').getByText('__Host-uier_passkey_challenge', { exact: true })).toBeVisible();
            await expect(page.getByRole('main').getByText('__Host-uier-approval-<projectId>', { exact: true })).toBeVisible();
            await expect(page.getByRole('main')).toContainText('Web Analytics collection is disabled and its browser SDK is not loaded');
            await expect(page.getByRole('main')).toContainText('X-Uier-Visitor');
            await expect(page.getByRole('main')).not.toContainText('so only you can resolve or delete');
        }
        if (document.path === '/legal/terms-of-service') {
            const main = page.getByRole('main');
            await expect(main.locator('#data-processing')).toHaveText('Data processing agreement');
            await expect(main).toContainText('site owner’s authority');
            await expect(main).toContainText('including screenshots');
            await expect(main).toContainText('A separate whole-thread deletion removes the discussion');
            await expect(main).toContainText('Feedback you leave while signed in to uier is private');
            await expect(main).toContainText('whether left as a guest or while signed in');
            await expect(main).toContainText('backups for up to seven days');
            await expect(main).not.toContainText('not available yet');
        }

        // The legal navigation lists every document and marks this one
        const nav = page.getByRole('navigation', { name: 'Legal documents' });
        await expect(nav.getByRole('link')).toHaveCount(documents.length);
        await expect(nav.locator('[aria-current="page"]')).toHaveAttribute('href', document.path);
    });

    test(`${document.title} is accessible`, ({ page }) => assertAccessibility(page, document.path));
}

test('the privacy and cookie policies describe Google sign-in', async ({ page }) => {
    await page.goto('/legal/privacy-policy');
    await expect(page.getByText(/^If you choose Sign in with Google, you sign in at Google/)).toBeVisible();
    await expect(page.getByRole('listitem').filter({ hasText: /^A linked Google account: until you unlink it or delete your account\./ })).toBeVisible();
    await page.goto('/legal/cookie-policy');
    const cookie = page.getByRole('listitem').filter({ has: page.getByText('__Host-uier_google_sign_in', { exact: true }) });
    await expect(cookie).toContainText('Holds a signed record id, with no email address or Google data.');
    await expect(cookie).toContainText('at most 15 minutes');
});

test('legal navigation and footer links reach the documents', async ({ page, request }) => {
    await page.goto('/');
    const footerLinks = page.getByRole('contentinfo').locator('a[href^="/legal/"]');
    await expect(footerLinks).toHaveCount(documents.length);
    for (const href of await footerLinks.evaluateAll(links => links.map(link => link.getAttribute('href') ?? ''))) {
        expect((await request.get(href)).status(), href).toBe(200);
    }

    await page.goto(documents[0]!.path);
    const navLinks = page.getByRole('navigation', { name: 'Legal documents' }).getByRole('link');
    for (const href of await navLinks.evaluateAll(links => links.map(link => link.getAttribute('href') ?? ''))) {
        expect((await request.get(href)).status(), href).toBe(200);
    }
});
