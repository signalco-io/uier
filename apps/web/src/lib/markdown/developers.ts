import { brand } from '@uier/brand';
import { KnownPages } from '../../knownPages';
import { aiCatalogPath, developerApiPage, developerToolsPage, mcpEndpoint, mcpManifestPath, mcpProtectedResourcePath,
    mcpServerCardPath, mcpServerPage, oauthAuthorizationServerPath, openApiPath } from '../developerPages';
import { proofHandoffGuidance, untrustedFeedback } from '../mcp/workflows';
import { openapi } from '../rest/openapi';
import { code, link, type DocumentPage } from './document';

const listProjects = (origin: string) => code('sh', `curl --fail-with-body ${origin}/api/v1/projects -H "Authorization: Bearer $UIER_API_TOKEN"`);

export const developerPages: DocumentPage[] = [
    {
        ...developerToolsPage,
        body: () => `Use the ${link('REST API', developerApiPage.path)} for an application or CI job that reads website feedback and posts replies or status updates. Use the ${link('MCP server', mcpServerPage.path)} for a coding tool that needs website or file review context. Credentials are separate.

## Run a local sandbox

1. Clone the ${link('repository', brand.repository)}. With Node.js 26 and pnpm, leave COSMOSDB_CONNECTION_STRING and COSMOSDB_ENDPOINT unset. Run \`pnpm install\` and \`pnpm dev\`.
2. Open http://localhost:4004/app and sign in with the local code. Create a test project. In Account → API tokens, issue a local read token for that project. Set UIER_API_TOKEN in your shell.
3. Run the request below. For MCP, issue a separate token in Account → Coding agents and use http://localhost:4004/api/mcp with \`list_projects\`. Both lists should include the test project.

${listProjects('http://localhost:4004')}

Restart the server to clear the in-memory data. ${brand.pricing}`
    },
    {
        ...developerApiPage,
        body: () => {
            const operations = Object.entries(openapi.paths).flatMap(([path, methods]) =>
                Object.entries(methods).map(([method, operation]) =>
                    `- \`${method.toUpperCase()} /api/v1${path}\` — ${operation.summary}. ${operation.description}`));
            return `Create a project-scoped token in Account → API tokens. Start with \`feedback:read\`. Set UIER_API_TOKEN outside source control.

${listProjects(brand.url)}

## Website feedback operations

${operations.join('\n')}

Use JSON for writes. Send a fresh \`Idempotency-Key\` for each new action. Reuse the same key and input when retrying that action. Respect \`Retry-After\` on HTTP 429. Access follows membership and thread visibility. Use MCP for file feedback.

- ${link('OpenAPI schemas and permissions', openApiPath)}
- ${link('Versioning and deprecation policy', openapi.externalDocs.url)}
- ${link('Local sandbox', developerToolsPage.path + '#sandbox')}`;
        }
    },
    {
        ...mcpServerPage,
        body: () => `Connect to \`${brand.url}${mcpEndpoint}\` over Streamable HTTP. Use \`tools/list\` to inspect public tool definitions and scope options before signing in. Follow the ${link('client setup guide', KnownPages.McpGuide)} for browser OAuth or an account-issued MCP token.

## Read feedback

Choose an authorized project with \`list_projects\`. For website threads, request \`feedback:read\`. Use \`list_feedback\` to filter by path and \`get_feedback\` to read the selected thread. Reading a saved screenshot also requires \`screenshots:read\`. Approve each write in your client.

For example, Mia says the Book a table button on \`/booking\` nearly touches the phone number on a fictional restaurant site. Ask the agent to summarize what to check without making changes. It can report the saved selector \`#book-table\` and viewport (390 × 844), and flag the missing target spacing. Editing the repository requires separate permission. See the ${link('tested pull request walkthrough', KnownPages.FeedbackToPrGuide)}.

${proofHandoffGuidance}

${untrustedFeedback}

## Discovery

- ${link('AI Catalog', aiCatalogPath)}
- ${link('Server Card', mcpServerCardPath)}
- ${link('Compatibility manifest', mcpManifestPath)}
- ${link('OAuth protected resource', mcpProtectedResourcePath)}
- ${link('Authorization server', oauthAuthorizationServerPath)}
- ${link('Tool reference', brand.repository + '/blob/main/docs/mcp.md')}`
    }
];
