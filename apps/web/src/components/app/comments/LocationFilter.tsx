'use client';

import { useAppI18n } from '@/src/lib/i18n/client';

import { useMemo, useRef, useState, useTransition, type KeyboardEvent, type ReactNode } from 'react';
import { CheckIcon, ChevronDownIcon, FileIcon, FolderIcon, GlobeIcon, SearchIcon } from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/src/components/ui/input-group';
import { Popover, PopoverContent, PopoverTrigger } from '@/src/components/ui/popover';
import { cn } from '@/src/lib/utils';
import type { EnvironmentOption } from '../../../lib/app/environments';
import { pageSections, type PageSection } from '@uier/toolbar/page-sections';
import { locationPageBase, pageFilterBase, relativePageFilter, relativePagePath } from './pageFilter';

export type PageCount = { path: string; count: number };
/** A page as listed: `path` relative to the environment's base path (`/articles` for `/cms/articles`), `full` as stored */
type ListedPage = PageCount & { full: string };

const historyEnvironments = [
    { id: 'removed', label: 'Removed addresses' },
    { id: 'unknown', label: 'Source not recorded' }
];

/** Shown pages before searching; typing finds the rest */
const maxPages = 50;

function Option({ selected, icon, label, detail, title, onSelect }: {
    selected: boolean;
    icon?: ReactNode;
    label: ReactNode;
    detail?: ReactNode;
    /** The full text on hover, since long labels (paths) are truncated */
    title?: string;
    onSelect: () => void;
}) {
    const { t } = useAppI18n();
    return (
        <button
            type="button"
            data-option=""
            aria-pressed={selected}
            title={title}
            onClick={onSelect}
            className="flex w-full min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm outline-none hover:bg-muted focus-visible:bg-muted aria-pressed:bg-accent aria-pressed:font-medium aria-pressed:text-accent-foreground [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground">
            {icon}
            <span className="min-w-0 flex-1 truncate">{label}</span>
            {/* Read as "/about, 3 comments" */}
            {detail !== undefined && <span className="shrink-0 text-xs text-muted-foreground tabular-nums"><span className="sr-only">, </span>{typeof detail === 'number' ? <><span aria-hidden="true">{detail}</span><span className="sr-only">{detail === 1 ? t('1 comment') : t('{count} comments', { count: detail })}</span></> : detail}</span>}
            <CheckIcon aria-hidden="true" className={cn(!selected && 'invisible')} />
        </button>
    );
}

function GroupLabel({ children }: { children: ReactNode }) {
    return <p className="m-0 px-2 pt-2 pb-1 text-xs font-medium text-muted-foreground">{children}</p>;
}

/**
 * Where the comments were left, in one control: the environment (which site) on the left and its pages
 * on the right. Choosing an environment reloads the pages beside it. Pages can be searched; sections with
 * several pages (`/blog/*`) and a typed path match every page under it. Where the environment's address has a base
 * path (`https://example.com/cms`), pages, sections and the typed path read relative to it (`locationPageBase`); the
 * filter's value stays the full path.
 */
