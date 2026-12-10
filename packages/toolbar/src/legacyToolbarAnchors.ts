import { toolbarAnchorPrefix } from './toolbarParts';
import type { CommentItemPosition } from './components/@types/Comments';

/**
 * Anchors saved on toolbar parts that have moved since, read as the parts that do their job now
 * (docs/toolbar-review.md). Saved selectors come from reviewers' browsers: only these exact shapes are
 * rewritten, into fixed selectors.
 *
 * Copy issue and Copy link were in a thread's Copy menu (`div.uier-copy-menu`, opened by Copy in the
 * thread's header) and are in Thread options now (uier #528): an anchor on either is on that item
 * (`data-uier-copy`), one elsewhere in the menu is on Thread options' menu, and the opener that opened
 * the Copy menu is Thread options' button (`data-uier-thread-options`) in the same header.
 */
const copyMenu = `${toolbarAnchorPrefix}div.uier-copy-menu`;
const threadMenu = `${toolbarAnchorPrefix}div.uier-thread-menu`;
const copyItems: Record<string, string> = { '1': 'issue', '2': 'link' };

function isCopyMenuSelector(selector: string | undefined): selector is string {
    if (!selector?.startsWith(copyMenu)) return false;
    const next = selector.charAt(copyMenu.length);
    return next === '' || next === '>' || next === ':' || next === '.' || next === '[' || next === ' ';
}

function currentSelector(selector: string) {
    const item = /^>div:nth-of-type\(1\)>button:nth-of-type\(([12])\)(?![\d)])/.exec(selector.slice(copyMenu.length))?.[1];
    return item ? `${threadMenu} [data-uier-copy="${copyItems[item]}"]` : threadMenu;
}

/** The old Copy button (`…>span:nth-of-type(n)>button:nth-of-type(1)` in the header's actions): Thread options in that row */
function currentOpener(selector: string) {
    const row = /^(#uier-toolbar>>>[^,]*?)>span:nth-of-type\(\d+\)>button:nth-of-type\(\d+\)$/.exec(selector)?.[1];
    return row ? `${row} [data-uier-thread-options]` : `${toolbarAnchorPrefix}[data-uier-thread-options]`;
}

const cache = new WeakMap<object, CommentItemPosition>();

/** `position` with a moved part's selectors replaced by today's; the same object when nothing moved */
export function currentToolbarAnchor<T extends CommentItemPosition | null | undefined>(position: T): T {
    if (!position || position.type === 'page') return position;
    const cached = cache.get(position);
    if (cached) return cached as T;
    let result: CommentItemPosition = position;
    if (position.type === 'point' && isCopyMenuSelector(position.selector)) {
        result = { ...position, selector: currentSelector(position.selector) };
    } else if (position.type === 'text' && (isCopyMenuSelector(position.startSelector) || isCopyMenuSelector(position.endSelector))) {
        result = {
            ...position,
            startSelector: isCopyMenuSelector(position.startSelector) ? currentSelector(position.startSelector) : position.startSelector,
            endSelector: isCopyMenuSelector(position.endSelector) ? currentSelector(position.endSelector) : position.endSelector
        };
    }
    const nested = position.layer?.nested;
    if (result !== position && nested?.length) {
        result = { ...result, layer: { ...position.layer!, nested: [...nested.slice(0, -1), currentOpener(nested.at(-1)!)] } } as CommentItemPosition;
    }
    cache.set(position, result);
    return result as T;
}
