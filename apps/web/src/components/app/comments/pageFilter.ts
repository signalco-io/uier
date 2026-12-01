import { inSection } from '@uier/toolbar/page-sections';

/** `/blog/*` filters the section `/blog`: its own page and every page under it. Anything else is one page. */
export function pageFilterBase(filter: string) {
    return filter.endsWith('/*') ? filter.slice(0, -2) : undefined;
}

/** Whether a comment's page (a relative URL, which can carry its saved query) matches the page filter */
export function pageMatches(filter: string, path: string) {
    const base = pageFilterBase(filter);
    if (base === undefined)
        return path === filter;
    return inSection(base, path);
}

/**
 * A page path as the app shows it, relative to the base path of its project's address (`base`, `/cms` for
 * `https://example.com/cms`): `/cms/articles` shows as `/articles` and `/cms` itself as `/`. Only at a path segment
 * boundary (`/cmsx` stays). The stored path, links and filters keep the full path.
 */
export function relativePagePath(path: string, base: string | undefined) {
    if (!base || base === '/' || !inSection(base, path)) return path;
    const rest = path.slice(base.length);
    return rest.startsWith('/') ? rest : `/${rest}`;
}

/** A page filter (a page, or a section `/cms/blog/*`) as the app shows it: `/blog/…` */
export function relativePageFilter(filter: string, base: string | undefined) {
    const section = pageFilterBase(filter);
    if (section === undefined) return relativePagePath(filter, base);
    return `${relativePagePath(section, base).replace(/\/$/, '')}/…`;
}

/**
 * The base path the page filter's pages are shown relative to: the chosen environment's (with all environments,
 * the one every environment shares), and only while every listed page is under it, so two pages never read alike.
 */
export function locationPageBase(environments: { id: string; base?: string }[], environment: string | undefined, pages: { path: string }[]) {
    const all = !environment || environment === 'all';
    const chosen = all ? environments : environments.filter(item => item.id === environment);
    const bases = new Set(chosen.map(item => item.base));
    const [base] = bases;
    if (!chosen.length || bases.size !== 1 || !base) return undefined;
    return pages.every(page => inSection(base, page.path)) ? base : undefined;
}
