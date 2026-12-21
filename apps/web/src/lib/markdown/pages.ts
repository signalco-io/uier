import { KnownPages } from '../../knownPages';
import type { DocumentPage } from './document';

// Keep OpenAPI schemas, the comparison ledger and guide content off the ordinary HTML path.
// Match only a section or a single slug. The exact page must still exist in its collection.
const collections = [
    { matches: (path: string) => path.startsWith('/features/') || path === KnownPages.BrowserExtension,
        load: async () => (await import('./features')).features },
    { matches: (path: string) => path === KnownPages.Guides || path.startsWith('/guides/'),
        load: async () => (await import('./guides')).guidePages },
    { matches: (path: string) => path === KnownPages.DeveloperTools || path === KnownPages.DeveloperApi || path === KnownPages.McpServer,
        load: async () => (await import('./developers')).developerPages },
    { matches: (path: string) => path === KnownPages.Integrations || path.startsWith('/integrations/'),
        load: async () => (await import('./integrations')).integrationPages },
    { matches: (path: string) => path === KnownPages.Compare || path.startsWith('/compare/'),
        load: async () => (await import('./comparisons')).comparisonPages }
];

export function collectionFor(path: string) {
    if (!/^\/[a-z-]+(?:\/[a-z0-9-]+)?$/.test(path)) return;
    return collections.find(collection => collection.matches(path));
}

export async function fullGuidePages(): Promise<DocumentPage[]> {
    const sections = await Promise.all(collections.map(collection => collection.load()));
    return sections.flat().filter(page => !page.coveredByOverview);
}
