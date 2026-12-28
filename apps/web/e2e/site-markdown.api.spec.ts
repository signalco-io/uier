import { expect, test } from '@playwright/test';
import { NextRequest } from 'next/server.js';
import { proxy } from '../proxy';

const acceptMarkdown = { Accept: 'text/markdown' };
const acceptHtml = { Accept: 'text/html' };
const missingPage = '/no-such-agent-guide';
const vary = (value: string | undefined) => value?.toLowerCase().split(',').map(field => field.trim());
const publicHost = { host: 'uier.io' };
const browserAccept = 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8';

test('only the public host skips proxy for discovery and unambiguous homepage requests', async ({ request }) => {
    // The local proxy builds its CSP from the HTTP request origin. Only the static policy
    // includes the production WebSocket origin. Check the compiled routes over HTTP.
    const usesStaticPolicy = async (path: string, host: string, Accept = '*/*') => {
        const response = await request.get(path, { headers: { host, Accept }, maxRedirects: 0 });
        const policy = response.headers()['content-security-policy'];
        expect(policy, path).toContain("frame-ancestors 'none'");
        return policy!.includes('wss://uier.io');
    };
    for (const path of ['/', '/robots.txt', '/sitemap.xml', '/sitemap-0.xml', '/llms.txt', '/llms-full.txt',
        '/manifest.webmanifest', '/.well-known/mcp.json', '/.well-known/ai-catalog.json', '/.well-known/security.txt',
        '/.well-known/mcp-registry-auth', '/.well-known/oauth-authorization-server',
        '/.well-known/oauth-protected-resource/api/mcp', '/.well-known/agent-card.json']) {
        expect(await usesStaticPolicy(path, 'uier.io'), path).toBe(true);
        expect(await usesStaticPolicy(path, 'proof.example'), path).toBe(false);
    }
    for (const accept of ['*/*', 'text/html', browserAccept, 'text/markdown'])
        expect(await usesStaticPolicy('/?utm_source=example', 'uier.io', accept), accept).toBe(true);
    for (const accept of ['application/json', 'text/html;q=0, */*', 'text/markdown;q=0', 'text/html,text/markdown;charset=utf-8'])
        expect(await usesStaticPolicy('/', 'uier.io', accept), accept).toBe(false);
    for (const path of ['/app', '/api/mcp', '/guides', '/llms.txt/other', '/robotsXtxt',
        '/.well-known/mcp.json/extra', '/.well-known/unknown', '/sitemap-private.xml'])
        expect(await usesStaticPolicy(path, 'uier.io'), path).toBe(false);
});

