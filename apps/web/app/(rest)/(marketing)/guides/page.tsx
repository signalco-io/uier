import { brand } from '@uier/brand';
import { PageHeader, SectionHeading } from '@/src/components/marketing/ContentPage';
import { GuideTeaser } from '@/src/components/marketing/guides/GuideLayout';
import { CommentCounts } from '@/src/components/marketing/guides/CommentCounts';
import { ClientReviewThumbnail, ExtensionThumbnail, NextJsThumbnail, ProjectCodeSpecimen, SiteAddressesSpecimen, StatusFlowSpecimen } from '@/src/components/marketing/guides/GuideSpecimens';
import { publicPageMetadata } from '@/src/lib/metadata';
import { guides } from '@/src/lib/guides';
import { BugReportSpecimen, GardenCommentSpecimen, ReviewChecklistSpecimen } from '@/src/components/marketing/guides/PracticalReviewSpecimens';
import { ThreadSpecimen } from '@/src/components/marketing/LandingSpecimens';
import { AgentSpecimen } from '@/src/components/marketing/AiSpecimens';

export const metadata = publicPageMetadata(guides.index.path, guides.index);

// One card per guide (docs/guides.md); each card's title is its only link.

export default function GuidesPage() {
    return <main className="flex flex-col pb-16">
        <PageHeader title={guides.index.title} lead={guides.index.description} />
        <section id="start-with-your-site" aria-labelledby="start-with-your-site-title" className="flex flex-col gap-8 pt-16 md:pt-24">
            <SectionHeading
                id="start-with-your-site-title"
                title="Start with your site"
                lead={`Plan the review, then add ${brand.name} with the script or the browser extension.`} />
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <GuideTeaser
                    wide
                    href={guides.clientReviews.path}
                    title={guides.clientReviews.title}
                    description={guides.clientReviews.description}
                    label="Review workflow"
                    picture={<ClientReviewThumbnail />} />
                <GuideTeaser
                    href={guides.nextJs.path}
                    title={guides.nextJs.title}
                    description={guides.nextJs.description}
                    label="Script"
                    picture={<NextJsThumbnail />} />
                <GuideTeaser
                    href={guides.browserExtension.path}
                    title={guides.browserExtension.title}
                    description={guides.browserExtension.description}
                    label="Browser extension"
                    picture={<ExtensionThumbnail />} />
            </div>
        </section>
        <section id="install-the-script" aria-labelledby="install-the-script-title" className="flex flex-col gap-8 pt-16 md:pt-24">
            <SectionHeading id="install-the-script-title" title="Install on your platform" lead="Use your site’s placement steps, then check the published installation." />
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {[guides.html, guides.react, guides.wordpress, guides.webflow, guides.shopify].map(guide => (
                    <GuideTeaser key={guide.path} href={guide.path} title={guide.title} description={guide.description} label="Script installation" picture={<ProjectCodeSpecimen />} />
                ))}
            </div>
        </section>
        <section id="run-a-focused-review" aria-labelledby="run-a-focused-review-title" className="flex flex-col gap-8 pt-16 md:pt-24">
            <SectionHeading id="run-a-focused-review-title" title="Run a focused review" lead="Agree what to check, then make each finding reproducible." />
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <GuideTeaser wide href={guides.aiReview.path} title={guides.aiReview.title} description={guides.aiReview.description} label="Review a generated site" picture={<SiteAddressesSpecimen />} />
                <GuideTeaser href={guides.reviewChecklist.path} title={guides.reviewChecklist.title} description={guides.reviewChecklist.description} label="Review checklist" picture={<ReviewChecklistSpecimen />} />
                <GuideTeaser href={guides.bugReport.path} title={guides.bugReport.title} description={guides.bugReport.description} label="Report template" picture={<BugReportSpecimen />} />
                <GuideTeaser wide href={guides.grediceReview.path} title={guides.grediceReview.title} description={guides.grediceReview.description} label="Website review example" picture={<GardenCommentSpecimen />} />
            </div>
        </section>
        <section id="connect-a-coding-tool" aria-labelledby="connect-a-coding-tool-title" className="flex flex-col gap-8 pt-16 md:pt-24">
            <SectionHeading id="connect-a-coding-tool-title" title="Connect a coding tool" lead="Choose a connection and its access before sharing feedback with an agent." />
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <GuideTeaser wide href={guides.mcp.path} title={guides.mcp.title} description={guides.mcp.description} label="MCP setup" picture={<AgentSpecimen />} />
                <GuideTeaser href={guides.aiTriage.path} title={guides.aiTriage.title} description={guides.aiTriage.description} label="Claude Code" picture={<ThreadSpecimen />} />
                <GuideTeaser href={guides.feedbackToPr.path} title={guides.feedbackToPr.title} description={guides.feedbackToPr.description} label="Codex" picture={<StatusFlowSpecimen />} />
                <GuideTeaser wide href={guides.privateCommentCounts.path} title={guides.privateCommentCounts.title} description={guides.privateCommentCounts.description} label="Engineering walkthrough" picture={<CommentCounts />} />
            </div>
        </section>
    </main>;
}
