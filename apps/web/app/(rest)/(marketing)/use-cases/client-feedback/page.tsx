import { Button } from '@uier/ui-primitives/Button';
import { brand } from '@uier/brand';
import { InlineLink, NumberedList, PageHeader, PageSection, Panel, StepsPanel, Tile } from '@/src/components/marketing/ContentPage';
import { PinnedSpecimen } from '@/src/components/marketing/LandingSpecimens';
import { KnownPages } from '@/src/knownPages';
import { publicPageMetadata } from '@/src/lib/metadata';
import { useCases } from '@/src/lib/useCases';

// Sources: docs/review-workflow.md (projects, clients, review links and permissions),
// apps/web/docs/project-review-briefs.md and fix-verification.md (project opt-in).
// The agency and its clients are fictional. Team review rounds are not a required approval workflow.
export const metadata = publicPageMetadata(useCases.clientFeedback.path, useCases.clientFeedback);

const steps = [
    { title: 'Prepare the project', text: 'Create a project for the site and add the production and preview addresses that belong to this review. Group projects under a client when you manage several sites.' },
    { title: 'Agree the brief', text: <>Adapt the <InlineLink href={`${KnownPages.ClientReviewGuide}#agree-a-review-brief`}>example review brief</InlineLink> for each client. Name the pages and people involved, what to skip and when to discuss the findings.</> },
    { title: 'Give reviewers access', text: 'Check the installation and the project’s access settings. Send the client the review link for the address you want checked.' },
    { title: 'Discuss one finding at a time', text: 'Pin each comment to the element, area or words it concerns. Reply in that thread to settle the wording or ask for the missing detail.' },
    { title: 'Assign the next change', text: 'Give the thread an owner and a priority. Follow the work in the project’s list or board, then return to the reviewed page after the change is deployed.' }
];

