import { ArrowRight, Check, CircleHelp, CircleMinus, Info } from 'lucide-react';
import { Button } from '@uier/ui-primitives/Button';
import { KnownPageLinks, KnownPages } from '@/src/knownPages';
import { InlineLink, PageHeader, PageSection, Panel, StepsPanel, Tile } from '../ContentPage';
import { ComparisonCover } from './ComparisonCover';
import { MarkerSidebarExample } from './MarkerSidebarExample';
import { WorkflowPicture } from './WorkflowPicture';
import {
    bugherdCheckout,
    competitors, competitorSlugs, dimensions, markerBooking, matrixPrompts, overviewReview, pairMetadata, pastelEmail, pastelSites,
    pricingReview, reviewAnswer, reviewCases, reviewQuestion, ruttlBooking, ruttlSite, siteChoices,
    uier, uierHtmlGuestReview, uierProofFormats, uierProofSources, walkthroughs, workflowChoices,
    type CompetitorSlug, type Fact, type Product, type Support
} from './content';

const statusIcons = { yes: Check, limited: Info, no: CircleMinus, unknown: CircleHelp };
const statusLabels: Record<Support, string> = { yes: 'Available', limited: 'Has limits', no: 'Not supported', unknown: 'Not verified' };
const choiceTitles: Record<CompetitorSlug, string> = {
    bugherd: 'Choose BugHerd for custom task workflows',
    'marker-io': 'Choose Marker.io for bug reproduction',
    usersnap: 'Survey diners in Usersnap',
    pastel: 'Share a website canvas in Pastel',
    userback: 'Check the access window in Userback',
    ruttl: 'Check the page count in ruttl'
};

function SupportIcon({ support }: { support: Support }) {
    const Icon = statusIcons[support];
    return <Icon size={16} strokeWidth={1.75} aria-hidden="true" className={`mt-0.5 shrink-0${support === 'yes' ? ' text-[hsl(var(--brand-success))]' : ''}`} />;
}

function FactCell({ fact, product, dimension, compact }: { fact: Fact; product: string; dimension: string; compact?: boolean }) {
    const detail = <>
        <p className="text-xs leading-relaxed text-muted-foreground">{fact.detail}</p>
        {fact.source && <a href={fact.source} aria-label={`${product}: source for ${dimension.toLowerCase()}`} className="inline-flex min-h-8 items-center text-xs font-medium underline decoration-border underline-offset-4 hover:decoration-foreground">Source</a>}
        {fact.additionalSource && <p className="text-xs"><InlineLink href={fact.additionalSource.url}>{fact.additionalSource.label}</InlineLink></p>}
    </>;
    return <td className="p-4 align-top">
        <div className="flex items-start gap-2"><SupportIcon support={fact.support} /><span className="text-sm font-medium"><span className="sr-only">{statusLabels[fact.support]}: </span>{fact.label}</span></div>
        {compact ? <details className="mt-2 text-xs"><summary className="cursor-pointer py-1 text-muted-foreground">Details</summary><div className="mt-2">{detail}</div></details> : <div className="mt-2 pl-6">{detail}</div>}
    </td>;
}

function FeatureMatrix({ products, compact = false }: { products: Product[]; compact?: boolean }) {
    return <div className="flex min-w-0 flex-col gap-4">
        <ul aria-label="Comparison key" className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
            {(Object.keys(statusLabels) as Support[]).map(support => <li key={support} className="flex items-start gap-1.5"><SupportIcon support={support} />{statusLabels[support]}</li>)}
        </ul>
        <p id="matrix-help" className="text-sm text-muted-foreground">{compact ? 'Scroll across for every tool. Open Details for scope and sources.' : 'Scroll across on a narrow screen.'} Has limits marks a narrower scope or a condition on plan, browser, project settings or input. Not verified means the sources leave support open.</p>
        {/* Keep the absolutely positioned screen-reader labels inside this scroll surface. */}
        <div role="region" aria-label="Feature comparison table" aria-describedby="matrix-help" tabIndex={0} className="relative min-w-0 max-w-full overflow-x-auto rounded-2xl border focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
            <table className={`w-full table-fixed border-collapse text-left ${compact ? 'min-w-[1440px]' : 'min-w-[600px]'}`}>
                <caption className="sr-only">Website feedback capabilities compared: {products.map(product => product.name).join(', ')}</caption>
                <thead className="bg-muted/50"><tr>
                    <th scope="col" className="w-44 p-4 text-sm font-medium">Workflow or feature</th>
                    {products.map(product => <th key={product.name} scope="col" className="p-4 text-base font-semibold">{product.name}</th>)}
                </tr></thead>
                <tbody>{dimensions.map(dimension => <tr key={dimension.id} className="border-t">
                    <th scope="row" className="p-4 align-top text-sm font-medium">{dimension.name}</th>
                    {products.map(product => <FactCell key={product.name} fact={product.facts[dimension.id]} product={product.name} dimension={dimension.name} compact={compact} />)}
                </tr>)}</tbody>
            </table>
        </div>
    </div>;
}

