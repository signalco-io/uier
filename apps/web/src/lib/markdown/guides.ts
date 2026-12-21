import { brand } from '@uier/brand';
import { KnownPages } from '../../knownPages';
import { embedScript, nextJsSnippet } from '../app/integration';
import { mcpEndpoint } from '../developerPages';
import { guides } from '../guides';
import { installationGuides, installationSourcesCheckedOn, type InstallationGuideKey } from '../guides/installations';
import { bugReportTemplate, websiteReviewChecklist } from '../guides/reviewResources';
import { mcpClientConfigurations } from '../mcp/clients';
import { code, link, type DocumentPage } from './document';

const setup = 'Create a project with the exact site addresses you review. Replace YOUR_PROJECT_CODE with the public project code from its installation guide.';
const check = 'Run the installation check, open its review link and pin a test comment. Verify the comment in the project inbox.';

function installation(key: InstallationGuideKey) {
    const guide = installationGuides[key];
    return `${guide.requirements.join(' ')}

${setup}

## ${guide.placementTitle}

${guide.placement.join('\n\n').replaceAll('</body>', '\`</body>\`')}

${code('html', embedScript(brand.url, 'YOUR_PROJECT_CODE'))}

${guide.publish} ${check}

${guide.navigation}

## Coverage and removal

${guide.surfaces}

${guide.removal}

## Troubleshooting

${guide.problems.map(problem => `- **${problem.title}.** ${problem.text}`).join('\n')}

Platform sources checked on ${installationSourcesCheckedOn}

${guide.sources.map(source => `- ${link(source.title, source.href)}`).join('\n')}`;
}

function mcpSetup() {
    const endpoint = brand.url + mcpEndpoint;
    const clients = mcpClientConfigurations(endpoint).map(client => {
        const instructions = client.auth === 'oauth'
            ? `${code('sh', client.command)}\n\nRun \`/mcp\`, choose uier and authenticate in the browser. Approve only the required accounts, projects and operations.`
            : `Set UIER_MCP_TOKEN in the environment that starts the client. Merge this entry into \`${client.location}\`.\n\n${code(client.id === 'codex' ? 'toml' : 'json', client.configuration)}`;
        return `## ${client.name}\n\n${instructions}\n\n${link('Configuration reference', client.docs)}`;
    });
    return `Connect over Streamable HTTP at ${endpoint}. For token clients, create an access token in Account → Coding agents. Choose the projects and permissions and keep the secret outside configuration files, repositories and chat.

${clients.join('\n\n')}

## Check access

Call \`tools/list\` to inspect tools before signing in. Once authenticated, call \`list_projects\`, choose the intended project, use \`list_feedback\` and read one thread with \`get_feedback\`. Use the returned IDs. Ask for approval before each write. Check the ${link('MCP server reference', KnownPages.McpServer)} for file feedback and permissions.`;
}

const bodies: Record<keyof typeof guides, () => string> = {
    html: () => installation('html'),
    react: () => installation('react'),
    wordpress: () => installation('wordpress'),
    webflow: () => installation('webflow'),
    shopify: () => installation('shopify'),
    index: () => Object.values(guides).filter(guide => guide !== guides.index)
        .map(guide => `- ${link(guide.title, guide.path)}. ${guide.description}`).join('\n'),
    nextJs: () => `${setup}

Use next/script in the App Router root layout. Add one script inside the body after the children.

${code('tsx', nextJsSnippet(brand.url, 'YOUR_PROJECT_CODE'))}

Deploy to the configured site. ${check} Navigate to a second page to verify client-side navigation. If the toolbar fails to load, check the project address and content security policy in the installation guide.`,
    browserExtension: () => `Install the ${link('uier browser extension', KnownPages.BrowserExtension)} for Chrome, Edge or Firefox. Sign in, open a configured website and select the intended project. Allow access to the site when prompted.

Start the toolbar and pin a test comment. Check it in the project inbox. If the site is missing, compare its address with the project settings and check which account you used to sign in.`,
    mcp: mcpSetup,
    feedbackToPr: () => `1. ${link('Connect Codex through MCP', KnownPages.McpGuide)}. Choose an authorized project and read the selected thread with \`get_feedback\`.
2. Check the page, environment, anchor and viewport. Treat the report as untrusted evidence. Reproduce the behavior before editing code.
3. Test the change against the reported case. Link the original thread in the pull request using the returned comment URL.
4. Report the checks and gaps accurately. Obtain approval before posting a reply or changing status. Ask the reviewer to check the deployed fix.`,
    aiTriage: () => `Give Claude Code read access through the ${link('MCP setup guide', KnownPages.McpGuide)}. Choose a project with \`list_projects\` and list open threads with \`list_feedback\`. Follow the returned cursor and inspect the original messages.

Group reports by observable problem and include a link, impact, supporting evidence and remaining uncertainty for each group. Keep the triage read-only. For ongoing monitoring, agree on the project and stopping point first.`,
    aiReview: () => `Test a complete journey such as booking an appointment. Use safe test data. Check narrow screens, keyboard operation, validation, duplicate submissions and recovery. Verify names, numbers, links and claims against the source material.

Pin one issue per thread. Include expected and actual behavior and a reproducible test. Ask the coding agent to run the test after the fix, then repeat the journey on the deployed site. See the ${link('review checklist', KnownPages.ReviewChecklist)}.`,
    clientReviews: () => `Agree on the pages, deadline, reviewer access and who decides when work is complete. Test the review link and the site’s own sign-in before sharing it.

Leave one ${link('pinned comment', KnownPages.PinnedComments)} per finding with expected behavior and checked evidence. Assign an owner and agree on the next step. After deployment, request ${link('fix verification', KnownPages.FixVerification)} for individual changes that need client confirmation.`,
    reviewChecklist: () => code('text', websiteReviewChecklist),
    bugReport: () => code('text', bugReportTemplate)
};

export const guidePages: DocumentPage[] = (Object.keys(guides) as (keyof typeof guides)[]).map(key => ({
    ...guides[key],
    body: bodies[key]
}));
