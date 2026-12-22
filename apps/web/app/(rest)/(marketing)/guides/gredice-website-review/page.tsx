import Image from 'next/image';
import { Button } from '@uier/ui-primitives/Button';
import { Chip, InlineLink, PageSection, Panel, Tile } from '@/src/components/marketing/ContentPage';
import { GuideHeader, GuideStep, GuideSteps, StepText } from '@/src/components/marketing/guides/GuideLayout';
import { KnownPages } from '@/src/knownPages';
import { guides } from '@/src/lib/guides';
import { gardenScreenshot, gardenSuggestion, proposedChecks, proposedReply } from '@/src/lib/guides/grediceReview';
import { publicPageMetadata } from '@/src/lib/metadata';

const guide = guides.grediceReview;
export const metadata = publicPageMetadata(guide.path, guide);

const sections = {
    comment: { id: 'pinned-comment', title: 'Find the garden in the screenshot', number: 1 },
    reply: { id: 'proposed-reply', title: 'Ask when dragging works', number: 2 },
    checks: { id: 'proposed-checks', title: 'Proposed checks for the hint', number: 3 },
    followUp: { id: 'record-the-result', title: 'What to record after a change' }
};

export default function GrediceWebsiteReviewPage() {
    return <main className="flex min-w-0 flex-col pb-16">
        <GuideHeader title={guide.title} lead={guide.description} outline={Object.values(sections)}>
            <Button variant="solid" size="lg" href={`${KnownPages.PinnedComments}#try-it`}>Try a pinned comment</Button>
        </GuideHeader>
        <GuideSteps>
            <GuideStep {...sections.comment} lead={
                <>On the <InlineLink href="https://www.gredice.com/">Gredice homepage</InlineLink>, pin 1 sits between the headline and the garden preview. The <InlineLink href={KnownPages.PinnedComments}>pinned comment</InlineLink> asks about the space above the garden.</>
            }>
                <figure className="flex flex-col gap-4">
                    <Image
                        src={gardenScreenshot}
                        width={2400}
                        height={1500}
                        sizes="(min-width: 1280px) 1184px, (min-width: 768px) calc(100vw - 96px), calc(100vw - 32px)"
                        alt="An open uier thread next to the Gredice garden preview, with a button over the raised beds and navigation arrows below."
                        className="h-auto w-full rounded-2xl border" />
                    <figcaption className="flex flex-wrap items-start justify-between gap-4">
                        <div className="flex flex-col items-start gap-2">
                            <Chip>Open · Comment 1</Chip>
                            <blockquote className="text-lg leading-relaxed">{gardenSuggestion}</blockquote>
                        </div>
                        <InlineLink href={gardenScreenshot}>Open full-size screenshot (2400 × 1500)</InlineLink>
                    </figcaption>
                </figure>
            </GuideStep>
            <GuideStep {...sections.reply} lead={
                <>The button says <strong lang="hr">Prikaži 3D vrt</strong> (Show the 3D garden). A still image leaves one question open. What happens if you drag before pressing that button?</>
            }>
                <Panel>
                    <Tile title="Proposed reply">
                        <p className="max-w-[720px] text-base text-foreground">{proposedReply}</p>
                    </Tile>
                </Panel>
                <StepText>If the preview only opens the garden, save the drag instruction for the interactive view. If the preview itself rotates, the hint can help there. Match the wording to the page’s language.</StepText>
            </GuideStep>
            <GuideStep {...sections.checks} lead="The screenshot shows an open suggestion. If the team agrees on the reply above, use these checks to review a proposed change.">
                <Panel className="md:grid-cols-2">
                    {proposedChecks.map(check => <Tile key={check.title} title={check.title}><p>{check.text}</p></Tile>)}
                </Panel>
            </GuideStep>
        </GuideSteps>
        <PageSection {...sections.followUp} lead="If a change goes live, return to the same page and repeat the checks.">
            <StepText>Reply in the original thread with the device, browser and view where the hint first appeared. Describe what happened on the first drag and whether you could still use the controls.</StepText>
            <StepText>In the <InlineLink href={`${KnownPages.ReviewChecklist}#tool`}>website review checklist</InlineLink>, use the <strong>Interactions</strong> notes to name any devices you skipped. For a second look, ask a reviewer to <InlineLink href={KnownPages.FixVerification}>verify the change</InlineLink>.</StepText>
        </PageSection>
    </main>;
}