test('the public CDN routes keep HTML, Markdown, Flight and errors separate', async ({ request }) => {
    for (const [Accept, status, type] of [
        [browserAccept, 200, 'text/html'], ['text/markdown', 200, 'text/markdown'],
        ['*/*', 200, 'text/html'], ['text/markdown;q=0, */*', 200, 'text/html'],
        ['text/html;q=0, text/*', 200, 'text/markdown'], ['image/png', 406, 'text/plain'],
        ['text/markdown', 200, 'text/markdown'], ['text/html', 200, 'text/html']
    ] as const) {
        const response = await request.get('/', { headers: { ...publicHost, Accept } });
        const headers = response.headers();
        expect(response.status(), Accept).toBe(status);
        expect(headers['content-type'], Accept).toContain(type);
        expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
        expect(headers['cross-origin-opener-policy']).toBe('same-origin');
        expect(headers['permissions-policy']).toContain('display-capture=(self)');
        expect(headers.link).toContain('</llms.txt>; rel="describedby"');
        if (type === 'text/html') {
            expect(await response.text()).toContain('hero-comment-anchor');
            expect(vary(headers.vary)).toContain('rsc');
            expect(headers['cache-control']).toBe('no-cache');
        } else {
            expect(vary(headers.vary)).toContain('accept');
            if (type === 'text/markdown') expect(await response.text()).toMatch(/^# uier\n/);
            expect(headers['cache-control']).toBe(Accept === 'text/markdown' ? 'no-cache' : 'no-store');
        }
    }
    const head = await request.head('/', { headers: { ...publicHost, ...acceptMarkdown } });
    expect(head.headers()['content-type']).toContain('text/markdown');
    expect(await head.text()).toBe('');
    // Use the canonical Flight URL. Following Next's redirect would drop the test's Host override.
    const flight = await request.get('/?_rsc', { headers: { ...publicHost, ...acceptMarkdown, RSC: '1' }, maxRedirects: 0 });
    expect(flight.status()).toBe(200);
    expect(flight.headers()['content-type']).toContain('text/x-component');
    for (const path of ['/robots.txt', '/sitemap.xml', '/sitemap-0.xml', '/llms.txt', '/llms-full.txt',
        '/.well-known/mcp.json', '/.well-known/security.txt']) {
        const response = await request.get(path, { headers: publicHost });
        expect(response.status(), path).toBe(200);
        expect(response.headers()['content-security-policy'], path).toContain("frame-ancestors 'none'");
    }
});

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

    const guide = await request.get('/about', { headers: acceptMarkdown });
    expect(guide.status()).toBe(200);
    expect(guide.headers()['content-type']).toContain('text/html');

    const asset = await request.get('/favicon.svg', { headers: acceptMarkdown });
    expect(asset.status()).toBe(200);
    expect(asset.headers()['content-type']).toContain('image/svg+xml');

    const app = await request.get('/app/projects/no-such-project', { headers: acceptMarkdown, maxRedirects: 0 });
    expect(app.status()).toBe(307);
    expect(app.headers().location).toContain('/app/sign-in?');
});