export default function ClientFeedbackPage() {
    return <main className="flex flex-col pb-16">
        <PageHeader
            title="Collect client feedback on the live site"
            lead="Your client opens the review link, points to the part of the page that needs work and leaves a comment there.">
            <div className="flex flex-wrap items-center gap-2.5">
                <Button variant="solid" size="lg" href={KnownPages.App}>Create a project</Button>
                <Button variant="outlined" size="lg" href={KnownPages.ClientReviewGuide}>Plan a client review</Button>
            </div>
        </PageHeader>

        <PageSection id="example" title="A comment everyone can find" lead="An example from an imaginary restaurant site.">
            <figure className="overflow-hidden rounded-2xl border">
                <PinnedSpecimen />
                <figcaption className="p-6 text-sm leading-relaxed text-muted-foreground">
                    The restaurant has been open on Sundays since May, but the site still says Closed. Mia pins a question to the Sunday row. “Can this say 12–22?”
                </figcaption>
            </figure>
            <p className="text-sm leading-relaxed text-muted-foreground">
                Ask Mia if the same hours apply on holidays. Then <InlineLink href={KnownPages.WebsiteCopyReview}>preview the new wording on the page</InlineLink> before publishing it.
                Use a separate <InlineLink href={KnownPages.PinnedComments}>pinned comment</InlineLink> for the map so the team can check each fix on its own.
            </p>
        </PageSection>

        <PageSection id="agency" title="One agency, two client sites" lead={<>In this example, the agency creates a project for each site in one workspace. It chooses <strong className="font-medium">Invited people</strong> on both projects.</>}>
            <Panel>
                <Tile title="Restaurant">
                    <p>Mia signs in as a commenter on the restaurant project only. She and the other restaurant reviewers can read the thread about Sunday hours.</p>
                </Tile>
                <Tile title="Florist">
                    <p>Leo has access only to the florist project. He flags an outdated delivery deadline. Mia cannot see that thread, and Leo cannot open the restaurant review.</p>
                </Tile>
                <Tile title="Agency">
                    <p>A developer on both projects can read both shared threads. With fix verification enabled on each project, the developer can ask Mia to check the hours and Leo to check the deadline after publishing the changes.</p>
                </Tile>
            </Panel>
            <p className="text-sm leading-relaxed text-muted-foreground">
                Check direct invitations, team membership and access to all projects. Workspace admins have access to every project. Grouping sites by client helps the agency find them, but a client label does not grant access.
            </p>
        </PageSection>

        <PageSection id="access" title="Choose who takes part" lead="Reviewers still need access to the site itself. A review link cannot bypass its sign-in page.">
            <Panel>
                <Tile title="Can clients comment without installing anything?">
                    <p>Yes, if the site already runs the uier script. To allow guests, choose <strong className="font-medium">Anyone with the link</strong>. Guests enter their name and comment without a uier account. Anyone who can open that review can read its shared threads.</p>
                </Tile>
                <Tile title="What if we cannot add the script?">
                    <p>Invite each reviewer to the project. Each person must install the <InlineLink href={`${KnownPages.BrowserExtension}#script-or-extension`}>desktop browser extension</InlineLink> and sign in to uier. Check that the project lists the site address and allows comments. Guests and mobile reviewers need the script.</p>
                </Tile>
                <Tile title="Who can read a private thread?">
                    <p>A workspace admin can make a thread private. Only its author and workspace admins can then read it. Explain visibility before sharing a guest link and keep personal details out of feedback.</p>
                </Tile>
            </Panel>
            <p className="text-sm leading-relaxed text-muted-foreground">
                Read the <InlineLink href={KnownPages.Security}>security page</InlineLink> for details on access and storage.
            </p>
        </PageSection>

        <PageSection id="review-round" title="One round, from brief to handoff" lead="Agree the scope before asking people to review.">
            <StepsPanel steps={steps} />
        </PageSection>

        <PageSection id="evidence" title="Send the context the review needs" lead="Leave out sensitive information before posting.">
            <NumberedList items={[
                <>New feedback attempts a screenshot and shows it as a thumbnail you can preview. Select <strong className="font-medium">Remove screenshot</strong> if that part of the page is private.</>,
                <>A reply can carry an image or a short recording when the question needs more context. Review a recorded clip before sending it.</>,
                <>Redact screenshot covers details in an already saved image. It cannot recall copies someone has downloaded.</>
            ]} />
            <p className="text-sm leading-relaxed text-muted-foreground">
                <InlineLink href={KnownPages.Screenshots}>Screenshots and context</InlineLink> covers capture limits and browser details. The <InlineLink href={KnownPages.LegalPrivacyPolicy}>privacy policy</InlineLink> explains storage and sharing.
            </p>
        </PageSection>

        <PageSection id="handoff" title="Check the result, then close the round" lead="Completing a thread and accepting a whole site are separate decisions.">
            <Panel>
                <Tile title="Keep the next action visible">
                    <p>Use the project’s statuses, assignees and priorities to show what remains. <InlineLink href={KnownPages.FeedbackTriage}>Triage</InlineLink> helps with a larger review; a supported <InlineLink href={KnownPages.Integrations}>integration</InlineLink> can hand findings to the service your team uses.</p>
                </Tile>
                <Tile title="Ask for a fix check where needed">
                    <p>An admin first enables fix verification in Project settings → Review. It is off by default. A member can then request an optional check on one thread from an eligible reviewer, usually its author.</p>
                    <p>A guest checks their own feedback using the same visitor identity while guest access remains allowed. Ordinary Done and connected-service closure do not record reviewer confirmation; an admin’s decision on someone else’s behalf is labeled as an override.</p>
                </Tile>
                <Tile title="Agree the site-level decision">
                    <p>List unresolved findings, owners and anything the team did not check. Confirming one fix does not approve a release. The <InlineLink href={KnownPages.UserAcceptanceTesting}>manual acceptance-review workflow</InlineLink> helps plan that wider conversation.</p>
                </Tile>
            </Panel>
            <p className="text-sm leading-relaxed text-muted-foreground">
                Read the <InlineLink href={KnownPages.FixVerification}>fix-verification rules</InlineLink>, or use the <InlineLink href={KnownPages.BugReporting}>bug-reporting workflow</InlineLink> when a finding needs reproduction steps.
            </p>
            <p className="text-sm text-muted-foreground">{brand.pricing}</p>
            <Button variant="solid" size="lg" href={KnownPages.App} className="self-start">Start a client review</Button>
        </PageSection>
    </main>;
}
