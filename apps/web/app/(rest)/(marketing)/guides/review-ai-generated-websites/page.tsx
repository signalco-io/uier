import { Button } from '@uier/ui-primitives/Button';
import { InlineLink, PageSection, Panel, Tile } from '@/src/components/marketing/ContentPage';
import { RewriteSpecimen } from '@/src/components/marketing/AiSpecimens';
import { CopyableGuideText } from '@/src/components/marketing/guides/CopyableGuideText';
import { CodeWindow, GuideHeader, GuidePicture, GuideStep, GuideSteps, StepText } from '@/src/components/marketing/guides/GuideLayout';
import { SiteAddressesSpecimen } from '@/src/components/marketing/guides/GuideSpecimens';
import { KnownPages } from '@/src/knownPages';
import { guides } from '@/src/lib/guides';
import { publicPageMetadata } from '@/src/lib/metadata';

const guide = guides.aiReview;
export const metadata = publicPageMetadata(guide.path, guide);
const sections = {
    scope: { id: 'preview', title: 'Choose a safe preview', number: 1 },
    copy: { id: 'claims', title: 'Check the promises on the page', number: 2 },
    journey: { id: 'booking', title: 'Follow a booking past the success screen', number: 3 },
    handoff: { id: 'handoff', title: 'Give the agent a test it can fail' }
};
const brief = `On the staging booking page, the success message appears
even when the test service rejects the reservation.
In a local test, stub a rejected booking. Assert that the page
shows an error, keeps the entered details and allows a retry.
Then accept the retry and check that only one booking is saved.
Confirm the failure before editing. Show the test and proposed
change first. Never send a real booking or change production.`;

export default function AiReviewGuide() {
    return <main className="flex min-w-0 flex-col pb-16">
        <GuideHeader title={guide.title} lead={guide.description} outline={Object.values(sections)}>
            <Button variant="solid" size="lg" href={KnownPages.ReviewChecklist}>Open the review checklist</Button>
        </GuideHeader>
        <GuideSteps>
            <GuideStep {...sections.scope} lead="Take a generated restaurant site. Pick the version you want to test and write down what counts as a reservation."
                aside={<GuidePicture className="rounded-2xl border"><SiteAddressesSpecimen /></GuidePicture>}>
                <StepText>Use a <InlineLink href={KnownPages.StagingFeedback}>staging site</InlineLink> with a test booking service and sample data. Confirm with the owner that messages and payments cannot reach real customers.</StepText>
                <StepText muted>If the form is only a mockup, record delivery as untested. Ask the developer for a test environment before submitting anything.</StepText>
            </GuideStep>
            <GuideStep {...sections.copy} lead="Compare opening hours, prices, sample reviews and contact links against the restaurant’s approved information." aside={<RewriteSpecimen />}>
                <StepText>“Open late every night” might sound plausible even when the kitchen closes on Monday. Select the claim and <InlineLink href={KnownPages.WebsiteCopyReview}>suggest the verified wording</InlineLink>.</StepText>
                <StepText>Follow every booking link from the menu, header and footer. Check for placeholder destinations and buttons that lead to different versions of the form.</StepText>
            </GuideStep>
            <GuideStep {...sections.journey} lead="Run the same journey on a narrow phone and with a keyboard. Ask a developer to simulate the failure in the test service.">
                <Panel className="md:grid-cols-3">
                    <Tile title="Missing date"><p>Leave the date empty. Can you find the error, reach the field and correct it without retyping your name?</p></Tile>
                    <Tile title="Rejected request"><p>Choose an unavailable slot. Expect a useful error and no reservation. A confirmation here is a bug.</p></Tile>
                    <Tile title="Accepted retry"><p>Choose an available slot. Match the displayed time and party size to one saved booking in the test service.</p></Tile>
                </Panel>
                <StepText muted>Pin failures to the form. Include the build, steps and expected result in a <InlineLink href={KnownPages.BugReportTemplate}>bug report</InlineLink>. Omit any private details from evidence.</StepText>
            </GuideStep>
        </GuideSteps>
        <PageSection {...sections.handoff} lead="Adapt this example only if you saw a false confirmation. Replace the sample behavior with your observation.">
            <CopyableGuideText label="Copy test brief" text={brief}>
                <CodeWindow wrap file="booking-test.md" label="Booking regression test brief" code={brief} />
            </CopyableGuideText>
            <StepText>Follow the <InlineLink href={KnownPages.FeedbackToPrGuide}>Codex walkthrough</InlineLink> to test a fix. Repeat all three cases on the new preview and record what still needs <InlineLink href={KnownPages.UserAcceptanceTesting}>manual acceptance</InlineLink>.</StepText>
        </PageSection>
    </main>;
}
