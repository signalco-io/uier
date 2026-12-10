import { brand } from '@uier/brand';
import { InlineLink, PageHeader, PageSection, Panel, Tile } from '@/src/components/marketing/ContentPage';
import { KnownPageLinks, KnownPages } from '@/src/knownPages';
import { publicPageMetadata } from '@/src/lib/metadata';
import { card } from './card';

export const metadata = publicPageMetadata(card.path, card);

export default function AboutPage() {
    return (
        <main className="flex flex-col pb-16">
            <PageHeader title={card.title} lead="Review websites and files with feedback attached to the work." />

            <PageSection id="website-review" title="What uier does">
                <Panel className="md:grid-cols-3">
                    <Tile title="Leave feedback in place">
                        <p>Pin a comment to an element or a text selection so the next reviewer can find the same spot. Add a screenshot when the page state or viewport matters.</p>
                    </Tile>
                    <Tile title="Follow the review">
                        <p>See feedback in a project inbox, discuss it in threads and track what is ready to verify. Teams can also <InlineLink href={KnownPages.ClientFeedback}>invite clients to review a live site</InlineLink>.</p>
                    </Tile>
                    <Tile title="Review and approve file versions">
                        <p>Collect feedback on files or selected Figma frames in your project. Keep earlier versions available and ask named reviewers to approve a specific version. <InlineLink href={KnownPageLinks.comparison('website-feedback-tools')}>Compare file review workflows</InlineLink>.</p>
                    </Tile>
                </Panel>
            </PageSection>

            <PageSection id="operator" title="Who runs uier" lead={<>Aleksandar Toplek operates and funds uier from Croatia as a free, noncommercial <InlineLink href={brand.parent.url}>signalco project</InlineLink>.</>}>
                <div className="flex max-w-[720px] flex-col gap-3 text-base leading-relaxed text-muted-foreground">
                    <p>The website, toolbar and infrastructure are in a public repository. The <InlineLink href={KnownPages.OpenSource}>open-source page</InlineLink> explains which licenses apply and how to contribute.</p>
                    <p>Our <InlineLink href={KnownPages.LegalPrivacyPolicy}>privacy policy</InlineLink> explains how we handle accounts and project feedback. Visit the <InlineLink href={KnownPages.Contact}>contact page</InlineLink> for help, privacy requests or security reports.</p>
                </div>
            </PageSection>
        </main>
    );
}