function MethodNote() {
    return <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">Written by uier. Dates beside individual sources apply to those sources. We compared documented capabilities. The examples illustrate workflows. Check current plan details at the linked sources. MCP access is available in several tools and does not automatically fix code.</p>;
}

function ProductChoice({ product, title, detail = product.bestFor }: { product: Product; title: string; detail?: string }) {
    return <div className="flex min-w-0 flex-col">
        <WorkflowPicture kind={product.kind} />
        <div className="flex flex-col gap-3 p-6">
            <span className="text-xs font-medium text-muted-foreground">{product.focus}</span>
            <h3 className="text-xl font-semibold tracking-tight">{title}</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">{detail}</p>
        </div>
    </div>;
}

function MonthlyPlans({ products, overview, uierSummary, review = overview ? overviewReview : pricingReview }: {
    products: Product[]; overview?: boolean; uierSummary?: string; review?: Product['reviewed'];
}) {
    return <PageSection id="pricing" title="Free plans and monthly prices" lead={
        <>
            {overview && <><span className="mb-2 block font-medium text-foreground">{reviewQuestion}</span>{reviewAnswer} </>}
            <span className={overview ? 'mt-4 block text-sm' : undefined}>We checked these examples on <time dateTime={review.date}>{review.label}</time> using monthly billing. Check each plan for extra seats, add-ons and regional pricing.</span>
        </>
    }>
        <Panel as="dl">
            {products.map(product => <div key={product.name} className="grid gap-2 p-6 sm:grid-cols-[8rem_1fr]">
                <dt className="font-medium">
                    {product.name}
                    {overview && <span className="block text-sm font-normal text-muted-foreground">{product.access.label}</span>}
                </dt>
                <dd className="text-sm leading-relaxed tabular-nums text-muted-foreground">
                    {product === uier && uierSummary && <p className="mb-2">{uierSummary}</p>}
                    {product.monthlyPlan}{' '}
                    {(overview || product === competitors.ruttl) && <p className="my-2">{product.access.detail}{product.access.source && <> <InlineLink href={product.access.source.url}>{product.access.source.label}</InlineLink></>}</p>}
                    <InlineLink href={product.pricingUrl}>Current {product.name} pricing</InlineLink>
                    {overview && product === uier && (
                        <p className="mt-2">Before self-hosting, check <InlineLink href={KnownPages.OpenSource}>uier’s licenses and local sandbox limits</InlineLink>.</p>
                    )}
                </dd>
            </div>)}
        </Panel>
    </PageSection>;
}

function ProductPracticalities({ product }: { product: Product }) {
    return <div className="flex min-w-0 flex-col gap-4 p-6">
        <h3 className="text-xl font-semibold tracking-tight">{product.name}</h3>
        <dl className="flex flex-col gap-5 text-sm leading-relaxed">
            <div><dt className="font-medium">Setup and reviewers</dt><dd className="mt-1 text-muted-foreground">{product.setup}</dd></div>
            <div><dt className="font-medium">Integrations</dt><dd className="mt-1 text-muted-foreground">{product.integrations} <InlineLink href={product.integrationUrl}>{product.name} integrations</InlineLink>{product === uier && <> · <InlineLink href={KnownPages.DeveloperApi}>REST API reference</InlineLink></>}</dd></div>
            <div><dt className="font-medium">Plan details</dt><dd className="mt-1 text-muted-foreground">{product.pricing}</dd></div>
        </dl>
    </div>;
}

