import { brand } from '@uier/brand';
import { Button } from '@uier/ui-primitives/Button';
import { InlineLink, NumberedList, PageHeader, PageSection, Panel, Tile } from '@/src/components/marketing/ContentPage';
import { TriageSpecimen } from '@/src/components/marketing/TriageSpecimen';
import { KnownPages } from '@/src/knownPages';
import { publicPageMetadata } from '@/src/lib/metadata';
import { useCases } from '@/src/lib/useCases';

const workflow = useCases.stagingFeedback;
export const metadata = publicPageMetadata(workflow.path, workflow);

export default function StagingFeedbackPage() {
    return <main className="flex flex-col pb-16">
        <PageHeader title="Collect feedback on a staging website" lead={workflow.description}>
            <div className="flex flex-wrap gap-2.5">
                <Button variant="solid" size="lg" href={KnownPages.App}>Create a project</Button>
                <Button variant="outlined" size="lg" href={KnownPages.BrowserExtension}>Review without a script</Button>
            </div>
        </PageHeader>
        <PageSection id="sharing" title="Decide which sites share comments" lead="Imagine a restaurant with a new ordering flow on staging and an older one in production.">
            <Panel>
                <Tile title="Different versions"><p>Keep the addresses separate while the layouts differ. A pin about a missing delivery option belongs on the preview where the team can reproduce it.</p></Tile>
                <Tile title="Matching versions"><p>When the sites have the same pages and reviewers need the same conversation, use Shares feedback with in project settings. Sharing works in both directions.</p></Tile>
                <Tile title="Different audiences"><p>Use separate projects when access differs. An environment filter helps you find comments, while membership and project settings control access.</p></Tile>
            </Panel>
        </PageSection>
        <PageSection id="setup" title="Open the right preview" lead="A review link opens the toolbar. Reviewers still need access to the staging site itself.">
            <NumberedList items={[
                <>In your project, add both site addresses and label them Staging and Production. Include the right protocol and port for each.</>,
                <>Choose the installation guide for <InlineLink href={KnownPages.NextJsGuide}>Next.js</InlineLink>, <InlineLink href={KnownPages.WebflowGuide}>Webflow</InlineLink> or <InlineLink href={KnownPages.WordPressGuide}>WordPress</InlineLink>. Check installation on each address.</>,
                <>Invite reviewers and share the staging review link. Check the address before posting and include the build number in the first report if the preview changes often.</>
            ]} />
            <p className="text-sm leading-relaxed text-muted-foreground">Keep private data out of screenshots and URLs. Read the <InlineLink href={KnownPages.LegalPrivacyPolicy}>privacy policy</InlineLink> before inviting a client.</p>
        </PageSection>
        <PageSection id="compare" title="Check the same path after release" lead="Filter the project by environment to find reports about ordering.">
            <TriageSpecimen />
            <p>On the staging menu, open Options → Environment and choose Production. The toolbar keeps the path, query and fragment when switching sites. Check them first and remove sensitive values.</p>
            <p>With the extension, start the review again after switching origins. If the paths differ, navigate to the correct page and compare the delivery options there.</p>
        </PageSection>
        <PageSection id="verify" title="Report the result where it started" lead="Return to the original thread and record which build passed and where.">
            <p><InlineLink href={KnownPages.FixVerification}>Fix verification</InlineLink> is off by default. Once enabled, request a check from the reviewer. An admin decision on someone else’s behalf appears as an override.</p>
            <p>For a wider release, agree on the outstanding checks in a <InlineLink href={KnownPages.UserAcceptanceTesting}>manual acceptance review</InlineLink>. For generated previews, try the <InlineLink href={KnownPages.AiReviewGuide}>booking flow test</InlineLink>.</p>
            <p className="text-sm text-muted-foreground">{brand.pricing}</p>
        </PageSection>
    </main>;
}
