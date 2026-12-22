import { brand } from '@uier/brand';
import { Button } from '@uier/ui-primitives/Button';
import { InlineLink, NumberedList, PageHeader, PageSection, Panel, Tile } from '@/src/components/marketing/ContentPage';
import { KnownPageLinks, KnownPages } from '@/src/knownPages';
import { developerToolsPage, openApiPath } from '@/src/lib/developerPages';
import { publicPageMetadata } from '@/src/lib/metadata';

export const metadata = publicPageMetadata(developerToolsPage.path, developerToolsPage);

export default function DeveloperTools() {
    return <main className="flex flex-col pb-16">
        <PageHeader title={developerToolsPage.title} lead={developerToolsPage.description}>
            <Button variant="solid" size="lg" href={KnownPageLinks.account('api-tokens')}>Create an API token</Button>
        </PageHeader>
        <PageSection id="quickstart" title="Choose how to connect" lead="Choose the projects and operations the connection needs. You can revoke access from your account.">
            <Panel className="md:grid-cols-2">
                <Tile title="REST API">
                    <p>Use the REST API from your application or CI to list feedback, post a reply or update a thread’s status. In Account → API tokens, select a project and keep the default read permission for your first request.</p>
                    <p><InlineLink href={KnownPages.DeveloperApi}>uier REST API reference</InlineLink> · <InlineLink href={openApiPath}>OpenAPI document</InlineLink></p>
                </Tile>
                <Tile title="MCP server">
                    <p>Use MCP when a coding agent needs the discussion and reproduction context behind a website or file review. Connect with browser sign-in or a scoped access token, depending on your client.</p>
                    <p><InlineLink href={KnownPages.McpServer}>uier MCP server</InlineLink> · <InlineLink href={KnownPages.McpGuide}>MCP quickstart</InlineLink></p>
                </Tile>
            </Panel>
        </PageSection>
        <PageSection id="sandbox" title="Run a local sandbox" lead="Run the same API and MCP server with test data stored in memory on your machine.">
            <NumberedList items={[
                <>Clone the <InlineLink href={brand.repository}>uier repository</InlineLink>. With Node.js 26 and pnpm, run <code>pnpm install</code> and <code>pnpm dev</code> from its root. Use a fresh checkout with both <code>COSMOSDB_CONNECTION_STRING</code> and <code>COSMOSDB_ENDPOINT</code> unset.</>,
                <>Open <code>http://localhost:4004/app</code>, sign in with the code displayed locally and create a test project. In Account → API tokens, select the test project and create a token with the default <code>feedback:read</code> permission. For MCP, open Account → Coding agents → Show access tokens and make the same selection there.</>,
                <>For REST, set <code>UIER_API_TOKEN</code> to your local REST token and run the request below. For MCP, point your client at <code>http://localhost:4004/api/mcp</code> and run <code>tools/list</code> before signing in. Use the local MCP token to call <code>list_projects</code>. Both project lists should include your test project.</>
            ]} />
            <pre tabIndex={0} aria-label="List local projects" className="overflow-x-auto rounded-lg border bg-muted p-4 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
                <code>{'curl --fail-with-body http://localhost:4004/api/v1/projects \\\n  -H "Authorization: Bearer $UIER_API_TOKEN"'}</code>
            </pre>
            <p className="text-sm text-muted-foreground">Restart the local server to clear test projects and tokens. See the <InlineLink href={`${brand.repository}/blob/main/docs/development.md#local-development`}>local development guide</InlineLink>.</p>
        </PageSection>
        <PageSection id="access" title="Free access" lead={brand.pricing}>
            <p>Sign in to create a project and issue API tokens yourself. <InlineLink href={KnownPages.App}>Open your account</InlineLink>.</p>
        </PageSection>
    </main>;
}
