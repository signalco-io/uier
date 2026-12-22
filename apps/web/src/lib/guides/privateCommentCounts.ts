import { brand } from '@uier/brand';

// Keep the worked example tied to the published change as the live implementation evolves.
const revision = `${brand.repository}/blob/c08c939800ac901e4b30a3f4d94183c00733395e/apps/web`;
export const countSources = {
    changes: `${brand.repository}/pull/809/files`,
    visibility: `${revision}/src/lib/review/comments.ts#L84-L92`,
    loader: `${revision}/src/lib/app/sidebarProjects.ts#L29-L38`,
    query: `${revision}/src/lib/repo/cosmosCommentsStore.ts#L322-L328`,
    fixture: `${revision}/e2e/sidebarActivity.api.spec.ts#L139-L159`,
    queryTest: `${revision}/e2e/sidebarActivity.api.spec.ts#L161-L179`,
    browser: `${revision}/e2e/sidebar-projects.spec.ts#L66-L84`
};

export const countViews = [
    { label: 'Unfiltered', shared: 4, private: 2 },
    { label: 'Author', shared: 4, private: 1 },
    { label: 'Reader', shared: 4, private: 0 }
] as const;
