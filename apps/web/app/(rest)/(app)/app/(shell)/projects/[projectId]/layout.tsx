
import { projectIconSizes } from '@/src/lib/app/projectIconSizes';
import { getAppI18n } from '@/src/lib/i18n/server';
import { ProjectLoading } from '@/src/components/app/projects/ProjectLoading';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { Badge } from '@/src/components/ui/badge';
import { requireAppContext } from '@/src/lib/app/context';
import { getVisibleProjectForPage as getVisibleProject } from '@/src/lib/app/projectLinkPage';
import { clientSummary, getClient } from '@/src/lib/app/clients';
import { PageHeader } from '@/src/components/app/PageHeader';
import { ProjectTabs } from '@/src/components/app/projects/ProjectTabs';
import { ProjectMark } from '@/src/components/app/projects/ProjectMark';
import { ClientInfo } from '@/src/components/app/clients/ClientInfo';
import { InviteButton } from '@/src/components/app/users/InviteDialog';
import { ProjectAccessInfo } from '@/src/components/app/projects/ProjectAccessInfo';
import { GuestReviewLinks } from '@/src/components/app/projects/GuestReviewLinks';
import { ProjectLinks } from '@/src/components/app/projects/ProjectLinks';
import { projectLinks } from '@/src/lib/app/projectLinks';
import { hasProjectFeedback } from '@/src/lib/app/projectComments';
import { PUBLIC_WORKSPACE_ID } from '@/src/lib/comments/publicProjectPolicy';
import { KnownPageLinks } from '@/src/knownPages';

/**
 * A project: its name (Open review, listing every address, is in the shell's top bar; uier #406), then its tabs with the settings cog at their right
 * end, above its comments, install guide or settings
 */
async function ProjectLayoutContent({ children, params }: LayoutProps<'/app/projects/[projectId]'>) {
    const { t } = await getAppI18n();
    const { projectId } = await params;
    const context = await requireAppContext();
    const project = await getVisibleProject(context, projectId);
    if (!project)
        notFound();
    const hasSites = project.urls.length > 0;
    const [client, feedback] = await Promise.all([
        project.clientId ? getClient(context.workspace.id, project.clientId).then(found => found?.doc) : undefined,
        hasSites && hasProjectFeedback(context, project)
    ]);
    // Those who configure the project (settingsContext's rule) change who can comment from the label
    const canConfigure = context.isAdmin && project.workspaceId !== PUBLIC_WORKSPACE_ID;
    // Who has access shows when only invited people comment; never in uier's own feedback workspace, which every account joins
    const invited = project.access === 'invited' && project.workspaceId !== PUBLIC_WORKSPACE_ID;

    return (
        // On every tab the header and the tabs are the panel's width less the gutters, from the left (`page-wide`), so the
        // header stays put when the board scrolls (uier #363) and no tab has a narrower one (uier #521). So is the page under
        // them (Files, Page checks, Settings, Install; each caps its own reading width), except the comments, which widen
        // what lays things side by side themselves (ProjectComments). The tabs are the header's sibling, not its child, so
        // they can stick under the top bar while the whole page scrolls (uier #413); `--project-tabs` is their height,
        // which what sticks below them (the thread beside the list, the settings' sections) clears.
        <div data-page-width="wide" className="group/project flex flex-col [--project-tabs:2.5rem]">
            <PageHeader
                className="min-w-0 pb-4 page-wide"
                media={<ProjectMark name={project.name} projectId={project.id} url={project.urls[0]} iconSize={projectIconSizes.header} className="size-14 rounded-xl text-xl [&>[data-mark-icon]]:p-2.5" />}
                title={project.name}
                description={(
                    <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        {project.automaticallyManaged && <Badge variant="outline">{t("Automatically managed")}</Badge>}
                        {/* The client opens the projects list filtered to it, on the tab of this project's status (uier #241); hover it for more (uier #421) */}
                        {client && (
                            <ClientInfo
                                client={clientSummary(client)}
                                projectId={project.id}
                                href={KnownPageLinks.clientProjects(client.id, project.status === 'done' ? 'done' : 'active')} />
                        )}
                        {/* Who can comment, with who has access (invited people), the guest links and (for admins) Invite in its
                            popover; admins follow it to People and teams (invited people) or to Who can comment (uier #420, #421) */}
                        <ProjectAccessInfo
                            access={project.access}
                            projectId={project.id}
                            href={canConfigure ? (invited ? KnownPageLinks.projectSettings(project.id, 'people') : KnownPageLinks.projectAccessSettings(project.id)) : undefined}
                            accessHref={canConfigure ? KnownPageLinks.projectAccessSettings(project.id) : undefined}
                            peopleHref={canConfigure ? KnownPageLinks.projectSettings(project.id, 'people') : undefined}
                            people={invited}>
                            {project.access === 'guests' && project.urls[0] && <GuestReviewLinks publicId={project.publicId} urls={project.urls} />}
                            {context.isAdmin && project.access !== 'disabled' && <InviteButton projectId={project.id} variant="outline" className="w-full" />}
                        </ProjectAccessInfo>
                        {project.status === 'done' && (
                            <Badge variant="outline" className="gap-1.5">
                                <span aria-hidden="true" className="size-1.5 rounded-full bg-[hsl(var(--brand-success))]" />{t("Done")}</Badge>
                        )}
                        {/* The project's links to its other tools, set in Settings → General (uier #434) */}
                        <ProjectLinks links={projectLinks(project)} />
                    </span>
                )} />
            <ProjectTabs projectId={project.id} publicId={project.publicId} hasSites={hasSites} filesEnabled={project.workspaceId !== PUBLIC_WORKSPACE_ID} install={hasSites && !feedback} />
            {/* The comments' filter row sits closer under the tabs than the other pages (uier #495), as far under them as its divider is under it (8 px, uier #511) */}
            <div className="flex flex-col gap-6 pt-6 not-has-[[data-project-comments]]:page-wide has-[[data-project-comments]]:pt-2">
                {children}
            </div>
        </div>
    );
}

export default function ProjectLayout(props: Parameters<typeof ProjectLayoutContent>[0]) {
    // Shaped like the project's header, tabs and comments, as wide as they will be (uier #344)
    return <Suspense fallback={<ProjectLoading />}><ProjectLayoutContent {...props} /></Suspense>;
}
