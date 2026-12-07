import { brand } from '@uier/brand';
import { InlineLink, PageHeader, PageSection, Panel, Tile } from '@/src/components/marketing/ContentPage';
import { KnownPages } from '@/src/knownPages';
import { publicPageMetadata } from '@/src/lib/metadata';
import { card } from './card';

export const metadata = publicPageMetadata(card.path, card);

export default function AboutPage() {
    return (
        <main className="flex flex-col pb-16">
            <PageHeader title={card.title} lead="Review a website on the page itself, from the first comment to the last fix." />

            <PageSection id="website-review" title="What uier does">
                <Panel className="md:grid-cols-2">
                    <Tile title="Leave feedback in place">
                        <p>Pin a comment to an element or a text selection so the next reviewer can find the same spot. Add a screenshot when the page state or viewport matters.</p>
                    </Tile>
                    <Tile title="Follow the review">
                        <p>See feedback in a project inbox, discuss it in threads and track what is ready to verify. Teams can also <InlineLink href={KnownPages.ClientFeedback}>invite clients to review a live site</InlineLink>.</p>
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
