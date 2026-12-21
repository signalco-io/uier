import { KnownPages } from '@/src/knownPages';

export const openApiPath = '/api/v1/openapi.json';
export const mcpEndpoint = '/api/mcp';
export const mcpManifestPath = '/.well-known/mcp.json';
export const instructionsPath = '/llms.txt';
export const fullInstructionsPath = '/llms-full.txt';
export const aiCatalogPath = '/.well-known/ai-catalog.json';
export const mcpServerCardPath = `${mcpEndpoint}/server-card`;
export const mcpProtectedResourcePath = `/.well-known/oauth-protected-resource${mcpEndpoint}`;
export const oauthAuthorizationServerPath = '/.well-known/oauth-authorization-server';

export const developerToolsPage = {
    path: KnownPages.DeveloperTools,
    title: 'Developer tools',
    searchTitle: 'Website feedback API, MCP and developer sandbox',
    description: 'Connect an integration or coding agent to uier and test it in a local sandbox.'
} as const;

export const developerApiPage = {
    path: KnownPages.DeveloperApi,
    title: 'uier REST API reference',
    description: 'Read project feedback, post replies and update thread statuses with a scoped API token.'
} as const;

export const mcpServerPage = {
    path: KnownPages.McpServer,
    title: 'uier MCP server',
    searchTitle: 'Website feedback MCP server for coding agents',
    description: 'Bring website and file feedback into your coding agent with the uier MCP server.'
} as const;
