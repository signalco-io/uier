import type { DbProject } from './model';
import type { OriginFilter } from '../repo/originFilter';

export type ProjectEnvironment = { origin: string; label: string; group?: string };
export type EnvironmentOption = {
    id: string;
    label: string;
    /** The path its addresses add to their origins (`/cms`), when they all share one; the app shows page paths relative to it */
    base?: string;
};
export type FeedbackSource = {
    environment: string;
    label: string;
    origin?: string;
    available: boolean;
    /** The path the project's address on this origin adds to it (`/cms`); the app shows the page path relative to it */
    base?: string;
};

export function configuredEnvironments(project: Pick<DbProject, 'urls' | 'environments'>) {
    return [...new Set(project.urls.map(url => new URL(url).origin))].map(origin => {
        const saved = project.environments?.find(item => item.origin === origin);
        return { origin, label: saved?.label || origin, group: saved?.group };
    });
}

function environmentId(item: ProjectEnvironment) {
    return item.group ? `group:${item.group}` : `origin:${item.origin}`;
}

export function environmentOptions(project: Pick<DbProject, 'urls' | 'environments'>): EnvironmentOption[] {
    const options = new Map<string, string>();
    for (const item of configuredEnvironments(project))
        options.set(environmentId(item), item.group ? `${item.group} (shared)` : item.label);
    return [...options].map(([id, label]) => ({ id, label }));
}

/**
 * The path the project's address on `origin` adds to it: `/cms` for `https://example.com/cms`. Only when every address on
 * that origin has the same one, so a shortened page path never hides which of them it is under (`/` and `/cms`, or `/cms`
 * and `/admin`, give none).
 */
export function originPageBase(project: Pick<DbProject, 'urls'>, origin: string | undefined) {
    if (!origin) return undefined;
    const paths = new Set(project.urls.flatMap(address => {
        const url = new URL(address);
        return url.origin === origin ? [url.pathname.replace(/\/+$/, '')] : [];
    }));
    const [base] = paths;
    return paths.size === 1 && base ? base : undefined;
}

/** `environmentOptions` with the base path their addresses share, for the app's page filter (`LocationFilter`) */
export function environmentOptionsWithBases(project: Pick<DbProject, 'urls' | 'environments'>): EnvironmentOption[] {
    const bases = new Map<string, Set<string | undefined>>();
    for (const item of configuredEnvironments(project)) {
        const id = environmentId(item);
        bases.set(id, (bases.get(id) ?? new Set()).add(originPageBase(project, item.origin)));
    }
    return environmentOptions(project).map(option => {
        const shared = bases.get(option.id);
        const [base] = shared ?? [];
        return shared?.size === 1 && base ? { ...option, base } : option;
    });
}

export function isEnvironmentSelection(project: Pick<DbProject, 'urls' | 'environments'>, input?: string | null): input is string {
    return input === 'all' || input === 'unknown' || input === 'removed' || environmentOptions(project).some(option => option.id === input);
}

export function environmentSelection(project: DbProject, input?: string | null, origin?: string) {
    if (isEnvironmentSelection(project, input)) return input;
    const current = configuredEnvironments(project).find(item => item.origin === origin);
    return current ? environmentId(current) : environmentOptions(project)[0]?.id ?? 'unknown';
}

export function environmentFilter(project: DbProject, selection: string): OriginFilter | undefined {
    const configured = configuredEnvironments(project);
    if (selection === 'all') return undefined;
    if (selection === 'unknown') return { origins: [], unknown: true };
    if (selection === 'removed') return { origins: configured.map(item => item.origin), exclude: true };
    return { origins: configured.filter(item => environmentId(item) === selection).map(item => item.origin) };
}

/** Never infer or rewrite an older comment's source from today's main address. */
export function feedbackSource(project: DbProject, origin?: string): FeedbackSource {
    if (!origin) return { environment: 'unknown', label: 'Source not recorded', available: false };
    const item = configuredEnvironments(project).find(item => item.origin === origin);
    if (item) return { environment: environmentId(item), label: item.label, origin, available: true };
    // Old/corrupt records must never become executable links.
    let safe: string | undefined;
    try {
        const url = new URL(origin);
        if (['http:', 'https:'].includes(url.protocol) && url.origin === origin) safe = origin;
    } catch { /* Source remains unavailable. */ }
    return { environment: 'removed', label: 'Removed address', origin: safe, available: false };
}
