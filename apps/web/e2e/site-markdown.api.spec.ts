import { expect, test } from '@playwright/test';

const acceptMarkdown = { Accept: 'text/markdown' };
const acceptHtml = { Accept: 'text/html' };
const missingPage = '/no-such-agent-guide';
const vary = (value: string | undefined) => value?.toLowerCase().split(',').map(field => field.trim());

test('the homepage serves Markdown and HTML at the same address', async ({ request }) => {
    const markdown = await request.get('/', { headers: acceptMarkdown });
    expect(markdown.status()).toBe(200);
    expect(markdown.headers()['content-type']).toBe('text/markdown; charset=utf-8');
    expect(vary(markdown.headers().vary)).toContain('accept');
    expect(markdown.headers()['cache-control']).toBe('no-store');
    expect(markdown.headers().link).toContain('</llms.txt>; rel="describedby"');
    expect(await markdown.text()).toMatch(/^# uier\n[\s\S]+\[uier REST API\]\(https:\/\/uier\.io\/developers\/api\)/);
    expect(await markdown.text()).not.toContain('<!DOCTYPE html>');

    const html = await request.get('/', { headers: acceptHtml });
    expect(html.status()).toBe(200);
    expect(html.headers()['content-type']).toContain('text/html');
    expect(html.headers()['cache-control']).toBe('no-cache');
    expect(vary(html.headers().vary)).toEqual(expect.arrayContaining(['rsc', 'next-router-state-tree']));
    expect(html.headersArray()).toContainEqual(expect.objectContaining({ value: expect.stringContaining('</llms.txt>; rel="describedby"') }));
    expect(await html.text()).toContain('hero-comment-anchor');

    const head = await request.head('/', { headers: acceptMarkdown });
    expect(head.status()).toBe(200);
    expect(head.headers()['content-type']).toBe(markdown.headers()['content-type']);
    expect(vary(head.headers().vary)).toContain('accept');
    expect(await head.text()).toBe('');
});

test('homepage negotiation honors weights, explicit rejections and the HTML default', async ({ request }) => {
    const cases = [
        ['*/*', 'text/html'],
        ['text/html;q=0.9, text/markdown;q=0.2', 'text/html'],
        ['text/markdown;q=0, */*;q=1', 'text/html'],
        ['text/markdown;q=0.5, text/*;q=0.7', 'text/html'],
        ['text/html;q=0, text/*;q=0.7', 'text/markdown'],
        ['text/html, text/markdown', 'text/html'],
        ['TEXT/MARKDOWN, text/html, */*', 'text/markdown'],
        ['text/html;q=0.5, text/markdown;charset="UTF-8";q=0.75', 'text/markdown']
    ] as const;
    for (const [accept, contentType] of cases) {
        const response = await request.get('/', { headers: { Accept: accept } });
        expect(response.status(), accept).toBe(200);
        expect(response.headers()['content-type'], accept).toContain(contentType);
        if (contentType === 'text/markdown') expect(vary(response.headers().vary), accept).toContain('accept');
    }

    const unacceptable = await request.get('/', { headers: { Accept: 'image/png' } });
    expect(unacceptable.status()).toBe(406);
    expect(vary(unacceptable.headers().vary)).toContain('accept');
    expect(unacceptable.headers()['cache-control']).toBe('no-store');
    expect(await unacceptable.text()).toContain('text/html and text/markdown');
});

test('only an unmatched public page gets the Markdown 404 fallback', async ({ request }) => {
    const markdown = await request.get(missingPage, { headers: acceptMarkdown });
    expect(markdown.status()).toBe(404);
    expect(markdown.headers()['content-type']).toBe('text/markdown; charset=utf-8');
    expect(vary(markdown.headers().vary)).toContain('accept');
    expect(markdown.headers()['cache-control']).toBe('no-store');
    expect(await markdown.text()).toMatch(/^# Page not found\n\n[^\n]{20,}/);
    expect(await markdown.text()).toContain('(https://uier.io/llms.txt)');

    const html = await request.get(missingPage, { headers: { ...acceptHtml, 'x-uier-markdown-404': '1' } });
    expect(html.status()).toBe(404);
    expect(html.headers()['content-type']).toContain('text/html');
    expect(await html.text()).toContain('This page is not here');

    const head = await request.head('/guides/no-such-agent-guide', { headers: acceptMarkdown });
    expect(head.status()).toBe(404);
    expect(head.headers()['content-type']).toBe(markdown.headers()['content-type']);
    expect(await head.text()).toBe('');

    const guide = await request.get('/guides/mcp', { headers: acceptMarkdown });
    expect(guide.status()).toBe(200);
    expect(guide.headers()['content-type']).toContain('text/html');

    const asset = await request.get('/favicon.svg', { headers: acceptMarkdown });
    expect(asset.status()).toBe(200);
    expect(asset.headers()['content-type']).toContain('image/svg+xml');

    const app = await request.get('/app/projects/no-such-project', { headers: acceptMarkdown, maxRedirects: 0 });
    expect(app.status()).toBe(307);
    expect(app.headers().location).toContain('/app/sign-in?');
});
