import { expect, test } from '@playwright/test';
import { brand } from '@uier/brand';

test('llms.txt explains when and how to use uier and links to reachable discovery documents', async ({ request }) => {
    const response = await request.get('/llms.txt');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toBe('text/plain; charset=utf-8');
    const body = await response.text();
    expect(body).toMatch(/^# uier\n\n> /);
    expect(body).toContain('### When to use uier');
    expect(body).toContain('Call `tools/list` before signing in');
    expect(body).toContain('Tool calls require browser OAuth or an account-issued MCP token.');
    expect(body).toContain('`feedback:read`');
    expect(body).toContain('`Authorization: Bearer <token>`');
    expect(body).toMatch(/\n$/);

    const ownLinks = [...body.matchAll(/^- \[[^\]]+\]\((https:\/\/[^)]+)\)(?:: .+)?$/gm)]
        .map(match => new URL(match[1]!)).filter(url => url.origin === brand.url);
    expect(ownLinks.map(url => url.pathname)).toEqual(expect.arrayContaining([
        '/developers', '/developers/api', '/api/v1/openapi.json', '/mcp', '/guides/mcp',
        '/llms-full.txt', '/.well-known/mcp.json', '/.well-known/ai-catalog.json', '/api/mcp/server-card', '/.well-known/oauth-protected-resource/api/mcp',
        '/.well-known/oauth-authorization-server'
    ]));
    expect(body).toContain('`components.securitySchemes.bearerAuth.x-uier-scopes`');
    expect(body).toContain('`scopes_supported`');
    for (const url of ownLinks) expect((await request.get(url.pathname)).status(), url.pathname).toBe(200);
});

test('developer entry points advertise the existing sandbox, permissions and deprecation policy', async ({ request }) => {
    const portal = await (await request.get('/developers')).text();
    expect(portal).toContain('Run a local sandbox');
    expect(portal).toContain(brand.pricing);
    expect(portal).toContain('href="/app/account/api-tokens"');
    const signIn = await request.get('/app/account/api-tokens', { maxRedirects: 0 });
    expect(signIn.status()).toBe(307);
    const signInUrl = new URL(signIn.headers().location!, brand.url);
    expect(signInUrl.pathname).toBe('/app/sign-in');
    expect(signInUrl.searchParams.get('next')).toBe('/app/account/api-tokens');
    expect(portal).toContain('http://localhost:4004/api/v1/projects');
    expect(portal).toContain('UIER_API_TOKEN');
    expect(portal).toContain('http://localhost:4004/api/mcp');
    expect(portal).toContain('<code>tools/list</code> before signing in');

    const api = await (await request.get('/developers/api')).text();
    expect(api).toContain('uier REST API reference</h1>');
    expect(api).toContain('id="deprecation-policy"');
    expect(api).toContain('<code>Deprecation</code>');
    expect(api).toContain('<code>Sunset</code>');

    const mcp = await (await request.get('/mcp')).text();
    expect(mcp).toContain('uier MCP server</h1>');
    expect(mcp).toContain('read the public tool definitions before signing in');
    expect(mcp).toContain('Authorize access when you call a tool.');
    expect(mcp).toContain('href="/guides/mcp"');
    expect(mcp).toContain('href="/.well-known/ai-catalog.json"');
    expect(mcp).toContain('href="/api/mcp/server-card"');
    expect(mcp).toContain('href="/.well-known/oauth-protected-resource/api/mcp"');
});

test('the compatibility manifest advertises the same public endpoint as the Server Card', async ({ request, baseURL }) => {
    const path = '/.well-known/mcp.json';
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    expect(response.headers()).toMatchObject({
        'content-type': 'application/json',
        'access-control-allow-origin': '*',
        'cache-control': 'public, max-age=3600',
        'x-content-type-options': 'nosniff'
    });
    const card = await (await request.get('/api/mcp/server-card')).json();
    expect(await response.json()).toEqual({
        schema_version: '2026-01', name: card.title, description: card.description, homepage: baseURL + '/',
        llms_txt: baseURL + '/llms.txt', llms_full_txt: baseURL + '/llms-full.txt',
        server_card: baseURL + '/api/mcp/server-card',
        endpoints: [{ name: 'mcp', method: 'POST', url: card.remotes[0].url, transport: 'streamable-http',
            description: expect.stringContaining('Authenticate') }]
    });
    expect((await request.get(path, { headers: { 'If-None-Match': response.headers().etag! } })).status()).toBe(304);
    expect((await request.fetch(path, { method: 'OPTIONS' })).status()).toBe(204);
});
