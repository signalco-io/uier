import { Logo } from '@uier/brand/Logo';
import { KnownPageLinks, KnownPages } from '@/src/knownPages';
import { InlineLink } from '@/src/components/marketing/ContentPage';
import { developerApiPage, openApiPath } from '@/src/lib/developerPages';
import { publicPageMetadata } from '@/src/lib/metadata';
import { Reference } from './Reference';

export const metadata = publicPageMetadata(developerApiPage.path, developerApiPage);

export default function DeveloperApiPage() {
    return <>
        <header className="mx-auto flex max-w-5xl flex-col items-start gap-4 px-6 py-8">
            <a href={KnownPages.Landing} aria-label="uier"><Logo /></a>
            <h1 className="text-3xl font-semibold">{developerApiPage.title}</h1>
            <p>Create a read-only token in <InlineLink href={KnownPageLinks.account('api-tokens')}>Account → API tokens</InlineLink> and choose a project.
                Set <code>UIER_API_TOKEN</code> in your environment, then list the projects the token can access.</p>
            <pre className="w-full overflow-x-auto rounded-lg border bg-muted p-4 text-sm"><code>{'curl https://uier.io/api/v1/projects \\\n  -H "Authorization: Bearer $UIER_API_TOKEN"'}</code></pre>
            <div className="flex flex-wrap gap-x-4 gap-y-2">
                <InlineLink href={openApiPath}>Download the OpenAPI document</InlineLink>
                <InlineLink href={`${KnownPages.DeveloperTools}#sandbox`}>Run a local sandbox</InlineLink>
                <InlineLink href="#deprecation-policy">API versioning and deprecation policy</InlineLink>
            </div>
        </header>
        <Reference />
        <section id="deprecation-policy" aria-labelledby="deprecation-policy-title" className="mx-auto flex max-w-5xl flex-col gap-3 px-6 py-8">
            <h2 id="deprecation-policy-title" className="text-xl font-semibold">API versioning and deprecation policy</h2>
            <p>The current REST API is <code>/api/v1</code>. Compatible changes, such as new optional response fields, can arrive in v1. Breaking changes to the public contract use a new major version in the URL.</p>
            <p>When an operation or version is deprecated, this reference and the OpenAPI document will identify the affected operations and explain how to migrate. Affected responses will use the <code>Deprecation</code> header for the deprecation date and <code>Sunset</code> once a retirement date is set. Use the published replacement before the sunset date.</p>
            <p>Leaving v1 for a new major version requires changing the base URL in your integration. The current v1 reference lists no scheduled retirement.</p>
        </section>
    </>;
}
