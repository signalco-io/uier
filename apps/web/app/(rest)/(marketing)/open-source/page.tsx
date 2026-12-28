import { KnownPages } from '@/src/knownPages';
import { publicPageMetadata } from '@/src/lib/metadata';
import { Button } from '@uier/ui-primitives/Button';
import { kitLicense, kitPackages } from '@uier/ui-primitives/notice';
import { brand } from '@uier/brand';
import { InlineLink, PageHeader, PageSection, Panel, Tile } from '../../../../src/components/marketing/ContentPage';
import { openSourcePage } from './summary';

export const metadata = publicPageMetadata(openSourcePage.path, openSourcePage);

// Licenses as declared in each package.json and the root LICENSE. Keep this table in step with them
// (and with the README "License" section).

const blob = (path: string) => `${brand.repository}/blob/main/${path}`;
const tree = (path: string) => `${brand.repository}/tree/main/${path}`;

const packages = [
    {
        path: 'apps/web',
        what: `The ${brand.domain} website, the comments API and the published /toolbar.js`,
        license: 'AGPL-3.0-only',
        licenseHref: blob('LICENSE')
    },
    {
        path: 'apps/extension',
        what: 'The browser extension for Chrome and Edge',
        license: 'AGPL-3.0-only',
        licenseHref: blob('apps/extension/package.json')
    },
    {
        path: 'apps/extension-firefox',
        what: 'The browser extension for Firefox',
        license: 'AGPL-3.0-only',
        licenseHref: blob('apps/extension-firefox/package.json')
    },
    {
        path: 'packages/extension',
        what: 'Shared code for the browser extensions',
        license: 'AGPL-3.0-only',
        licenseHref: blob('packages/extension/package.json')
    },
    {
        path: 'packages/toolbar',
        what: 'The review toolbar that runs on the reviewed page',
        license: 'MIT',
        licenseHref: blob('packages/toolbar/package.json')
    },
    {
        path: 'packages/ui-primitives',
        what: 'The UI kit of the public pages and the toolbar, with the packages beside it',
        license: 'MIT',
        licenseHref: blob('packages/ui-primitives/LICENSE')
    },
    {
        path: 'packages/brand',
        what: 'Design tokens, the logo components and assets, and BRAND.md',
        license: 'MIT',
        licenseHref: blob('packages/brand/package.json')
    },
    {
        path: 'infra',
        what: 'The Pulumi program for hosting, DNS and the database',
        license: 'MIT',
        licenseHref: blob('infra/package.json')
    }
];

