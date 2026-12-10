# Project comments CLS investigation

[uier #298](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fuier00000002&comment=comment_EILYT0BWoj2U_dE6K5wIw)
reported CLS 0.75 in Edge 157 at 1674 × 1366. The local investigation used Chromium
158.0.8127.18 against `pnpm build` / `next start`, with the real local sign-in and project actions,
20 real API-created threads, 4× CPU slowdown, and the reported desktop viewport plus Mobile Chrome
(393 × 727). No production data or settings were changed.
The baseline source was `3adaec4d938ae2f5eb7c68d262fb193339ab688a`; the same regression ran with
the implementation changes temporarily removed, then restored, in the same worktree and runtime.

The observer starts before the document, records every source rectangle, and calculates the largest
session window: gaps under one second, windows under five seconds, excluding recent input and
toolbar-only sources, like `packages/toolbar/src/checks/webVitals.ts`. Scripts are held until the
server-rendered comments have painted, then released; read-all, a background unread arrival, an empty
search and the app's real Give feedback injection follow. Each run attaches `project-cls.json`.

| Same scenario | Before | After |
| --- | ---: | ---: |
| Desktop CLS | 0.016096 | 0 |
| Mobile CLS | 0.034252 | 0 |
| Desktop board top, unread → read → new unread | 303 → 263 → 303 px | 303 → 303 → 303 px |
| Mobile board top, unread → read → new unread | 400 → 348 → 400 px | 400 → 400 → 400 px |
| Desktop search left, populated → empty | 289 → 481 px | 289 → 289 px |
| View painted before hydration | List | Board |

The original 0.75 was **not** reproduced with this local dataset. These numbers establish the
identified causes and their fixes, not production acceptance in the reporting browser. The
regression fails against the original implementation on both view/geometry assertions even though
its smaller dataset's CLS already falls below 0.1. Both profiles pass after the change, with no
layout-shift entries in this scenario.

## Sources and causes

| Observed shift | Cause | Resolution |
| --- | --- | --- |
| During hydration the count row moves up 40 px on desktop (303 → 263; score 0.000903); 58 px on mobile (406 → 348; score 0.009018, recent input in that run). The server has painted List. | `ProjectComments` reads localStorage in a layout effect and rewrites the URL after the server's list has painted. Board removes the list's status tabs. | Fixed. A request-readable view cookie supplies the server's initial view. Without the cookie the server paints the list, so a browser with no choice never waits on a loading state; one with only the older localStorage preference switches once after hydration, then migrates to the cookie. Explicit URL views win without changing the saved preference. |
| Reading all unread moves the board up 40 px on desktop (score 0.016096) and 52 px on mobile (0.034252), both recent-input entries. An unread arrival moves it back down with the same scores **without** recent input. | The count/action row becomes `sr-only`, removing its height and the flex gap; a new unread thread puts it back. | Fixed. A populated project inbox reserves the row's 32 px height (44 px on touch) and keeps the existing gap. Empty projects still hide the row. |
| In an isolated intermediate run, marking read moves titles and paths 16 px left (desktop score 0.000698; mobile 0.004275, both recent input). | The unread dot and the spacer beneath it are removed from the avatar column. | Fixed. The dot becomes invisible while retaining its width; the selection spacer remains. Later ([uier #330](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fuier00000002&comment=comment_b2Gm-d2cgbuNluXDNRC1q)) the dot moved into the row's left padding, out of the flow, so the reserved gutter and the spacer went. |
| Empty search moves the project header and filter row 192 px right on desktop and shrinks them from 1344 to 960 px (score 0.011817, without recent input). | Header width depends on matching results. Removing the board also removes the shell's width-container marker. Fixing only the header condition leaves a further 24 px shift (score 0.001809 in an intermediate run). | Fixed both causes. Width follows the chosen view throughout a populated inbox; its outer container keeps `data-page-width="wide"` when results empty. |
| Give feedback mounts its toolbar and dialog; search geometry stays unchanged on both profiles. | Toolbar content is in its shadow root with positioned overlays. | No page shift observed; no toolbar changes. The observer retains toolbar-only entries separately and excludes them from CLS. |
| Streamed shells, project header and loading placeholders. | Request-scoped boundaries replace their fallbacks. | No separate shift source observed in these runs. Retained the existing boundaries and skeletons; the local store does not reproduce slow production database streams. |

## Regression coverage

`e2e/project-cls.spec.ts` checks the budget, pre-hydration view and exact board/search geometry on
desktop and mobile. `comment-board.spec.ts` additionally checks legacy preference migration while
scripts are held, URL precedence, reload, cookie fallback with blocked localStorage and URL-only
operation without either saved preference. Board, optimistic/read interactions and tablet coverage
exercise the surrounding layout.

Reproduce on a free port with an up-to-date build:

```sh
PORT=4304 pnpm build
PORT=4304 PLAYWRIGHT_FULL=1 pnpm -C apps/web exec playwright test project-cls.spec.ts --project="Desktop Chrome" --project="Mobile Chrome" --retries=0
```

Recheck the original project in Edge after deployment. If it still reports a higher score, collect
that document's buffered layout-shift sources and the preceding navigation/actions; the page's
whole lifetime, including previous client navigations, contributes to its largest session window.


Project pagination retains the populated width marker and reserved count row even when the first
page has no rows (for example, all matches are in collapsed Archive). Server-side view preference
resolution happens before selecting initial pages, so hydration does not replace the server's view.
Virtual row spacers keep the column's height, which the page scrolls; subsequent pages extend the
column (uier #400). Below 1024 px the inbox spacers preserve its document scroll extent instead, so the list
does not become a small nested viewport. The existing CLS regression remains the geometry guard;
the larger fixture records DOM
and payload measurements separately ([paging](comments-inbox.md#measurement-and-remaining-database-work)).


The paged regression at 4× CPU slowdown measured CLS 0 on desktop and 0.027126 on mobile,
both below 0.1. The mobile entry was the expected shift of existing cards when a live arrival was
inserted above them inside Open; the board top, filter row and search geometry stayed unchanged.
These measurements are local Chromium evidence, not acceptance of the original Edge report.

For uier #410, background socket/action reads use only the paged data endpoint, preserving the page
tree. Every board header reserves its progress slot while idle. `realtime.spec.ts` holds a read and
asserts identical action geometry, node identity and focus, plus reduced-motion and failure/retry
behavior on desktop/mobile. This adds no new production CLS measurement.

The pre-hydration check waits for the Open comments region to be visible while external scripts
remain blocked. Streamed rows alone can still belong to a hidden segment awaiting reveal.

For [uier #439](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fz9tjlbn647k1&comment=comment_K_yAq5Ee4WzEjnCBNx_2z), the loading states draw only what every project has (the
[static shell direction](cache-components.md#rendering-and-data)). Each loading state is still replaced as one subtree
when its boundary reveals, so the loaded page's new nodes are not layout shifts; the geometry outside it stays as
measured: the project header's width (`data-header-wide`), the tabs and the comments' top. The project layout keeps the
header, the tabs and the page under one reveal on purpose: a long name wraps the header to a second line, and a header
revealed on its own would push the comments' loading state down. The comments region (`CommentsSection`) now renders
outside the page's boundary; its hidden heading takes no room, so the loading state and the comments start where they
did. `instant-nav.spec.ts` checks the header's width and the title's position across the reveal and that the loading
board has no Group by, no column actions and the three columns every workflow has.

## Saved folds and classic scrollbars

[uier #484](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fuier00000002&comment=comment_AChySNnO_k2Dsr0PBUYxz)
reported CLS 1.52 in Edge 157 at 1674 × 1366 and identified `div.mx-auto.flex` in the app shell.
The expanded regression uses Chromium 159 with 20 Open and 10 Done threads, a saved In progress
fold, and 4× CPU slowdown. It observes two separate desktop shifts:

| Observed shift | Cause | Resolution |
| --- | --- | --- |
| Done and Archive move 272 px left after hydration. CLS 0.041779 on `6f8a253f` with overlay scrollbars. | The server paints In progress as a 320 px column. Hydration restores its saved 48 px width. | The authorized project page reads the saved tracks from a bounded browser cookie. The server and hydrated Board now agree on a 48 px strip and a 64 px offset to Done. A localStorage-only choice applies on its first hydration and migrates for later loads. |
| A search with no matches moves the shell column 8 px right and the search field 16 px right. CLS 0.007250 with the fold fix in place and a 16 px classic scrollbar. | An overflowing board makes room for the scrollbar. Replacing it with the empty state removes the scrollbar and widens the panel. | The loading frame and desktop panel reserve the same classic scrollbar gutter, so the shell and search keep their horizontal positions. |

The regression holds scripts for the first paint and checks the exact strip geometry before and after
hydration. It then checks the shell and search positions when the board stops overflowing, alongside
the existing read-all, live unread and toolbar scenarios. The local desktop run with both fixes and
classic scrollbars measured CLS 0. Mobile Chromium measured 0.032128 from cards moving down
inside Open after the live arrival. The board top, shell and search stayed in place. The original
production value of 1.52 remains to be rechecked on the reporting project in Edge.

## Empty project loads

[uier #523](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fjoxfkuwjum7w&comment=comment_fWmzAfKoxt6ZdIyq0sz_d)
and [uier #524](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fjoxfkuwjum7w&comment=comment_E-z-eOhL_mm2C07M8xY-k)
reported 3.3 s LCP and 0.32 CLS. The local comparison starts at `734a042f3` (#1030).
It uses Edge 158 on macOS, the 1674 × 1366 desktop viewport, a 393 × 727 touch viewport,
a signed-in workspace with an empty invited project and a client, and a production build
with the local store. Hard loads use an empty HTTP cache, 4× CPU slowdown and 100 ms of
emulated latency. The observers use the CLS session windows described above.

| Scenario | Before | After |
| --- | ---: | ---: |
| Desktop List LCP at 200 KB/s, three runs | median 1.21 s (1.20–1.22 s) | median 1.01 s (0.99–1.54 s) |
| Desktop Board LCP at 65 KB/s, two runs | 3.31–3.32 s | 3.27–3.54 s |
| Desktop CLS on hard loads | 0.000053 | 0.000053 |
| Touch viewport, empty title before scripts → after legacy Board restoration | y 441 → 383 px | y 383 → 383 px |
| Sidebar navigation to empty Board, CLS after click | 0 | 0 |

The largest paint was the second paragraph of the empty state, which explains who
can leave comments. The main stylesheet ended shortly before that paint on the slower
connection. Geist Mono also cost 71,512 transfer bytes on each cold load even though
this page had no visible machine text. The root layout now loads Mono on demand.
The 65 KB/s profile still exceeded 2.5 s, and the timing ranges vary between runs.
The browser's document LCP after a sidebar click still described the preceding Projects
document paint, so only hard loads supply project-page LCP here.

The desktop shift sources were a late Geist Sans swap in the empty-state copy and
small changes in the positions of the access label and Install tab. The probes did
not reproduce a shift of the shell, sidebar or project header. PR #1030 already fixed
the stuck sidebar tooltips shown in the feedback screenshots. A separate delayed-hydration
probe found the 58 px movement above on touch when the browser had the old Board preference
only in localStorage. Empty Active List and Board now keep the same search-row height,
including the known-empty loading state. `e2e/project-cls.spec.ts` holds scripts through
the first paint and asserts that restoring Board leaves the empty title in place.

Recheck both reported values on the original project after deployment. If the values
remain high, a hard-reload Edge trace with the network waterfall and layout-shift sources
can identify the hosted delay and source rectangles.
