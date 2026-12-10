# Comment filters and priority

- Priority shows as `PriorityFlag` (`comments/PriorityFlag.tsx`), Lucide's `Flag` in the priority's colour (Low
  `--muted-foreground`, Normal `--foreground`, High `--brand-warning`, Urgent `--destructive`; BRAND.md, "Colour"),
  beside the name in the thread, the Priority filter and Set priority; on rows and cards the flag stands alone
  (`PriorityLabel`, `role="img"` named "High priority", no tooltip, like the row's Private lock). It is coloured
  through `stroke`, because highlighted menu and select items set the text colour of everything in them.
  `e2e/priority-flag.spec.ts` covers it.
- `CommentFilters` also serves My work ([app shell](app-shell.md)), which lists several projects: it passes `projects` and
  `project` for a Project filter (first in the popover, each project with its `ProjectMark`; the chip reads "Project: Shop";
  Clear filters clears it too) and `onView` for its own List/Board memory, and leaves out `environments` (no Environment
  and page filter) and `statusCounts` (no status tabs, and no Status filter on its board, which groups by category).
  A project's comments pass neither `projects` nor `onView`.
- On a project's comments the filter row ends in the app's divider (`filtersDivider` in `CommentsViewToggle.tsx`,
  `border-border`, in the list and the board, the loading header too; it runs to the panel's edges like the project
  tabs' line, [uier #498](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fz9tjlbn647k1&comment=comment_DvH58cXN9VAYoaM_B5KcQ)) and sits 8 px under the
  project's tabs instead of the other pages' 24 px, as far as its divider is under it, so the row's space above and below is equal at every width ([uier #511](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fuier00000002&comment=comment_WjVDsvTtrJ6DEVmHUB-Yo)) (`data-project-comments` on the comments, read by the project layout;
  [uier #495](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fuier00000002&comment=comment_LR-sL0UFZLeYvt-vbZbdS)).
- The comments' filter bar (`CommentFilters.tsx`): in the list the status tabs first, left-aligned at the list's left edge
  ([uier #405](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fz9tjlbn647k1&comment=comment_fQEilWWPBW-H35qpwStTM); below), then at the right end of that row the filters in
  effect, the Archive's sort (in the Archive only), Filter, Group by, the search and List/Board, the search directly left of List/Board in the list and the board
  ([uier #403](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fz9tjlbn647k1&comment=comment_TyebDCmyAli8-wC0qBZDY); `filterControls`, `searchInput` and `statusTabsBox` in `CommentsViewToggle.tsx`, shared with the loading
  header; [uier #411](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fz9tjlbn647k1&comment=comment_uA2peoXUrJYMWoMxg5LPO) moved it there from left of Filter, uier #403). Filter and Group by are icon-only ghost buttons, no outline and no words
  ([uier #404](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fz9tjlbn647k1&comment=comment_32FuLmqvjAFqPTxak92oh), `filterIconButton`): each has a tooltip and is named by it ("Filter", "Group by"), and
  Filter's corner badge counts the filters in effect, its name then "Filter 2". Filter is one button (a popover with Status on the board only (below), Priority, Environment
  and page, People (Everyone, Assigned to me, Unassigned, Opened by me), Only unread (plus the open thread) and, on a project's comments, Only archived). On a touch screen the search, Filter, Group by and the List/Board group are one height, 44 px:
  the group's 3 px padding around 38 px tabs; uier #277. The search is 16rem; the row stays one line from `sm`, the
  search giving up its room first, down to 6rem (its placeholder then ends in an ellipsis), then the tabs, which scroll
  sideways. This replaces uier #355, #384 and #398, where the search (with the tabs after it) took the first column's
  width; nothing measures the column any more. The search's one clear button is its own (Clear search): the app's
  `Input` hides the browser's native search cancel button on every `type="search"` field, so Edge and Chrome do not show
  a second one ([uier #520](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fz9tjlbn647k1&comment=comment_RQEKGUF1HgzIDGSZfMQ9A)).
  The filters in effect and the count
  line sit right-aligned against Filter. The status tabs
  (list only, `StatusTabs`: Active, Done and All, with counts) start the row; on a phone, below `sm`, the search shares
  the row with Filter, Group by and List/Board, taking the room they leave, and the tabs take their own line under the
  row (before the filters in effect),
  filling the width and sharing the room, uier #278. Active, the default with no `?status=`, is every status
  but Done; `statusMatches` in `commentLabels.ts`). Open, In progress and Ready to verify fold under Active
  (`activeStatusFilters`) to keep the tabs narrow: the "Active statuses" button beside the Active tab (24px wide, the WCAG 2.5.8 minimum; wider on touch) opens a menu of
  Active and the three, each with its count, and a choice closes it. The Active tab then names the choice ("Active: In
  progress 4") and stays pressed; pressing it again goes back to every active status. `?status=open`, `in-progress` and
  `ready` links still open on that status. The tabs have no `StateDot`, so Done never reads as a
  notification; the three statuses in the menu show theirs in its colour ([status colours](comments-inbox.md)). A tab whose
  comments (with the other filters applied) include unread ones has the unread dot after its count, chosen or not, and so
  does each menu item ([uier #346](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fuier00000002&comment=comment_xBbWYsilDxsQa0FGcc-0p); `statusUnread` from `ProjectComments`, a 6 px dot in the brand accent like a row's,
  in its own fixed room in the menus so the counts line up). Assistive tech hears "Unread" as the tab's description
  (`aria-describedby`), so a tab's name stays its label and count ("Done 3"). The toolbar's inbox tabs and menus do the
  same (`TabUnread` in `CommentsSidebarHeader.tsx`, `unread` from `useInboxComments`; `inbox.hasUnread`): with All pages
  and no search, Unread or Assigned to me, where the tabs' counts come from the activity summary, so do the dots (its
  `unreadOpen`, `unreadInProgress`, `unreadReady`, `unreadDone` and `unreadArchived`, every thread whether loaded or
  not); otherwise, like the counts, from the listed comments of the chosen pages. The menu button is a plain button inside the toggle group: Tab reaches it,
  the arrow keys move between the tabs only. Each filter in effect shows in the search row, right-aligned just left of Filter (uier #209, #403, #411; in the list and the board,
  wrapping only when there is no room; on a phone they go to their own line under the row), named by its filter in muted text ("Priority: Urgent",
  "Environment: Production", "Page: /app/…", "People: Unassigned", "Author: Ana", and "Only unread"), with its own
  clear button, named by its visible text first so the name contains the label (WCAG 2.5.3): "Page: /app/…, clear filter",
  "Author: Ana, clear filter", "Only unread, clear filter". The count line under them (`TriageSelection`) has the unread
  count, a toggle for Only unread (uier #193, like the toolbar's Unread toggle: the kit's `Toggle`, named "7 unread, show
  only unread", pressed while the filter is on, the count still in the unread accent; while the filter is on it stays, at "0 unread"
  in muted text too, so it can be turned off where it was turned on), then Mark all as read right beside it (a small filled `secondary` button whose icon takes the unread
  accent, so it reads as that count's action). There is no Select (uier #179): selecting starts from a row's box, x, or a long press on a
  touch screen ([App triage](triage.md#selection)). The toolbar's inbox has the same count line under its
  filters (`packages/toolbar/src/components/sidebar/MarkAllRead.tsx`: "7 unread", then Mark all as read with its icon), and its
  Unread toggle ("Unread 7") is a filter like Only unread here: no dot, the count in the unread accent. Its status tabs are these
  (uier #216, `CommentsStatusTabs` in `sidebar/CommentsSidebarHeader.tsx`): Active (`unresolved`, the default), Done and All, with the
  same Active statuses menu (a toolbar `Popper`, the `uier-status-filter-menu` part: Active, then Open, In progress and Ready to verify
  with their status dots and counts) and the same "Active: In progress 4" tab, underlined like the toolbar's other tabs. Site-wide
  counts come from the activity summary, Open as its not-done count less In progress and Ready to verify. Neither view has "15 of 93 comments": the
  list's status tabs and the board's columns already count what is shown. Where the comments are at least 56rem wide
  (`@4xl/comments`, `countLineInHeader` in `CommentFilters.tsx`; uier #300; 42rem before the status tabs joined the row. The
  query measures the reading column, at most 60rem, while the header itself is then as wide as the list with its thread) the count line is in the search row instead, right-aligned
  just left of the filters in effect, after the status tabs (`CommentFilters`' `countLine`), and `TriageSelection`'s own line is hidden there: an
  unread count appearing or going to zero changes only that spot (the filters in effect are right-aligned against Filter, so they
  stay too), and with no unread count it is `sr-only`. That width fits the search, the status tabs (with a folded status
  named, "Active: In progress 4"), the count, Filter and List/Board on one line. Narrower (a phone, a tablet), the count line
  keeps its own row under the search row. There a populated project inbox keeps the count line's
  32 px height (44 px on touch) when it has no unread count, so automatic reads and incoming unread feedback do not move the list or board.
  Empty projects hide it; callers without `reserveLine` retain the collapsed `sr-only` line. Its status stays mounted
  for announcements. The count line has no side padding of its own and takes the filters header's width, so its
  edges line up with the search row (and the view toggle) in the list and the board, the board's wide layout too; Select shown results and the bulk actions are in the selection bar that
  floats over the end of the comments once something is selected ([App triage](triage.md#selection)).
  `LocationFilter`: its trigger is named by what it shows, then "environment and page" ("Production · /pricing, environment and page").
  Environments on the left, the chosen environment's pages on the right with a search,
  sections such as `/blog/*` and "Pages under" a typed path, matched by `pageFilter.ts` (the sections and their matching come from
  `@uier/toolbar/page-sections`, which the toolbar inbox's `LocationPicker` uses for the same split: environments, this page, all pages and the sections
  on its left, the other pages with their search on its right). Choosing an environment
  keeps the panel open and reloads its pages. "Removed addresses" and
  "Source not recorded" show only when comments have that source (`historySources`, returned by the authorized
  server scan for the complete environment scope); when that is not
  known they show, and a chosen one always shows. The pages column has no environment label of its own: the
  environment column beside it shows the choice. The chosen environment and page have the `accent` background
  as well as the check mark. Each option has a `title` with its full label, since long paths are
  truncated. Where the chosen environment's addresses share a [base path](environments.md) (`/cms`; with All
  environments, one every environment shares) and every listed page is under it, the pages, sections, a typed or
  pasted path, the trigger and the Page chip read relative to it (`/articles`, `locationPageBase`); option and chip
  titles keep the full path, and so do the filter's value and `?page=` ([uier #516](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fz9tjlbn647k1&comment=comment_Ggva3iOBojx_byJhSHjGX)).


`e2e/triage.spec.ts` checks the filter row in a project without labels: Filter, Search and List/Board
share a row, with the active chip to the left of Filter on desktop and below the row on a phone.

The board has no status tabs: its Filter popover starts with Status (uier #335, `boardStatusFilters` and `boardStatusFilter` in
`commentLabels.ts`): All statuses, then Open, In progress, Ready to verify and Done, each with its status dot and count. It
is the list's `?status=`, so a status chosen in one view stays in the other; Active and All show every column on the board.
A status narrows the board to that column: the other columns stay, empty, as drop targets, and
Select shown results takes only what is shown. It shows in effect as "Status: Done", counts in Filter's badge, and Clear
filters (or its chip) goes back to every column. `comment-board.spec.ts` covers it.

Only archived, the last choice in the Filter popover, opens archived threads with the All status selected (`archive=only`).
It moved there from its own toggle in the filter row so the row stays short ([uier #485](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fuier00000001&comment=comment_dUPm60LuvpFCJg7EHgS_1)).
Its label has the archive's count and the unread dot (described as "Unread"). While it is on it shows in effect as
"Archived" (with the archive icon, named "Archived, clear filter") and counts in Filter's badge; its chip, the checkbox
and Clear filters leave the Archive for the default status.
Existing `status=archived` links resolve to the same view. Status, search, people, page,
priority, unread, author, label and environment still filter the archive. The Archive
list has its own total and sort. The toolbar's Archive toggle uses the same separation
and Open in app carries the archive and status choices in its link.

## Date filter

On a project, choose Created, Completed or Last activity under Date in the Filter popover.
Choose the last 7, 30 or 90 days, older than 30 or 90 days, or a custom range and apply it.
Presets use rolling 24-hour days. A custom range includes both calendar dates in the time zone
shown in the form. It starts with the browser's zone and preserves that zone when shared or
edited. Completed uses the most recent recorded completion, including after reopening. Legacy
Done threads without a completion timestamp use Last activity, which comes from the updated time
or the creation time when the updated time is missing.
The chip names the field and period. Its clear button, Any time and Clear filters remove it.
List, Board and Archive share the filter and their counts reflect it.
On the board, Archive all uses the cutoff of the displayed results for a rolling preset.

## Label filter

The Filter popover offers one Label (`?label=<stable id>`) on project lists/boards and My work.
Its chip names the selected label and clears it; Clear filters also removes it. It combines with
priority, people, status, search and location, and applies before status counts and board grouping.
Unavailable IDs yield an empty match with an explicit removable chip, never an unfiltered list.
My work offers catalogs from its visible projects (limited by its Project filter); label names
authored by admins remain as saved. App label writes optimistically update the thread, rows, cards
and filters together and roll back on failure. Labels do not change sorting or status categories.
The shared query backend also supports the member-only `labels` set field before paging, totals
and facets; see [comment query](comment-query.md). Toolbar filtering is follow-up work.

Project Board/List filter changes fetch bounded summary pages without a page navigation. Search
includes replies on off-page threads; category/status counts and page options come from complete
server matches. Column paging keys are effective custom-status IDs. The unread action says Mark
shown as read while additional unread matches are not loaded. See [paging](comments-inbox.md#paged-project-comments).

The view toggle records an implicit current List/Board choice in the existing history entry before
pushing the new choice. Back therefore restores that view even though the browser now remembers
the later choice; an initial visit without either saved preference still keeps its original URL.

Group by sits to the right of Filter on project inboxes and boards, icon-only like it (uier #404). It is a shared project
presentation setting, independent of the Label filter: choosing swimlanes does not exclude
other threads. Only members allowed to triage can save it; label catalogs are unchanged.
A project without labels has nothing to group by, so the row leaves Group by out, with no gap, until it has a label ([uier #429](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fuier00000002&comment=comment_cbInEVI5US4Ee9BfsLiUF)).
The loading filter row uses the same icon-button variant and size as the loaded status menus, so their chevrons keep their size when comments arrive (uier #381).