export default function OpenSourcePage() {
    return (
        <main className="flex flex-col pb-16">
            <PageHeader
                title={openSourcePage.title}
                lead={<>{brand.name} is an open-source website feedback tool that lets you <InlineLink href={KnownPages.PinnedComments}>pin a comment</InlineLink> to a button or selected text on a live page.</>}>
                <p className="text-base leading-relaxed text-muted-foreground">
                    Try a draft without an account. Choose <strong className="font-medium">Discard</strong> to close it without posting. Guest comments posted on the demo page are public.
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                    <Button variant="solid" size="lg" href={brand.repository}>View on GitHub</Button>
                    <Button variant="outlined" size="lg" href={`${KnownPages.PinnedComments}#try-it`}>Try a draft</Button>
                </div>
            </PageHeader>

            <PageSection
                id="run-locally"
                title="Run it locally"
                lead={<>Try the <InlineLink href={`${KnownPages.DeveloperTools}#sandbox`}>local sandbox</InlineLink> without database or email credentials.</>}>
                <div className="flex flex-col gap-3 leading-relaxed">
                    <p>Follow the <InlineLink href={`${brand.repository}#run-locally`}>setup commands</InlineLink> for the Node.js 26 release in <InlineLink href={blob('.nvmrc')}>.nvmrc</InlineLink> and pnpm through Corepack. Run <code className="font-mono text-sm">pnpm install</code> and <code className="font-mono text-sm">pnpm dev</code> from the repository root, then open <code className="font-mono text-sm">localhost:4004</code>.</p>
                    <p>The sandbox keeps test projects and comments in memory. Restarting the server clears them. The web app requires Cosmos DB in production.</p>
                    <p className="text-sm text-muted-foreground">Read the <InlineLink href={KnownPages.DeveloperTools}>developer guide</InlineLink> or try the <InlineLink href={KnownPages.McpServer}>MCP server</InlineLink> with a coding agent.</p>
                </div>
            </PageSection>

            <PageSection
                id="licenses"
                title="Licenses"
                lead={<>The web app, comments API and browser extensions use the GNU Affero General Public License. The toolbar package, UI kit, brand and infrastructure use the MIT license. Each package declares its license in its <code className="font-mono text-[0.875em]">package.json</code>. The root <InlineLink href={blob('LICENSE')}>LICENSE</InlineLink> (AGPL-3.0) covers files without their own license.</>}>
                <Panel as="ul">
                    {packages.map(item => (
                        <li key={item.path} className="flex flex-col gap-1 p-6 md:flex-row md:items-baseline md:gap-6">
                            <a href={tree(item.path)} className="font-mono text-sm font-medium underline decoration-border underline-offset-4 hover:decoration-foreground md:w-44 md:shrink-0">{item.path}</a>
                            <span className="text-sm text-muted-foreground md:flex-1">{item.what}</span>
                            <a href={item.licenseHref} className="text-sm font-medium underline decoration-border underline-offset-4 hover:decoration-foreground">{item.license}</a>
                        </li>
                    ))}
                </Panel>
                <Panel className="md:grid-cols-2">
                    <Tile title="MIT: the toolbar, the UI kit, the brand, the infrastructure">
                        <p>Use, change and ship them anywhere, in open or closed products, as long as you keep the copyright and license notice.</p>
                    </Tile>
                    <Tile title="AGPL-3.0: the web app and browser extensions">
                        <p>Run, change and share it freely. If you let people use a changed version over a network, you must offer them its source code under the same license.</p>
                    </Tile>
                </Panel>
                <p className="max-w-[720px] text-sm text-muted-foreground">
                    This is a summary. The license texts decide: <InlineLink href="https://www.gnu.org/licenses/agpl-3.0.html">GNU AGPL-3.0</InlineLink> and <InlineLink href="https://opensource.org/license/mit">MIT</InlineLink>.
                </p>
            </PageSection>

            <PageSection
                id="third-party"
                title="Third-party notices"
                lead={<>The UI kit is based on <InlineLink href="https://github.com/signalco-io/signalco">signalco&rsquo;s UI packages</InlineLink>, used under the MIT license. This notice ships with the website, the toolbar script and the browser extensions.</>}>
                <Panel>
                    <Tile title="UI kit">
                        <p className="font-mono text-xs">{kitPackages.join(', ')}</p>
                        <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed">{kitLicense.trim()}</pre>
                    </Tile>
                </Panel>
            </PageSection>

            <PageSection
                id="contribute"
                title="Contribute"
                lead={<>Bug reports, ideas and pull requests are welcome. The <InlineLink href={blob('CONTRIBUTING.md')}>contributing guide</InlineLink> covers setup, conventions and what a pull request needs.</>}>
                <Panel className="md:grid-cols-2">
                    <Tile title="Report a problem">
                        <p>Open an <InlineLink href={brand.issues}>issue on GitHub</InlineLink>. Security problems go to <InlineLink href={`mailto:${brand.contact.security}`}>{brand.contact.security}</InlineLink> instead.</p>
                    </Tile>
                    <Tile title="Open a pull request">
                        <p>Against <code className="font-mono">main</code>, with Conventional Commits. Typecheck, build and end-to-end tests run on every pull request.</p>
                    </Tile>
                </Panel>
            </PageSection>
        </main>
    );
}
