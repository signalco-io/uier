import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { expect, test } from '@playwright/test';
import { mcpScopes } from '../src/lib/mcp/scopes';
import { toolScopes } from '../src/lib/mcp/toolScopes';

const endpoint = '/api/mcp';
const headers = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
const rpc = (method: string, params?: object) => ({ jsonrpc: '2.0', id: 1, method, params });
const tool = (name: string, args: object = {}) => rpc('tools/call', { name, arguments: args });
const assetId = 'c85f173b-4e71-44a7-a900-24df95faa4a0';

test('the MCP Registry can read the public domain proof without a redirect', async ({ request }) => {
    const response = await request.get('/.well-known/mcp-registry-auth', { maxRedirects: 0 });
    expect(response.status()).toBe(200);
    const proof = await response.text();
    expect(proof).toMatch(/^v=MCPv1; k=ed25519; p=[A-Za-z0-9+/]{43}=\n?$/);
    const key = proof.trim().split('p=')[1]!;
    expect(Buffer.from(key, 'base64').toString('base64')).toBe(key);
});

test('legacy and modern clients discover the same tool definitions with no credentials', async ({ baseURL }) => {
    const url = new URL(endpoint, baseURL);
    const catalogs = [];
    for (const mode of ['legacy', 'auto'] as const) {
        const client = new Client({ name: 'public-discovery', version: '1.0.0' }, { versionNegotiation: { mode } });
        const transport = new StreamableHTTPClientTransport(url);
        await client.connect(transport);
        try {
            expect(client.getNegotiatedProtocolVersion() === '2026-07-28').toBe(mode === 'auto');
            expect(client.getServerCapabilities()).toMatchObject({
                tools: { listChanged: false }, prompts: { listChanged: false }, resources: { listChanged: false },
                extensions: { 'io.modelcontextprotocol/events': {} }
            });
            const { tools } = await client.listTools();
            expect(tools.map(item => item.name).sort()).toEqual(Object.keys(toolScopes).sort());
            for (const item of tools) {
                expect(item.inputSchema.type).toBe('object');
                const schemes = toolScopes[item.name as keyof typeof toolScopes].map(scopes => ({ type: 'oauth2', scopes }));
                expect(item._meta?.securitySchemes).toEqual(schemes);
                expect(schemes.every(scheme => scheme.scopes.every(scope => mcpScopes.includes(scope)))).toBe(true);
            }
            expect(tools.find(item => item.name === 'show_feedback')?._meta?.ui).toEqual({ resourceUri: 'ui://uier/thread-v1.html' });
            catalogs.push(tools);
        } finally { await client.close(); }
    }
    expect(catalogs[0]).toEqual(catalogs[1]);
});

test('anonymous discovery challenges only protected operations and keeps the original security checks', async ({ request, baseURL }) => {
    const metadata = new URL('/.well-known/oauth-protected-resource/api/mcp', baseURL).href;
    const cases = [
        { data: tool('list_projects'), scope: 'feedback:read' },
        { data: tool('get_feedback', { assetId }), scope: 'proofs:read' },
        { data: tool('reply_to_feedback'), scope: 'feedback:read feedback:reply' },
        { data: tool('reply_to_feedback', { assetId }), scope: 'proofs:read feedback:reply' },
        { data: tool('begin_proof_upload', { assetId }), scope: 'proofs:read proofs:upload' },
        { data: tool('create_access_token'), scope: 'feedback:read tokens:create' },
        { data: tool('create_access_token', { name: 'Proof reader', workspaceId: 'w_test', projectIds: ['abcdefghijkl'],
            scopes: ['proofs:read'], days: 7, idempotencyKey: 'sandbox-receipt-1' }), scope: 'feedback:read proofs:read tokens:create' },
        { data: rpc('resources/list'), scope: 'feedback:read' },
        { data: rpc('resources/read', { uri: 'ui://uier/thread-v1.html' }), scope: 'feedback:read' },
        { data: rpc('prompts/list'), scope: 'feedback:read' },
        { data: rpc('events/list'), scope: 'feedback:read' },
        { data: rpc('skills/list'), scope: 'feedback:read' },
        { data: [rpc('tools/list'), tool('list_projects')], scope: 'feedback:read' }
    ];
    for (const { data, scope } of cases) {
        const response = await request.post(endpoint, { headers, data });
        expect(response.status(), JSON.stringify(data)).toBe(401);
        expect(response.headers()).toMatchObject({
            'www-authenticate': `Bearer realm="uier MCP", resource_metadata="${metadata}", scope="${scope}"`,
            'cache-control': 'private, no-store'
        });
        expect(await response.json()).toMatchObject({ error: 'sign_in_required' });
    }

    const listing = rpc('tools/list');
    const invalid = await request.post(endpoint, { headers: { ...headers, Authorization: 'Bearer invalid' }, data: listing });
    expect(invalid.status()).toBe(401);
    expect(invalid.headers()['www-authenticate']).toContain('error="invalid_token"');
    expect((await request.post(endpoint, { headers: { ...headers, Origin: 'https://other.example' }, data: listing })).status()).toBe(403);
    const spoofed = await request.post(endpoint, { headers: { ...headers, 'Mcp-Method': 'tools/list' }, data: tool('list_projects') });
    expect(spoofed.status()).toBe(401);
    expect((await request.post(endpoint, { headers, data: Buffer.from('{') })).status()).toBe(400);
    expect((await request.post(endpoint, { headers, data: { ...listing, params: { padding: 'x'.repeat(16_384) } } })).status()).toBe(413);
    const stream = await request.get(endpoint, { headers: { Accept: 'text/event-stream' } });
    expect(stream.status()).toBe(405);
    expect(stream.headers().allow).toBe('POST');
    expect(stream.headers()['www-authenticate']).toBeUndefined();
});
