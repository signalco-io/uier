import { brand } from '@uier/brand';
import { Button } from '@uier/ui-primitives/Button';
import { InlineLink, NumberedList, PageHeader, PageSection, Panel, Tile } from '@/src/components/marketing/ContentPage';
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
        <PageSection id="example" title="Show the shorter version in place" lead="On this example restaurant site, an editor wants the dinner description to fit on a phone.">
            <RewriteSpecimen />
            <p>“The kitchen is open late, every night.” fits in fewer words. Check the hours with the restaurant first. If the kitchen closes on Monday, try “Open late Tuesday to Sunday.”</p>
        </PageSection>
        <PageSection id="suggest" title="Give the editor an exact replacement" lead="Add the toolbar to your site or open a project with the browser extension.">
            <NumberedList items={[
                <>Select the sentence and choose Rewrite when the tool is available. To ask a question without suggesting a replacement, choose <InlineLink href={KnownPages.PinnedComments}>Comment</InlineLink>.</>,
                <>Write the replacement yourself or use Suggest for a draft. Check any dates, prices and promises before choosing Post suggestion.</>,
                <>Open the saved suggestion and switch between Original and Proposed. Check line breaks on a narrow screen and discuss changes in the thread.</>
            ]} />
            <p className="text-sm leading-relaxed text-muted-foreground">AI suggestions send selected text, your instruction and applicable style guidance to Anthropic. Keep private details out and check the <InlineLink href={KnownPages.LegalPrivacyPolicy}>privacy policy</InlineLink>.</p>
        </PageSection>
        <PageSection id="publish" title="Publish from your own editor" lead="The proposed wording is a temporary preview. Your site stays unchanged until you publish it.">
            <Panel>
                <Tile title="When the text still matches"><p>Expand Exact values and copy the proposed wording. Update the source in your CMS or repository. If the same sentence appears twice, confirm which instance the reviewer meant.</p></Tile>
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