export function LocationFilter({ environment, environments, historySources, page, pages, onEnvironment, onPage, triggerClassName }: {
    environment?: string;
    environments: EnvironmentOption[];
    /** Which of "removed" and "unknown" have comments; the others are hidden unless chosen. Leave out when not known. */
    historySources?: string[];
    page?: string;
    /** Pages (relative URLs) with their number of comments */
    pages: PageCount[];
    onEnvironment: (value: string | undefined) => void;
    onPage: (value: string | undefined) => void;
    triggerClassName?: string;
}) {
    const { t } = useAppI18n();
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState('');
    const searchRef = useRef<HTMLInputElement>(null);
    // The pages come with the environment's comments from the server
    const [loading, startLoading] = useTransition();
    const environmentLabel = [...environments, ...historyEnvironments].find(item => item.id === environment)?.label;
    const shownEnvironment = historyEnvironments.some(item => item.id === environment) && environmentLabel ? t(environmentLabel) : environmentLabel;
    const prefix = page ? pageFilterBase(page) : undefined;
    const base = locationPageBase(environments, environment, pages);
    const pageLabel = page && relativePageFilter(page, base);
    const summary = [shownEnvironment, pageLabel].filter(Boolean).join(' · ') || t("All environments and pages");

    const { sections, shown, typedPrefix } = useMemo(() => {
        const listed: ListedPage[] = pages.map(item => ({ ...item, path: relativePagePath(item.path, base), full: item.path }));
        // A full path typed or pasted (`/cms/articles`) reads as the listed ones do (`/articles`)
        const typedSearch = base ? relativePagePath(search.trim(), base) : search;
        const query = typedSearch.trim().toLowerCase();
        const fullQuery = search.trim().toLowerCase();
        // Sections: every parent path with at least two pages, shared with the toolbar's inbox
        const { sections, typed } = pageSections(listed, typedSearch);
        const shown = listed
            .filter(item => !query || item.path.toLowerCase().includes(query) || item.full.toLowerCase().includes(fullQuery))
            .sort((a, b) => b.count - a.count || a.path.localeCompare(b.path));
        // The filter keeps the full path: `/cms/blog/*` for the listed section `/blog`
        const asFilter = (section: PageSection<ListedPage>) => ({ filter: `${base ? `${base}${section.base}` : section.base}/*`, base: section.base, matches: section.pages });
        return { sections: sections.map(asFilter), shown, typedPrefix: typed && asFilter(typed) };
    }, [pages, search, base]);

    const total = (items: PageCount[]) => items.reduce((sum, item) => sum + item.count, 0);
    const chooseEnvironment = (value: string | undefined) => startLoading(() => onEnvironment(value));
    const choosePage = (value: string | undefined) => {
        onPage(value);
        setOpen(false);
        setSearch('');
    };
    // Up and down move between the search field and the options
    const moveFocus = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
        const items = [...event.currentTarget.querySelectorAll<HTMLElement>('input, [data-option]')];
        const index = items.indexOf(document.activeElement as HTMLElement);
        const next = items[Math.min(Math.max(index + (event.key === 'ArrowDown' ? 1 : -1), 0), items.length - 1)];
        if (next) {
            event.preventDefault();
            next.focus();
        }
    };

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger render={<Button variant="outline" size="sm" aria-label={t("{value0}, environment and page", { value0: summary })} className={cn('max-w-80 min-w-36 justify-between font-normal pointer-coarse:min-h-11', triggerClassName)} />}>
                {prefix !== undefined ? <FolderIcon data-icon="inline-start" className="text-muted-foreground" />
                    : page ? <FileIcon data-icon="inline-start" className="text-muted-foreground" />
                        : <GlobeIcon data-icon="inline-start" className="text-muted-foreground" />}
                <span className={cn('min-w-0 flex-1 truncate text-left', page && 'font-mono text-[13px]')}>{summary}</span>
                <ChevronDownIcon data-icon="inline-end" className="text-muted-foreground" />
            </PopoverTrigger>
            {/* Environments left, their pages right (stacked on narrow screens); opens in the page search, so typing filters right away */}
            <PopoverContent align="start" className="grid w-[min(40rem,calc(100vw-2rem))] gap-0 p-0 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]" onKeyDown={moveFocus}
                initialFocus={() => searchRef.current}>
                <div role="group" aria-label={t("Environment")} className="flex flex-col border-b p-1 sm:max-h-96 sm:overflow-y-auto sm:border-r sm:border-b-0">
                    <GroupLabel>{t("Environment")}</GroupLabel>
                    <Option selected={!environment || environment === 'all'} icon={<GlobeIcon aria-hidden="true" />} label={t("All environments")}
                        onSelect={() => chooseEnvironment(undefined)} />
                    {environments.map(item => (
                        <Option key={item.id} selected={environment === item.id} label={item.label} title={item.label} onSelect={() => chooseEnvironment(item.id)} />
                    ))}
                    {historyEnvironments.filter(item => !historySources || historySources.includes(item.id) || environment === item.id).map(item => (
                        <Option key={item.id} selected={environment === item.id} label={<span className="text-muted-foreground">{t(item.label)}</span>} title={t(item.label)}
                            onSelect={() => chooseEnvironment(item.id)} />
                    ))}
                </div>
                <div aria-busy={loading} className={cn('flex min-w-0 flex-col gap-1 p-1 transition-opacity', loading && 'opacity-60')}>
                    {/* The environment column beside it shows which environment the pages are from */}
                    <GroupLabel>{t("Pages")}</GroupLabel>
                    <div className="px-1">
                        <InputGroup className="h-8">
                            <InputGroupAddon><SearchIcon aria-hidden="true" /></InputGroupAddon>
                            <InputGroupInput ref={searchRef} type="search" value={search} onChange={event => setSearch(event.target.value)}
                                aria-label={t("Search pages")} placeholder={t("Search pages or type a path")} className="font-mono text-[13px]" />
                        </InputGroup>
                    </div>
                    <div role="group" aria-label={t("Pages")} className="flex max-h-72 flex-col overflow-y-auto">
                        {!search && (
                            <Option selected={!page} icon={<GlobeIcon aria-hidden="true" />} label={t("All pages")} detail={total(pages)} onSelect={() => choosePage(undefined)} />
                        )}
                        {typedPrefix && (
                            <Option selected={page === typedPrefix.filter} icon={<FolderIcon aria-hidden="true" />}
                                label={<>{t("Pages under ")}<span className="font-mono text-[13px]">{typedPrefix.base}</span></>} title={t("Pages under {value0}", { value0: typedPrefix.filter.slice(0, -2) })}
                                detail={total(typedPrefix.matches)} onSelect={() => choosePage(typedPrefix.filter)} />
                        )}
                        {sections.length > 0 && <GroupLabel>{t("Sections")}</GroupLabel>}
                        {sections.map(section => (
                            <Option key={section.filter} selected={page === section.filter} icon={<FolderIcon aria-hidden="true" />}
                                label={<span className="font-mono text-[13px]">{section.base}/…</span>} title={`${section.filter.slice(0, -2)}/…`}
                                detail={t("{pages} pages · {comments} comments", { pages: section.matches.length, comments: total(section.matches) })} onSelect={() => choosePage(section.filter)} />
                        ))}
                        {shown.length > 0 && sections.length > 0 && <GroupLabel>{t("Single pages")}</GroupLabel>}
                        {shown.slice(0, maxPages).map(item => (
                            <Option key={item.full} selected={page === item.full} icon={<FileIcon aria-hidden="true" />}
                                label={<span className="font-mono text-[13px]">{item.path}</span>} title={item.full} detail={item.count} onSelect={() => choosePage(item.full)} />
                        ))}
                        {shown.length > maxPages && <p className="m-0 px-2 py-1.5 text-xs text-muted-foreground">{t("Type to find the other {count} pages.", { count: shown.length - maxPages })}</p>}
                        {search && !shown.length && !sections.length && !typedPrefix && (
                            <p className="m-0 px-2 py-1.5 text-sm text-muted-foreground">{t("No pages match. Type a path that starts with / to match every page under it.")}</p>
                        )}
                    </div>
                </div>
            </PopoverContent>
        </Popover>
    );
}
