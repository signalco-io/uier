import { Button } from '@uier/ui-primitives/Button';
import { InlineLink, PageSection, Panel, Tile } from '@/src/components/marketing/ContentPage';
import { CommentCounts } from '@/src/components/marketing/guides/CommentCounts';
import { CodeWindow, GuideHeader, GuideStep, GuideSteps, StepText } from '@/src/components/marketing/guides/GuideLayout';
import { KnownPages } from '@/src/knownPages';
import { guides } from '@/src/lib/guides';
import { countSources } from '@/src/lib/guides/privateCommentCounts';
import { publicPageMetadata } from '@/src/lib/metadata';

const guide = guides.privateCommentCounts;
export const metadata = publicPageMetadata(guide.path, guide);

const sections = {
    views: { id: 'views', title: 'Count the same project twice', number: 1 },
    query: { id: 'query', title: 'Apply visibility inside the query', number: 2 },
    badge: { id: 'badge', title: 'Check the badge and the link', number: 3 },
    regression: { id: 'regression', title: 'Try the test on your own sidebar' }
};

export default function PrivateCommentCountsGuide() {
    return <main className="flex min-w-0 flex-col pb-16">
        <GuideHeader title={guide.title} lead={guide.description} outline={Object.values(sections)}>
            <Button variant="solid" size="lg" href={countSources.changes}>Read pull request 809</Button>
        </GuideHeader>
        <GuideSteps>
            <GuideStep {...sections.views} aside={<CommentCounts />}>
                <StepText>A reviewer <InlineLink href={KnownPages.Ai + '#sidebar-feedback-example'}>pinned a request to the project list</InlineLink>. Could each project show its open comments at a glance? If the badge goes up when someone else leaves a private comment, you learn a thread exists even when you can’t open it.</StepText>
                <StepText>The <InlineLink href={countSources.fixture}>test project</InlineLink> has four shared threads that count. One is open, one is in progress, one awaits verification and an older one has no resolved flag. A completed thread, an archived thread and a thread in another project all stay out.</StepText>
                <StepText>Two different people also wrote one private comment each. That brings the unfiltered total to six. One author can see their own private thread, making five. A reader who wrote neither sees four.</StepText>
                <StepText muted>The locks show private threads included in each total. Dashed spaces show what the test excludes. The sidebar itself shows only the total.</StepText>
            </GuideStep>
            <GuideStep {...sections.query} lead="A project ID alone can’t answer the reviewer’s question. The count also needs to know who is looking.">
                <StepText>The <InlineLink href={countSources.loader}>sidebar loader</InlineLink> passes the project partition and the <InlineLink href={countSources.visibility}>viewer’s visibility rules</InlineLink> together. The <InlineLink href={countSources.query}>Cosmos DB query</InlineLink> applies both before it counts unfinished, unarchived threads.</StepText>
                <CodeWindow file="sidebarProjects.ts" label="Count open comments for the current viewer" wrap
                    code={`return await getCommentsStore().countOpen(
    domain,
    commentVisibilityFilter(domain, appActor(context))
);`} highlight={line => line.includes('commentVisibilityFilter')} />
                <Panel className="md:grid-cols-2">
                    <Tile title="A list can stop too early">
                        <p>The in-memory test adds 510 more open comments to the original six. Counting a list capped at 500 would miss 16. The expected total is 516.</p>
                    </Tile>
                    <Tile title="An empty page can have a next page">
                        <p>The <InlineLink href={countSources.queryTest}>query test</InlineLink> uses a stub. Its first page is empty and its second returns 1,234. The test also checks the project partition, viewer ID and private path in the query request.</p>
                    </Tile>
                </Panel>
            </GuideStep>
            <GuideStep {...sections.badge} lead="The browser test starts with empty projects, then adds a guest comment to a project called Charlie.">
                <Panel className="md:grid-cols-2">
                    <Tile title="Before the first comment"><p>The sidebar shows the project names without any count badges. If the count lookup fails, the loader also leaves the badge out.</p></Tile>
                    <Tile title="After the first comment"><p>The badge shows 1. The link keeps the name “Charlie” and gets the accessible description “1 open comment”.</p></Tile>
                </Panel>
                <StepText>In the <InlineLink href={countSources.browser}>browser assertions</InlineLink>, look for the separate checks on the visible number and the link’s description. Checking the number alone would miss a broken description.</StepText>
            </GuideStep>
        </GuideSteps>
        <PageSection {...sections.regression} lead="Use a test project, two members without admin rights and a separate workspace admin. Only an admin can change a thread’s visibility.">
            <StepText>Start with four shared open threads. Have the first member add a fifth test comment. Reload both sidebars and check that each shows five.</StepText>
            <StepText>Have the admin choose <strong>Make private</strong> on the new thread. Reload both views. The author should still see five. The other member should see four.</StepText>
            <StepText>Ask the admin to choose <strong>Make public</strong> on that test thread. Both members should see five again. If a count is wrong, follow the <InlineLink href={KnownPages.FeedbackToPrGuide}>feedback to pull request guide</InlineLink> to turn the discrepancy into a regression test.</StepText>
        </PageSection>
    </main>;
}
