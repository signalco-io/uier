import { brand } from '@uier/brand';
import { InlineLink, PageHeader, PageSection, Panel, Tile } from '@/src/components/marketing/ContentPage';
import { KnownPages } from '@/src/knownPages';
import { publicPageMetadata } from '@/src/lib/metadata';
import { card } from './card';

export const metadata = publicPageMetadata(card.path, card);

export default function ContactPage() {
    return (
        <main className="flex flex-col pb-16">
            <PageHeader title={card.title} lead="Get help with a review, contact us about your data or report a security issue." />

            <PageSection id="support" title="Product support" lead={<>Email <InlineLink href={`mailto:${brand.contact.email}`}>{brand.contact.email}</InlineLink> for help with your account, setup or a review.</>}>
                <Panel className="md:grid-cols-2">
                    <Tile title="Troubleshoot a review">
                        <p>Tell us what you were trying to do and what happened. A browser version or a project code helps us understand the problem. Check <InlineLink href={KnownPages.Status}>service status</InlineLink> for a known outage.</p>
                    </Tile>
                    <Tile title="Report a product bug">
                        <p>Use <InlineLink href={brand.issues}>GitHub issues</InlineLink> for bugs or feature requests that can be shared publicly. Keep private feedback and account details in email.</p>
                    </Tile>
                </Panel>
            </PageSection>

            <PageSection id="privacy-and-security" title="Privacy and security" lead="Use the address for your request so we can follow up privately.">
                <Panel className="md:grid-cols-2">
                    <Tile title="Privacy requests">
                        <p>Email <InlineLink href={`mailto:${brand.contact.privacy}`}>{brand.contact.privacy}</InlineLink> to ask about data collected by uier or exercise your privacy rights. Our <InlineLink href={KnownPages.LegalPrivacyPolicy}>privacy policy</InlineLink> explains who to contact about a customer project.</p>
                    </Tile>
                    <Tile title="Security reports">
                        <p>Email <InlineLink href={`mailto:${brand.contact.security}`}>{brand.contact.security}</InlineLink> privately if you find a vulnerability. The <InlineLink href={KnownPages.Security}>security page</InlineLink> lists what to include in a report.</p>
                    </Tile>
                </Panel>
            </PageSection>
        </main>
    );
}