function Sources({ products }: { products: Product[] }) {
    return <Panel className={products.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-2 lg:grid-cols-3'}>
        {products.map(product => <div key={product.name} className="p-6">
            <h3 className="text-base font-semibold">{product.name}</h3>
            <p className="mt-2 text-xs text-muted-foreground">General sources checked <time dateTime={product.reviewed.date}>{product.reviewed.label}</time>.</p>
            <ul className="mt-3 flex flex-col gap-3 text-sm">{product.sources.map(source => <li key={source.url}>
                <InlineLink href={source.url}>{source.label}</InlineLink>
                {source.reviewed && <span className="text-xs text-muted-foreground"> (checked <time dateTime={source.reviewed.date}>{source.reviewed.label}</time>)</span>}
            </li>)}</ul>
        </div>)}
    </Panel>;
}

function RelatedComparisons({ except }: { except?: CompetitorSlug }) {
    return <Panel className="sm:grid-cols-2">
        {competitorSlugs.filter(slug => slug !== except).map(slug => <div key={slug} className="flex flex-col gap-2 p-6">
            <h3 className="text-base font-semibold"><InlineLink href={KnownPageLinks.comparison(slug)}>uier vs {competitors[slug].name}</InlineLink></h3>
            <p className="text-sm leading-relaxed text-muted-foreground">{competitors[slug].bestFor}</p>
        </div>)}
        {except && !matrixPrompts[except] && <div className="flex flex-col gap-2 p-6"><h3 className="text-base font-semibold"><InlineLink href={KnownPageLinks.comparison('website-feedback-tools')}>Compare all seven tools</InlineLink></h3><p className="text-sm leading-relaxed text-muted-foreground">See capture, editing, proofing, workflow and research capabilities in one matrix.</p></div>}
    </Panel>;
}

function CheckoutReport() {
    const { title, situation, reviewed, questions, recording, review, recordingGuide } = bugherdCheckout;
    return <PageSection id="bugherd-vs-ybug" title={title} lead={situation} wide>
        <Panel className="md:grid-cols-2">
            {questions.map(question => <Tile key={question.title} title={question.title}>
                <p>{question.plan}</p>
                <p>{question.evidence}</p>
                <div className="flex flex-wrap gap-x-4 gap-y-2">
                    {question.sources.map(source => <InlineLink key={source.url} href={source.url}>{source.label}</InlineLink>)}
                </div>
            </Tile>)}
        </Panel>
        <div className="flex max-w-3xl flex-col gap-3 text-sm leading-relaxed text-muted-foreground">
            <p>{recording}</p>
            <p>{review} A project admin can enable <InlineLink href={KnownPages.FixVerification}>fix verification</InlineLink> so a named reviewer can check the deployed change.</p>
            <p>We checked monthly plans, capture guides and <InlineLink href={recordingGuide}>uier recording limits</InlineLink> on <time dateTime={reviewed.date}>{reviewed.label}</time>.</p>
        </div>
    </PageSection>;
}

const tradeoffs: Record<CompetitorSlug, { keep: string; withUier: string; test: string }> = {
    bugherd: {
        keep: 'Use BugHerd if your team depends on recorded audio, task due dates or custom Kanban columns. Premium and above add pre-report replay and console logs.',
        withUier: 'Both tools review PDFs, images and selected Figma screens. uier groups custom statuses under Open, In progress, Ready to verify and Done. Deadlines apply to file approval rounds. Tasks have no due dates.',
        test: 'Try one client review from first comment to a checked fix. If you review designs, try a Figma frame import and resync on a project with that format enabled. Check whether uier can send feedback to your team’s project tool or let you read it in your coding tool through MCP.'
    },
    'marker-io': {
        keep: 'Use Marker.io if replay, console/network evidence and scheduled monitoring are requirements.',
        withUier: 'uier supports screenshots, short screen recordings and browser context. Replay, console logs and network requests are unavailable. Page checks run on the reviewed page, with a manual TLS and certificate check for eligible public hostnames.',
        test: 'Report a real bug with the same browser and site login. Try a written reproduction and recording before replacing your existing diagnostics workflow.'
    },
    usersnap: {
        keep: 'Use Usersnap if your program needs satisfaction surveys, targeted feedback collection, public voting or product opportunities.',
        withUier: 'uier covers on-page review, short screen recordings and resolving the resulting threads. It has no survey builder, public request board, opportunity model or native mobile SDK.',
        test: 'Separate website review from product research. Try uier for the review portion while retaining the surveys, voting or mobile collection tools your team still needs.'
    },
    pastel: {
        keep: 'An agent can send HTML prototypes to Pastel through its CLI or MCP, then reuse the canvas link for revisions. Create a canvas from a test email or an EML upload. Version approvals are available on every plan, including Free.',
        withUier: `Search text in sanitized PDF previews. Interactive HTML ZIP uploads run on an isolated host. ${uierHtmlGuestReview} Email review accepts EML uploads. Resync a Figma frame under the same review link, even after a rename. Existing threads keep their original version and location. Named reviewers decide on the whole version in a separate approval round.`,
        test: 'Share an EML upload with a client, then upload a revision and ask your reviewers to decide on the new version. If you also review live websites, test the installation and login there.'
    },
    userback: {
        keep: 'Keep Userback when your product-feedback program relies on session replay, console/network evidence, surveys, a feature portal or its specific integration automations.',
        withUier: 'uier supports anchored review, drawings, saved message images, short recordings, custom statuses and agent access. It does not replace replay, developer diagnostics, surveys or a public request board.',
        test: 'Report a product bug in both tools. Compare the evidence a developer receives, check your plan’s feedback availability and test the destination. Use the same login and browser rather than assuming every capture path is equivalent.'
    },
    ruttl: {
        keep: 'Keep ruttl for its website project edit mode, task deadlines or specific integrations. Its web app projects provide a separate feedback workflow.',
        withUier: 'uier saves proposed text and supported styles on a single element for your team to implement in source. Enable PDF or image review in the project and collect approvals on a file version. Deadlines apply to approval rounds. Tasks have no due dates.',
        test: 'Try the same text and style proposal on a client page. Check how reviewers open it and hand off exact values. Test guest access and any login-protected pages with the intended installation. Confirm plan allowances for users, guests, storage and integrations.'
    }
};

const examples: Record<CompetitorSlug, { title: string; situation: string; alternative: string; review: string }> = {
    bugherd: {
        title: 'The booking deadline changes before launch',
        situation: 'A client wants “Book by Friday” changed to “Book by Thursday” on the catering page. The change needs to go live by noon.',
        alternative: 'Highlight the sentence and use Suggest edits. Assign the resulting task on the board and set its due date.',
        review: 'Select the element and use Suggest a change to preview the new text. Assign the thread, track noon in your task planner and ask the client to verify the published change if verification is enabled.'
    },
    'marker-io': markerBooking,
    usersnap: {
        title: 'Customers cannot find the menu filter',
        situation: 'The filter now opens on the reviewer’s phone. Diners still say they cannot find it. What should the team check next?',
        alternative: 'Read the follow-up answers. If diners looked beside the search box, try moving the filter there and repeat the same survey.',
        review: 'Keep the confirmed overlap fix on its original thread. Pin a separate suggestion by the search box and ask the team to check the new placement. Use a survey tool to measure how many diners find it.'
    },
    pastel: pastelEmail,
    userback: {
        title: 'A checkout report needs reproduction evidence',
        situation: 'A customer says changing the collection time clears the basket. The screenshot shows an empty basket. What happened just before it emptied?',
        alternative: 'With the appropriate Userback plan and widget settings, inspect the feedback replay and diagnostics, assign the item and use an MCP client to inspect context or propose a workflow update.',
        review: 'In uier, pin a report to the collection-time field, write the steps and expected result, and attach a short recording. Discuss it in the thread, assign the fix and request human verification if the project has enabled it. Keep a separate diagnostic tool if logs or replay are required.'
    },
    ruttl: ruttlBooking
};

export function PairComparisonPage({ slug }: { slug: CompetitorSlug }) {
    const competitor = competitors[slug];
    const tradeoff = tradeoffs[slug];
    const example = examples[slug];
    const walkthrough = walkthroughs[slug];
    const isMarker = slug === 'marker-io';
    const reviewCase = reviewCases[slug];
    const sites = siteChoices[slug] ?? reviewCase;
    return <main className="flex min-w-0 flex-col pb-16">
        <div className="grid grid-cols-1 items-end gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] lg:gap-16">
            <PageHeader title={`uier vs ${competitor.name}`} lead={pairMetadata[slug].description}>
                <div className="flex flex-wrap gap-2.5"><Button variant="solid" size="lg" href="#pricing">Compare pricing</Button><Button variant="outlined" size="lg" href="#features">Compare features</Button></div>
                {matrixPrompts[slug] && <p className="text-sm text-muted-foreground">{`${matrixPrompts[slug]} `}<InlineLink href={KnownPageLinks.comparison('website-feedback-tools')}>Compare all seven tools</InlineLink>.</p>}
            </PageHeader>
            <ComparisonCover slug={slug} />
        </div>

        <PageSection id="choose" title={reviewCase?.heading ?? 'Choose by the work you need to finish'} lead={sites?.situation} wide>
            <Panel className="md:grid-cols-2">
                <ProductChoice product={uier} title={sites?.title ?? 'Choose uier for page and file review'} detail={sites?.review} />
                <ProductChoice product={competitor} title={choiceTitles[slug]} detail={sites?.alternative} />
            </Panel>
            {reviewCase && <p className="text-sm leading-relaxed text-muted-foreground">
                We checked <InlineLink href={reviewCase.vendorSource.url}>{reviewCase.vendorSource.label}</InlineLink> and <InlineLink href={reviewCase.uierSource.url}>{reviewCase.uierSource.label}</InlineLink> on <time dateTime={reviewCase.reviewed.date}>{reviewCase.reviewed.label}</time>.
            </p>}
            {sites === pastelSites && <>
                <p className="text-sm leading-relaxed text-muted-foreground">
                    {sites.guests} We checked <InlineLink href={sites.plans}>Pastel plans</InlineLink> and the <InlineLink href={sites.faq}>Pastel FAQ</InlineLink> on <time dateTime={sites.reviewed.date}>{sites.reviewed.label}</time>.
                </p>
                <p className="max-w-3xl leading-relaxed text-muted-foreground">
                    <InlineLink href={KnownPages.GrediceReviewGuide}>See the Gredice website review</InlineLink>. {sites.garden}
                </p>
            </>}
            {slug === 'ruttl' && <p className="max-w-3xl leading-relaxed text-muted-foreground">
                Start a <InlineLink href={ruttlSite.website}>ruttl website review</InlineLink> with a URL and share a guest link. For a <InlineLink href={ruttlSite.webApp}>web app review</InlineLink>, install the script.
            </p>}
            {isMarker && <p className="max-w-3xl leading-relaxed text-muted-foreground">
                A reviewer pinned a request to the uier sidebar. Could each project show its open comment count? <InlineLink href="#sidebar-example">Watch the 35-second demo</InlineLink> or see <InlineLink href={KnownPages.PrivateCommentCountsGuide}>how we tested the sidebar change</InlineLink>.
            </p>}
            {slug === 'bugherd' && <p className="text-sm text-muted-foreground">
                Also considering Ybug? <InlineLink href="#bugherd-vs-ybug">Compare checkout reports in BugHerd and Ybug</InlineLink>.
            </p>}
        </PageSection>

        <MonthlyPlans products={[uier, competitor]} review={siteChoices[slug]?.reviewed} uierSummary={isMarker
            ? 'Pin a report to the page, attach a screenshot or short recording and ask a reviewer to verify the fix. uier cannot replay events from before the report.'
            : undefined} />

        {isMarker && <MarkerSidebarExample />}

        <PageSection id="example" title={example.title} lead={example.situation} wide={isMarker}>
            <Panel className={isMarker ? 'md:grid-cols-2' : undefined}>
                <Tile title={`In ${competitor.name}`}>
                    <p>{example.alternative}</p>
                    {isMarker && <div className="flex flex-wrap gap-x-4 gap-y-2">
                        {markerBooking.sources.map(source => <InlineLink key={source.url} href={source.url}>{source.label}</InlineLink>)}
                    </div>}
                </Tile>
                <Tile title="In uier">
                    <p>{example.review}</p>
                    {slug === 'ruttl' && <div className="flex flex-wrap gap-x-4 gap-y-2">
                        <InlineLink href={KnownPages.PinnedComments + '#preview-a-change'}>Preview a change</InlineLink>
                        <InlineLink href={KnownPages.FixVerification}>Verify a fix</InlineLink>
                    </div>}
                    {isMarker && <>
                        <p>{markerBooking.limits}</p>
                        <p><InlineLink href={markerBooking.recordingGuide}>Screen recording limits</InlineLink></p>
                    </>}
                </Tile>
            </Panel>
            <p className="text-sm leading-relaxed text-muted-foreground">A fictional example, not a customer result. See <InlineLink href={KnownPages.ClientFeedback}>client website feedback</InlineLink>, <InlineLink href={KnownPages.BugReporting}>website bug reporting</InlineLink> and <InlineLink href={KnownPages.UserAcceptanceTesting}>manual acceptance review</InlineLink>.</p>
            {walkthrough && <p className="text-sm leading-relaxed text-muted-foreground">
                {walkthrough.note} <InlineLink href={walkthrough.url}>{`Try the ${competitor.name} tour`}</InlineLink> (checked <time dateTime={walkthrough.reviewed.date}>{walkthrough.reviewed.label}</time>).
            </p>}
        </PageSection>

        <PageSection id="features" title="The feature comparison" wide>
            <FeatureMatrix products={[uier, competitor]} />
        </PageSection>

        <PageSection id="tradeoffs" title="What changes if you switch" lead="Check the workflows you rely on before switching.">
            <Panel><Tile title={`Reasons to keep ${competitor.name}`}><p>{tradeoff.keep}</p></Tile><Tile title="How the work changes in uier"><p>{tradeoff.withUier}</p></Tile><Tile title="What to try before deciding"><p>{tradeoff.test}</p></Tile></Panel>
            <p className="text-sm leading-relaxed text-muted-foreground">There is no built-in importer for {competitor.name}. Keep the original feedback and attachments accessible to the people who need them.</p>
        </PageSection>

        {slug === 'bugherd' && <CheckoutReport />}

        <PageSection id="practicalities" title="Setup, integrations and cost" lead="Check the reviewer’s experience and the destination for feedback before choosing." wide>
            <Panel className="md:grid-cols-2"><ProductPracticalities product={uier} /><ProductPracticalities product={competitor} /></Panel>
            <p className="text-sm text-muted-foreground">For uier’s hosted service and open-source code, see <InlineLink href={KnownPages.Security}>security</InlineLink>, <InlineLink href={KnownPages.LegalPrivacyPolicy}>privacy</InlineLink> and <InlineLink href={KnownPages.OpenSource}>open source</InlineLink>. Review each vendor’s own policies for its data handling and service terms.</p>
        </PageSection>

        <PageSection id="sources" title="Sources and scope" lead="uier’s side comes from the shipped product and its source. Competitor entries come from the official pages linked here." wide>
            <Sources products={[uier, competitor]} /><MethodNote />
        </PageSection>

        <PageSection id="next" title="Try the review workflow" lead="If live-page review is the part you need, try it with one page and one reviewer.">
            <StepsPanel steps={[
                { title: 'Choose an unresolved report', text: <>Keep the original in {competitor.name}. Pick a non-sensitive example and note the expected result in the <InlineLink href={KnownPages.BugReportTemplate}>bug report template</InlineLink>.</> },
                { title: 'Test with one reviewer', text: <>Create a project and follow the <InlineLink href={KnownPages.Guides}>setup guide for your site</InlineLink>. Check access, then <InlineLink href={KnownPages.PinnedComments}>pin the report</InlineLink> and review the <InlineLink href={KnownPages.Screenshots}>screenshot and browser details</InlineLink> before handing it off.</> },
                { title: 'Verify the handoff', text: 'Ask a developer to reproduce the issue from the thread and a reviewer to check the fix. Move new reports to uier only when the team has the evidence it needs.' }
            ]} />
            <div className="flex flex-wrap gap-2.5"><Button variant="solid" href={KnownPages.App}>Create a project</Button><Button variant="outlined" href={KnownPages.ClientReviewGuide}>Client review guide</Button></div>
            {isMarker && <p className="text-sm leading-relaxed text-muted-foreground">In a separate <InlineLink href={markerBooking.restaurantDemo}>33-second restaurant demo on YouTube</InlineLink>, a reviewer checks that the booking button moved above the opening hours.</p>}
            <p className="text-sm leading-relaxed text-muted-foreground">See how <InlineLink href={`${KnownPages.Ai}#sidebar-feedback-example`}>one pinned comment led to a tested change in the uier sidebar</InlineLink>.</p>
            <p className="text-sm leading-relaxed text-muted-foreground">See <InlineLink href={KnownPages.FixVerification}>fix verification</InlineLink>, <InlineLink href={KnownPages.PageChecks}>page checks and their limits</InlineLink>, <InlineLink href={KnownPages.Ai}>the coding-agent workflow</InlineLink> or the <InlineLink href={KnownPages.McpGuide}>MCP setup guide</InlineLink>.</p>
        </PageSection>

        <PageSection id="related" title="Other alternatives" lead={<InlineLink href={KnownPages.Compare}>Back to the comparison guide</InlineLink>} wide><RelatedComparisons except={slug} /></PageSection>
    </main>;
}

export function AllToolsPage() {
    const products: Product[] = [uier, ...competitorSlugs.map(slug => competitors[slug])];
    return <main className="flex min-w-0 flex-col pb-16">
        <PageHeader title="Website feedback tools compared" lead="Compare seven tools by monthly price, free plan limits and what a developer can see after a bug report.">
            <div className="flex flex-wrap gap-2.5"><Button variant="solid" size="lg" href="#features">Open the feature matrix</Button><Button variant="outlined" size="lg" href="#pricing">Compare pricing</Button></div>
        </PageHeader>

        <PageSection id="gaps" title="Where the workflows differ" lead="When comparing Marker.io alternatives, start with what the reviewer needs to hand over." wide>
            <Panel className="md:grid-cols-2 lg:grid-cols-3">
                {workflowChoices.map(choice => <Tile key={choice.title} title={choice.title}>
                    <p>{choice.detail}</p>
                    <div className="flex flex-wrap gap-x-4 gap-y-2 pt-2">
                        {choice.comparisons.map(slug => <InlineLink key={slug} href={KnownPageLinks.comparison(slug)}>uier vs {competitors[slug].name}</InlineLink>)}
                    </div>
                </Tile>)}
                <Tile title="Record a demonstration">
                    <p>uier supports short screen recordings with explicit permission. Built-in capture has no audio and ends on full-page navigation.</p>
                    <p>uier cannot replay earlier steps or capture console logs or network requests. Usersnap offers screen recording and widget diagnostics.</p>
                </Tile>
                <Tile title="Choose a file format in uier">
                    <p>{uierProofFormats}</p>
                    <p>Enable the formats you need per project. Email is EML upload only.</p>
                    <p>Named reviewers approve a whole version. Fix verification checks one thread.</p>
                </Tile>
            </Panel>
        </PageSection>

        <MonthlyPlans products={products} overview />

        <PageSection id="features" title="Compare the actual capabilities" wide><FeatureMatrix products={products} compact /></PageSection>

        <PageSection id="workflows" title="What each tool covers" wide>
            <Panel className="md:grid-cols-2 lg:grid-cols-3">{products.map(product => <ProductChoice key={product.name} product={product} title={product.name} />)}</Panel>
        </PageSection>

        <PageSection id="setup" title="The practical differences" lead="Plan limits, reviewer access and integration behavior can change the decision." wide><Panel className="md:grid-cols-2">{products.map(product => <ProductPracticalities key={product.name} product={product} />)}</Panel></PageSection>

        <PageSection id="sources" title="Sources and scope" lead="Unknown is not a missing feature. We do not mark a competitor unsupported just because a page did not mention a capability." wide><Sources products={products} /><MethodNote /></PageSection>

        <PageSection id="related" title="Go deeper on one alternative" lead="Each comparison includes the tradeoffs and a practical check before switching." wide><RelatedComparisons /></PageSection>
    </main>;
}

export function ComparisonHub() {
    return <main className="flex min-w-0 flex-col pb-16">
        <PageHeader title="Find the right website feedback tool" lead={<>Explore seven tools by workflow or compare their <InlineLink href={`${KnownPageLinks.comparison('website-feedback-tools')}#pricing`}>free plans and monthly prices</InlineLink>.</>}>
            <div className="flex flex-wrap gap-2.5"><Button variant="solid" size="lg" href={KnownPageLinks.comparison('website-feedback-tools')}>Compare all seven tools</Button><Button variant="outlined" size="lg" href="#alternatives">Explore alternatives</Button></div>
        </PageHeader>

        <PageSection id="start" title="Start with the job" wide>
            <Panel className="md:grid-cols-3">
                <div><WorkflowPicture kind="review" /><div className="flex flex-col gap-3 p-6"><h3 className="text-xl font-semibold tracking-tight">Review a live website</h3><p className="text-sm leading-relaxed text-muted-foreground">Preview proposed text and style changes on the page. Discuss the suggestion and check the fix.</p><InlineLink href={KnownPageLinks.comparison('bugherd')}>Compare website review <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" className="inline" /></InlineLink></div></div>
                <div><WorkflowPicture kind="diagnostics" /><div className="flex flex-col gap-3 p-6"><h3 className="text-xl font-semibold tracking-tight">Reproduce a bug</h3><p className="text-sm leading-relaxed text-muted-foreground">Compare what each tool records, including screenshots, screen recordings and replay.</p><InlineLink href={KnownPageLinks.comparison('marker-io')}>Compare bug evidence <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" className="inline" /></InlineLink></div></div>
                <div>
                    <WorkflowPicture kind="proofing" />
                    <div className="flex flex-col gap-3 p-6">
                        <h3 className="text-xl font-semibold tracking-tight">Review and approve files</h3>
                        <p className="text-sm leading-relaxed text-muted-foreground">{uierProofFormats}</p>
                        <p className="text-sm leading-relaxed text-muted-foreground">Enable formats per project and request approval on a specific version.</p>
                        <InlineLink href={KnownPageLinks.comparison('pastel')}>Compare asset review <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" className="inline" /></InlineLink>
                    </div>
                </div>
            </Panel>
        </PageSection>

        <PageSection id="alternatives" title="Compare one alternative" lead="Read the overlap, the missing capabilities and the practical differences side by side." wide><RelatedComparisons /></PageSection>

        <PageSection id="limits" title="Where uier fits" lead="Live website review and project-enabled file proofing.">
            <Panel>
                <Tile title="See the review workflow"><p>Start with the <InlineLink href={KnownPages.ClientReviewGuide}>client review guide</InlineLink>, <InlineLink href={`${KnownPages.PinnedComments}#preview-a-change`}>on-page previews</InlineLink>, <InlineLink href={KnownPages.FeedbackTriage}>feedback triage</InlineLink> and <InlineLink href={KnownPages.FixVerification}>fix verification</InlineLink>.</p></Tile>
                <Tile title="Share a file and collect decisions"><p>Ask named reviewers to approve a whole version. Use fix verification to check a change on one thread. See the <InlineLink href={uierProofSources.viewer}>file viewer</InlineLink> and <InlineLink href={uierProofSources.approvals}>approval rounds</InlineLink>.</p></Tile>
                <Tile title="Check the boundaries"><p>Screen recordings are limited to 60 seconds and 25 MiB. Session replay, console and network capture, and satisfaction surveys are unavailable. Check <InlineLink href={KnownPageLinks.comparison('website-feedback-tools')}>the full feature matrix</InlineLink> before replacing a tool you rely on.</p></Tile>
                <Tile title="Check installation and handoff"><p>See the <InlineLink href={KnownPages.BrowserExtension}>desktop extension</InlineLink>, <InlineLink href={KnownPages.Integrations}>integrations</InlineLink>, <InlineLink href={KnownPages.McpGuide}>MCP setup guide</InlineLink>, <InlineLink href={KnownPages.DeveloperApi}>REST API reference</InlineLink> and <InlineLink href={KnownPages.PageChecks}>page-check limits</InlineLink>.</p></Tile>
            </Panel>
            <Button variant="solid" href={KnownPages.App} className="self-start">Try uier on a page</Button>
        </PageSection>
    </main>;
}
