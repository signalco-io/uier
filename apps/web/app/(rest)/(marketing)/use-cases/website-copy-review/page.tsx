import { brand } from '@uier/brand';
import { Button } from '@uier/ui-primitives/Button';
import { InlineLink, NumberedList, PageHeader, PageSection, Panel, StepsPanel, Tile } from '@/src/components/marketing/ContentPage';
import { RewriteSpecimen } from '@/src/components/marketing/AiSpecimens';
import { KnownPageLinks, KnownPages } from '@/src/knownPages';
import { publicPageMetadata } from '@/src/lib/metadata';
import { useCases } from '@/src/lib/useCases';

const workflow = useCases.copyReview;
export const metadata = publicPageMetadata(workflow.path, workflow);

export default function WebsiteCopyReviewPage() {
    return <main className="flex flex-col pb-16">
        <PageHeader title="Review website copy in context" lead={workflow.description}>
            <div className="flex flex-wrap gap-2.5">
                <Button variant="solid" size="lg" href={KnownPages.App}>Create a project</Button>
                <Button variant="outlined" size="lg" href={KnownPages.ClientReviewGuide}>Invite a client</Button>
            </div>
        </PageHeader>
        <PageSection id="example" title="Show the shorter version in place" lead="On this fictional restaurant site, an editor wants the dinner description to fit on a phone.">
            <RewriteSpecimen />
            <p>The editor suggests “The kitchen is open late, every night.” It fits, but does the kitchen serve dinner seven nights a week?</p>
        </PageSection>
        <PageSection id="check-one-sentence" title="Check one sentence before publishing">
            <StepsPanel steps={[
                { title: 'Confirm the hours', text: 'Ask the client which nights the kitchen serves dinner. If it’s closed on Mondays, replace “every night” with “Tuesday to Sunday”.' },
                { title: 'Check the line breaks', text: 'Switch between Original and Proposed on a phone. Make sure the days are easy to read and the booking link still fits.' },
                { title: 'Record the edit', text: 'Save the page URL, the exact sentence, its replacement and who confirmed the hours. If the sentence appears twice, mark which one to change.' },
                { title: 'Check the CMS entry', text: 'Compare the current text with the saved original and agree on new wording if it changed. Publish in the CMS, reload at the same width and check each language you changed.' }
            ]} />
        </PageSection>
        <PageSection id="suggest" title="Give the editor an exact replacement" lead="Add the toolbar to your site or open a project with the browser extension.">
            <NumberedList items={[
                <>If you have access to Text rewrites, select the sentence and choose Rewrite. To ask a question instead, choose <InlineLink href={KnownPages.PinnedComments}>Comment</InlineLink>.</>,
                <>Write the replacement yourself or use Suggest for a draft. Check any dates, prices and promises before choosing Post suggestion.</>,
                <>Open the saved suggestion on the original page. Discuss the wording in the thread.</>
            ]} />
            <p className="text-sm leading-relaxed text-muted-foreground">AI suggestions send selected text, your instruction and applicable style guidance to Anthropic. Keep private details out and check the <InlineLink href={KnownPages.LegalPrivacyPolicy}>privacy policy</InlineLink>.</p>
        </PageSection>
        <PageSection id="publish" title="Publish from your own editor" lead="The proposed wording is a temporary preview. Your site stays unchanged until you publish it.">
            <Panel>
                <Tile title="When the text still matches"><p>Expand Exact values and copy the proposed wording. Update the source in your CMS or repository.</p></Tile>
                <Tile title="When someone already edited the page"><p>If the saved text no longer matches, the toolbar can leave the page unchanged. Compare the saved original with the current wording and agree on a new edit before replacing it.</p></Tile>
            </Panel>
            <p className="text-sm leading-relaxed text-muted-foreground">
                Changing a button’s label and padding together? <InlineLink href={KnownPageLinks.comparison('ruttl')}>Compare visual edits in uier and ruttl</InlineLink> to see what the developer receives.
            </p>
        </PageSection>
        <PageSection id="check" title="Read the published sentence again" lead="Reload the page and check the actual heading, paragraph or button at the original width.">
            <p>For a separate preview, follow the <InlineLink href={KnownPages.StagingFeedback}>staging feedback workflow</InlineLink>. Check each language your team changed.</p>
            <p><InlineLink href={KnownPages.FixVerification}>Fix verification</InlineLink> is off by default. If enabled, ask the editor to confirm the published change. An admin decision on their behalf appears as an override.</p>
            <p className="text-sm text-muted-foreground">{brand.pricing}</p>
        </PageSection>
    </main>;
}
