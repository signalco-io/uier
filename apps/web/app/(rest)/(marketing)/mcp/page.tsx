import { brand } from '@uier/brand';
import { Button } from '@uier/ui-primitives/Button';
import { InlineLink, NumberedList, PageHeader, PageSection } from '@/src/components/marketing/ContentPage';
import { KnownPages } from '@/src/knownPages';
import { aiCatalogPath, mcpEndpoint, mcpProtectedResourcePath, mcpServerCardPath, mcpServerPage } from '@/src/lib/developerPages';
import { publicPageMetadata } from '@/src/lib/metadata';

export const metadata = publicPageMetadata(mcpServerPage.path, mcpServerPage);

export default function McpServer() {
    return <main className="flex flex-col pb-16">
        <PageHeader title={mcpServerPage.title} lead={mcpServerPage.description}>
            <Button variant="solid" size="lg" href={KnownPages.McpGuide}>Set up a coding client</Button>
        </PageHeader>
        <PageSection id="when-to-use" title="When to use it" lead="Use MCP when your agent needs the context a reviewer left on a page or file.">
            <p>Read the selected thread before reproducing a bug, find comments about the page you are changing, or read the discussion on a file revision. With the corresponding permission, an agent can also reply, assign feedback or update its status.</p>
        </PageSection>
        <PageSection id="connect" title="Connect and read a thread" lead={<>The Streamable HTTP endpoint is <code className="break-all font-mono text-sm">{brand.url}{mcpEndpoint}</code>.</>}>
            <NumberedList items={[
                <>Follow the <InlineLink href={KnownPages.McpGuide}>setup guide</InlineLink> for Claude Code, Codex or Grok Build. Authorize the project and the read permission you need. Use <code>feedback:read</code> for website feedback or <code>proofs:read</code> for file feedback.</>,
                <>Once connected, call <code>tools/list</code> to read the tool definitions. Each tool call checks the connection’s permissions. Call <code>list_projects</code> to find the project and check access.</>,
                <>For a website, call <code>list_feedback</code> and <code>get_feedback</code> with the returned IDs. For a file, use <code>list_proof_files</code> and <code>list_proof_threads</code> to select the file and thread.</>
            ]} />
        </PageSection>
        <PageSection id="discovery" title="Server discovery" lead="The public server card identifies the endpoint. OAuth resource metadata lists the available permissions.">
            <ul className="flex flex-col gap-2">
                <li><InlineLink href={aiCatalogPath}>AI Catalog</InlineLink></li>
                <li><InlineLink href={mcpServerCardPath}>MCP server card</InlineLink></li>
                <li><InlineLink href={mcpProtectedResourcePath}>OAuth protected resource metadata</InlineLink></li>
                <li><InlineLink href={`${brand.repository}/blob/main/docs/mcp.md`}>MCP tool and protocol reference</InlineLink></li>
                <li><InlineLink href={`${KnownPages.DeveloperTools}#sandbox`}>Local sandbox setup</InlineLink></li>
            </ul>
        </PageSection>
    </main>;
}