test('all public features, guides, comparisons and developer pages have self-contained Markdown', async ({ request }) => {
    const sitemap = await (await request.get('/sitemap-0.xml')).text();
    const paths = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(match => new URL(match[1]!).pathname)
        .filter(path => /^\/(features|guides|integrations|compare|developers|mcp|browser-extension)(\/|$)/.test(path));
    expect(paths.length).toBeGreaterThanOrEqual(42);
    const full = await request.get('/llms-full.txt');
    expect(full.status()).toBe(200);
    expect(full.headers()['content-type']).toBe('text/plain; charset=utf-8');
    const book = await full.text();
    expect(book).toContain(await (await request.get('/llms.txt')).text());
    expect(book).toContain(await (await request.get('/', { headers: acceptMarkdown })).text());
    expect(book).not.toContain('Group review sessions');
    expect(book).not.toContain('[object Object]');
    expect(book).not.toContain('undefined');

    for (const path of paths) {
        const response = await request.get(path + '?utm_source=test', { headers: acceptMarkdown });
        expect(response.status(), path).toBe(200);
        expect(response.headers()['content-type'], path).toBe('text/markdown; charset=utf-8');
        expect(response.headers()['cache-control'], path).toBe('no-store');
        expect(vary(response.headers().vary), path).toContain('accept');
        const text = await response.text();
        expect(text, path).toMatch(/^# .+\n\n[\s\S]{180,}/);
        expect(text, path).toContain('(https://uier.io' + path + ')');
        expect(text, path).not.toContain('<!DOCTYPE html>');
        expect(book, path).toContain('(https://uier.io' + path + ')');
        if (!path.startsWith('/compare/') || path === '/compare/website-feedback-tools')
            expect(book.includes(text), path).toBe(true);
    }
});

test('public Markdown keeps capabilities, limitations, sources and setup examples', async ({ request }) => {
    const cases = [
        ['/features/pinned-comments', 'https://uier.io/features/pinned-comments#try-it', 'Discard', 'https://uier.io/features/screenshots#tool'],
        ['/features/fix-verification', 'Project settings', 'reviewer confirmation'],
        ['/integrations/slack', 'uploads to Slack are currently unavailable', 'Hosted verification of imported replies'],
        ['/integrations/azure-devops', 'pending verification', 'Setup'],
        ['/integrations/%67ithub', 'GitHub App', 'https://uier.io/integrations/github'],
        ['/compare/bugherd', 'BugHerd vs Ybug', '€13 a month', '€29 a month', 'https://ybug.io/docs/extensions/video',
            'https://ybug.io/docs/extensions/logs', 'https://uier.io/features/fix-verification', '28 December 2026'],
        ['/compare/pastel', 'Monthly pricing', 'usepastel.com', 'in preview'],
        ['/compare/marker-io', 'https://uier.io/compare/website-feedback-tools', 'https://uier.io/guides/private-comment-counts', 'content errors and broken links'],
        ['/compare/website-feedback-tools', 'https://uier.io/open-source'],
        ['/developers/api', 'Idempotency-Key', 'POST /api/v1/projects/{projectId}/feedback/{feedbackId}/replies'],
        ['/mcp', 'tools/list', 'proofs:read', 'https://uier.io/.well-known/mcp.json', 'feedback:read', 'screenshots:read', '#book-table', 'https://uier.io/guides/feedback-to-pull-request'],
        ['/guides/mcp', 'claude mcp add', 'UIER_MCP_TOKEN', 'list_projects'],
        ['/guides/private-comment-counts', '| Unfiltered | 4 | 2 | 6 |', '| Author | 4 | 1 | 5 |', '| Reader | 4 | 0 | 4 |',
            'sidebarActivity.api.spec.ts#L139-L159', 'sidebarActivity.api.spec.ts#L161-L179', 'sidebar-projects.spec.ts#L66-L84',
            '516', '1 open comment', 'Make private', 'https://uier.io/guides/feedback-to-pull-request'],
        ['/guides/nextjs', 'next/script', 'YOUR_PROJECT_CODE'],
        ['/guides/website-review-checklist', 'https://uier.io/use-cases/website-copy-review#check-one-sentence'],
        ['/guides/gredice-website-review', 'https://uier.io/guides/gredice-website-review.png', 'Could we add a “Drag to rotate” hint above the garden?', 'Proposed reply', 'Proposed checks', 'Mouse', 'Touch'],
        ['/guides/html', 'data-uier-project', 'YOUR_PROJECT_CODE']
    ] as const;
    for (const [path, ...expected] of cases) {
        const response = await request.get(path, { headers: { Accept: 'text/markdown, text/plain;q=0.9, text/html;q=0.5' } });
        const body = await response.text();
        for (const value of expected) expect(body, path).toContain(value);
    }
});

test('negotiation preserves ordinary navigation, Next protocol and unknown routes', async ({ request }) => {
    const path = '/integrations/github';
    const head = await request.head(path, { headers: acceptMarkdown });
    expect(head.status()).toBe(200);
    expect(head.headers()['content-type']).toContain('text/markdown');
    expect(await head.text()).toBe('');
    const html = await request.get(path, { headers: { Accept: 'text/html, text/markdown;q=0.2' } });
    expect(html.headers()['content-type']).toContain('text/html');
    expect(html.headers()['cache-control']).toBe('no-cache');
    expect((await request.get(path, { headers: { Accept: 'application/json' } })).status()).toBe(406);
    // Next strips internal Flight headers before calling proxy. Check the media type over HTTP
    // and the explicit RSC/action guards directly, as in account-sessions.api.spec.ts.
    const flight = await request.get(path, { headers: { Accept: 'text/x-component, text/markdown', RSC: '1' } });
    expect(flight.headers()['content-type']).toContain('text/x-component');
    for (const header of ['RSC', 'Next-Action']) {
        const response = await proxy(new NextRequest('https://uier.io' + path, { headers: { ...acceptMarkdown, [header]: '1' } }));
        expect(response.headers.get('x-middleware-next')).toBe('1');
    }
    for (const missing of ['/features/missing', '/integrations/missing', '/compare/missing', '/guides/missing']) {
        const response = await request.get(missing, { headers: acceptMarkdown });
        expect(response.status(), missing).toBe(404);
    }
    const api = await request.get('/api/v1/openapi.json', { headers: acceptMarkdown });
    expect(api.headers()['content-type']).toContain('application/json');
});
