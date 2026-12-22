# App shell, navigation and the projects list

The shell and each request-dependent segment use the boundaries described in
[Cache Components](cache-components.md). The initial shell contains no private data. Proxy completes
document access decisions before it streams; pages and actions retain their own checks.

`ClientProvider` owns theme and document-policy handling. Its next-themes initializer stays inert;
the root layout owns the fixed hash-authorized theme script. The Next app has no React Query provider;
the separately bundled review toolbar owns its own query cache.

- **Notification landmark.** App pages mount the shadcn Sonner toaster in a persistent UI SDK layer,
  so toasts remain readable and actionable while a dialog or sidebar sheet is open. On phones the
  toaster clears the review toolbar when it is on screen. The public layout
  mounts `PublicNotifications` inside the theme provider; `ClientProvider` does not import that
  notification implementation into app routes. Both containers otherwise expose the same "Notifications alt+T" region, even when empty.
  The public container (`@uier/ui-notifications`) has its own toaster id, so the app's `toast()` calls never show in it:
  a public page that also mounts the app's toaster (`/brand/components`) shows each toast once.
  `e2e/app.spec.ts` checks one notification region and axe `landmark-unique` on the project, projects
  list and account pages. This rule is outside the WCAG tags used by the general accessibility scan.
  `e2e/brand.spec.ts` checks that an open sheet leaves the toast action usable.
- **Layout.** `(shell)/layout.tsx` is the sidebar (`AppSidebar`: workspace switcher (its menu lists the
  person's workspaces to switch between, the current one checked, also when it is the only one (uier #257), creates one (`createWorkspaceAction`, a dialog for the name) and, for admins, opens Workspace
  settings; for everyone else, when a visible project has a client, Workspace opens the area's Clients tab. This menu is the
  way to the workspace area: the sidebar has no Workspace link (uier #471)), My work first (uier #472), then Projects (the projects index), active projects (every project when grouped by status) with a
  Create project icon link and a Sort and Group menu (`ProjectOrderMenu`) in their header, then at the bottom Give feedback and the account menu: rows like the navigation's, 4px apart like them (uier #165: the footer `gap-1 pt-1`), the person's avatar centred in their 16px icon column so
  its name starts with the labels above; the email is in the account menu, with Keyboard shortcuts). The rows' tooltips
  (a project's name, Give feedback) open only while the sidebar is collapsed to icons: expanded, `SidebarMenuButton`
  disables its `Tooltip` (never `hidden` on the content, which the tooltip owns: overriding it left every hovered row's
  tooltip open), and the tooltip's arrow sits outside its edge, by `data-side`, not over the text
  ([uier #522](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fjoxfkuwjum7w&comment=comment_iKbGAzT8EIw8ztcyi5uxj)). The navigation's
  links are one tab stop (the current page's): ↓ and ↑, Home and End move between them; `LinkTabs` move with ← and →
  ([keyboard](keyboard.md)). The layout also holds `AppShortcuts`, the inset panel with the breadcrumbs
  (`AppBreadcrumbs`, from the path: one line, a long name cut short; a project's crumb starts with its `ProjectMark`,
  the site's favicon, uier #279) and the one invite dialog (`InviteProvider`; `InviteButton` and
  `useInvite()` open it). On a project's pages the top bar ends with its Open review, right-aligned
  (`AppTopBarActions`, from the path like the breadcrumbs and the shell's project list, so it is there while the
  project loads; [uier #406](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fz9tjlbn647k1&comment=comment_0_DzSiHEeSpfq8FjuVjhV)), an outline button, not primary, so it does not draw the eye
  ([uier #412](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fz9tjlbn647k1&comment=comment_Uh084VT42ezfHtm-btgYT)).
  On a phone the breadcrumbs show only the current page and are cut short before it. The sidebar is docked from `lg` (1024 px: landscape tablets and wider), where the panel keeps
  its frame and scrolls inside it; narrower (phones, tablets in portrait) it is a sheet behind the top bar's toggle
  (`useIsMobile`, `hooks/use-mobile.ts`, in step with the `lg:` classes of `ui/sidebar.tsx` and the shell layout) and the
  page scrolls under the sticky top bar, so what sticks there (settings sections, the thread beside the list) sits
  below the bar. On touch, the sheet's controller restores focus to the toggle on dismissal. The sidebar's small
  actions (Sort and Group, Create project) keep their larger hit area on touch
  screens (`pointer-fine:after:hidden`) and take the Active projects label's colour (`text-sidebar-foreground/70`). `PageHeader` keeps its actions on the title's row and wraps the title
  beside them; only below 20rem for the title (a phone) do they go under it. `e2e/tablet.spec.ts` (the Tablet Chrome
  project) covers portrait and landscape tablets. Pages sit in a centred reading column (`max-w-5xl`) on every page, in every view, 24px below the top bar at every width:
  the same space as under `PageHeader` (`pb-6`, the gap to the comments' search; uier #181). An element that lays things
  side by side breaks out of it with the `page-wide` utility (`app/global.css`: the panel's width less the gutters, centred
  on the column; its parent must span the column) and `data-page-width="wide"`, which makes the panel's content a container
  (CSS `:has()`, so it follows a client-side view switch at once) for the registered `--page-wide` length the column sets.
  The desktop panel reserves its classic scrollbar gutter in the loading frame and loaded shell. A board that
  crosses the overflow threshold while loading or filtering keeps the same usable width (uier #484).
  An open modal pauses the desktop panel's scrolling and keeps the gutter and scroll position.
  The container is a wrapper inside the scrolling panel, not the panel: a scroller's `cqw` takes in its own scrollbar where
  scrollbars take room (shown always, as on macOS with a mouse), and the board would then be that much wider than the panel
  and scroll it sideways when its columns fit.
  The rest of the page stays in the reading column. Only the comments board and the
  comments list with its thread beside it ([comments inbox](comments-inbox.md)) do it, and the comments'
  filters header above them, the count line under that header and the project header take their width. [Page checks](page-checks.md)
  takes that width too (uier #214), and so does the project header above it. On a project's Comments and Page checks
  the content and both headers are the full `page-wide` width from the left, with no cap and no centring ([uier #363](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fuier00000002&comment=comment_bqLvicXdinxKaoz_A8cT0)). The project header and tabs are that width on every project tab, and so is every tab's page but the comments (Files,
  Settings, Install; each caps its own reading width), so no tab has a narrower header ([uier #521](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2F77mdglfxC6KXVMZpvUkGN%2Ffiles&comment=comment_OCudbQMqk3WIWcyDcrcM1)):
  the project layout is `data-page-width="wide"`, its header and tabs `page-wide`, and the page under them `page-wide`
  unless it holds the comments (`data-project-comments`), which widen only what lays things side by side. uier's own workspace, which every account joins for Give feedback, is a
  `feedback` option in the switcher for people who are not its admins, and the menu leaves it out (uier #257): their
  sent feedback is in Give feedback's toolbar. Only while a saved selection still has them in it is it listed, checked,
  as "Feedback on uier" beside their own workspaces to switch back to. Every account is in another workspace too
  (`getAppContext` creates its own when it has none), so there is always one to switch to. A project's header is
  `projects/[projectId]/layout.tsx` (the favicon in `PageHeader`'s `media`, beside both the name and the row under it: client (`ClientInfo`, a link to the projects list filtered to it, `KnownPageLinks.clientProjects`, on the Done tab for a done project; uier #241), then who can comment (`ProjectAccessInfo`: its popover has the guest links and Invite for admins; for those who configure the project the label is a link to People and teams when only invited people comment, else to Who can comment in Review settings, `KnownPageLinks.projectAccessSettings`; see header popovers below), then the `ProjectTabs` with the settings cog at their right end (`ProjectSettingsButton`, an icon link
  styled like a tab, with a tooltip, underlined and current on the settings pages; uier #282; it adds its Settings
  label where the tabs' row (`@container/project-tabs`) is at least 28rem wide, uier #331): Comments, [Page checks](page-checks.md) and Install (Settings → Installation and the onboarding
  install step) until a comment from one of the project's addresses arrives (`hasProjectFeedback`); after that Install is
  gone; the tabs' line runs to the inset panel's edges, a divider between the header and the page (uier #237): a 1px
  line whose shadow `clip-path` keeps to its row, so it adds no sideways scrolling); the Comments label lines up with the
  page content and the tabs show no loading spinner (uier #272). One underline slides from the current tab to the
  next, Settings included ([uier #427](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fz9tjlbn647k1&comment=comment_Oa1QWu1pWhexOTAw1snTx)): `ProjectTabs` measures the current link after hydration
  and hides the links' own underline (shown until then), places it without sliding the first time, and moves it
  without sliding under reduced motion. Its pages render the comments,
  page checks, install guide or settings under it. The tabs' row sticks under the top bar while the page scrolls
  ([uier #413](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fz9tjlbn647k1&comment=comment_XruyWNqCAFUbbSnq7G-ux)):
  it is the header's sibling (so its sticky range is the whole project page), `top-12` below lg (under the sticky bar)
  and `top-0` in the panel's scroller from lg, with a background that runs to the panel's edges like the line. The
  project layout sets `--project-tabs` (its 2.5rem height); what sticks below it clears it: the thread beside the
  comments list (`CommentInbox`, its top, height and scroll margins), the rows' scroll margins, `VirtualCommentList`'s
  reveal (`data-sticky-tabs`) and the settings' section links (`SettingsLayout`).
- **Project links** ([uier #434](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fz9tjlbn647k1&comment=comment_TtHasM-SZdDcd8B3elfu-)): after the client and who can comment (and the Done badge), the header's row lists the
  project's links (`ProjectLinks`), each its service's mark and its label, opening in a new tab (`noopener noreferrer`).
  Everyone who sees the header sees them; admins edit them in Settings → General ([project settings](project-settings.md)).
- **Header popovers** (uier #420, #421): the client and who-can-comment labels under a project's name are `LinkPopover`s
  (`src/components/app/LinkPopover.tsx`). Each opens a popover on hover and, when the label is a link, when the keyboard focuses
  it (Tab then moves into it, Escape closes it and leaves the focus on the label); a click or Enter follows the link, and a
  tap on a touch screen opens the popover instead, so everything the link reaches is also in the popover. A label without
  a link (who can comment, for those who don't configure the project) is a button that opens it. A link clicked in
  the popover closes it, since the next page may keep the header. The client's popover shows its mark, name, description,
  how many of its projects the person can see are active and done, Show projects (the label's link) and All clients.
  When only invited people comment, the access popover shows up to four people with access as avatars, a `+N` for the
  rest and their count, a link to People and teams for those who configure the project, Invite and Who can comment. Never
  in uier's own feedback workspace, which every account joins. The counts and people load when the popover opens
  (`projects/headerActions.ts`, server actions that load the project again for the person), refresh on each opening
  without the placeholder, and their placeholder has the loaded row's height, so the popover keeps its size.
- **Project loading** ([uier #344](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fuier00000002&comment=comment_iO2SPR02hm0K7M1qE9GlP)): the Comments and Page checks tabs load in skeletons shaped like the page and
  as wide as it will be, so neither the project header nor the content changes width when the page arrives. Each
  skeleton carries the loaded page's `data-page-width="wide"` and `data-header-wide`, which widen the shell's column
  and the project header. `CommentsLoading` (comments/) draws the search row (search, the list's status tabs, Filter,
  List/Board), the count line's own row where it has one, then the list with the first thread beside it, or the board's
  columns every workflow has (Open, In progress and Done, each with its status's dot), from the left. The header has no
  Archive: it is in the Filter popover (uier #485). The search row needs no data, so it is drawn for real but
  `inert` and `aria-hidden` (search, the status tabs with the address's tab pressed and their counts loading, Filter,
  List/Board with the opening view pressed; [uier #362](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fuier00000002&comment=comment_Wg-1DSXTyPI9bQLuSCxHj)).
  A loading state shows only what every project has; what only some projects or people have appears with the loaded
  page, never as a placeholder that can go away ([uier #439](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fz9tjlbn647k1&comment=comment_K_yAq5Ee4WzEjnCBNx_2z)): Group by (it needs labels), the count line,
  a column's sort and Archive all (for those who may change the board), Ready to verify (verification on), a workflow's
  further statuses, and the Install tab. It picks the view the comments will open in from the address
  (`?view=board`), else the remembered one, and the list for Archive (`?archive=only`, with `?status=archived` accepted) as `ProjectComments` does.
  `ProjectCommentsLoading` (a server component, the page's and `ProjectLoading`'s fallback) holds two answers: the
  prefetched shell's guess from this browser (`CommentsLoading`: the address, read again as the skeleton commits so a
  navigation does not draw the page being left, and the remembered view; the server draws the list), then, under its
  own request-scoped boundary, the request's answer (`AddressCommentsLoading`: the router's `useSearchParams` and the
  view cookie), which streams before any comment is read.
  `PageChecksLoading` (pageChecks/) draws the Across pages and Pages headings for real (the loaded view's own
  components, [page checks](page-checks.md)), and outlines for Across pages' two cards, Pages' count, filter and order,
  and the table (the cards under 48rem). While the project layout itself loads, `ProjectLoading` (projects/) draws the header with the project's
  favicon and name as the sidebar already has them (`ProjectLoadingHeader`, from `useShellInfo`; the line under the
  name is the project's own data, one bar; a project the shell does not list is all outline) over the real `ProjectTabs`
  (`ProjectLoadingTabs`: working links to Comments, Page checks and Settings, the project read from the address; the
  Install tab too, current, where the page being opened is that tab and the shell knows of no comment, and otherwise with
  the loaded layout, at the end of the row), then
  the loading state of the page being opened (`ProjectLoadingPage`: the comments in their region, the page checks, a
  settings section or onboarding's install step, `InstallLoading`). The project page renders its comments region (`CommentsSection`) outside its data boundary, so the
  region and its `#comments` anchor are there while the comments load. The skeleton takes the shape of what will show as far as the
  shell beside it knows (`useShellInfo`, the sidebar's open count; `useExpected` in `CommentsLoading`): on the Active tab a
  project with nothing open loads as the one box an empty list shows, at the comments' width when the shell has seen a
  thread of it and at the reading width, like "No comments yet", when it has not (the shell reads threads only when the
  projects are ordered by recent activity; in another order a project whose comments are all done loads as empty and
  then widens). Page checks, which the shell knows nothing about, remember in this browser whether the project had a
  checked page (`pageChecksSeen`): one that had none loads as its one box, without headings to take away again. `e2e/instant-nav.spec.ts` holds each tab switch in its loading state (`instant()`) and checks
  that the header and the project's name do not move when the page arrives (`pnpm test:instant`).
  An empty Active inbox and its loading outline share the same search row in List and Board.
  The empty List omits the zero-count status row, so restoring a legacy Board preference after
  the initial paint keeps the empty state in place (uier #524).
- **Sidebar project order.** `ProjectOrderMenu` has two labelled radio groups: Sort (Recent activity, Recently
  created, Name) and Group (None, Client once an active project has one, Status). Only Group → Status lists the done
  projects too, under Active and Done, and the header then reads "All projects" (`listsProject`).
  `lib/app/sidebarProjects.ts` gives every project its status, creation time, client and, only for Recent activity
  and only for the listed projects, its latest activity: `CommentsStore.latestActivity`, one `MAX(c.updatedAt)`
  aggregate per project with `canSeeComment`'s rule in the query (`commentVisibilityFilter`,
  `repo/visibilityFilter.ts`), else the project's creation. The other sorts read no activity; choosing a new order
  saves the cookie in a server action, whose render reads them. `lib/app/projectOrder.ts` (pure, shared by server
  render and browser) sorts with a fixed `en` collator and code-unit comparisons for ids and timestamps, so both
  agree, and groups by client (clients ordered like their projects, No client last) or by status (Active, then Done).
  A client group's heading shows its `ClientMark` with the client's logo, like the project header's Client line, the
  icon or letter only when it has none (`loadSidebarProjects` passes `logoUrl`; [uier #419](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fz9tjlbn647k1%2Fpage-checks&comment=comment_1kFMZGwfbw3G6rwJvziEa)).
  The choice is the HttpOnly `__Host-uier_project_order` cookie (`projectOrderCookie.ts`, `saveProjectOrderAction`):
  the sort, then `.client` or `.status` (`recent`, `alphabetical.client`, `created.status`). Values saved before
  Sort and Group (`recent`, `alphabetical`, `recent.client`, `alphabetical.client`) are the same strings and read
  back as the same choice; anything else is the default. The shell layout reads it, so the first render is already
  in order. The shell layout
  uses point reads or bounded aggregates when it renders: list them in
  [Cosmos query costs](../../../docs/cosmos-query-costs.md#shell-layout-sidebar-project-order).
- **Sidebar open counts (uier #463).** Each listed project has a quiet `SidebarMenuBadge` for unfinished,
  unarchived comments visible to the current member. Zero and unavailable counts render no badge; the link
  describes the count to screen readers. Counts refresh with the shell, in every sort/group, using
  partition-scoped `COUNT(1)` with at most four count queries in flight. Only authorized projects from
  `listVisibleProjects` reach this loader.
  When the comments page receives a newer full snapshot (uier #488), it also updates that project's
  open count and recent-activity position in the mounted sidebar and the shell's loading hints.
  The shell keeps these values across navigation within the same account and workspace and prefers
  a newer shell read over an older page snapshot.
- **Workspace name.** Settings → General keeps the submitted name read-only while
  saving. If the save fails, the field keeps the draft and points to the alert.
  **Try again** clears the previous message while the next request runs.
- **Workspace area** (`workspace/`): the workspace's name above `LinkTabs` (`workspace/(tabs)/layout.tsx`,
  `WorkspaceHeader`, `workspaceTabs`): Users, Teams, Clients, Usage, Activity and Settings for admins, Clients and Usage for everyone
  else and in the uier workspace ([Usage](usage.md)). `/app/workspace` opens the first tab. A team's and a person's own pages (`workspace/teams/[teamId]`,
  `workspace/users/[userId]`) are outside the `(tabs)` group, with their own header. The area's header reads
  nothing: `WorkspaceHeader` takes the name and the role from the shell (`useShellInfo`; `workspaceTabs` takes that
  role), so the layout has no boundary and the name and tabs are there at once and stay mounted, focus included,
  while a tab loads. `/app/workspace` shows that header, its first tab current, over the tab's loading state until
  it redirects. Each page's loading state is in its own shape (`workspace/WorkspaceLoading.tsx`,
  [loading states](../../../docs/design/loading-states/README.md)): Users keeps its line and Invite and outlines the
  people and the invitations under their headings; Teams' toolbar (`TeamsToolbar`: the actions, Active and Archived,
  the search) follows the address alone, so it is outside the list's boundary, and the body of Group existing people
  streams in a boundary of its own from the same read (`workspaceManagement`, React `cache()`); Clients keeps its
  line, and the place of Add client where the shell knows it will come; Usage lists the projects the shell already
  has by name, with bars for their meters; Activity's line is outside its boundary (`WorkspaceTabIntro`); Settings
  draws every section under its real title; a team and a person get an outline of their header and their sections
  by title. A control that needs the page's data (Team membership, the Users filters, Add client, Edit team) is not
  drawn while loading. The old addresses
  (`/app/users`, `/app/teams`, `/app/clients`, `/app/settings` and the team and person pages) redirect there
  (`next.config.ts`). Each page keeps its own authorization: Users, Teams, Activity and Settings are admin-only.
  Settings has General (the name), a [Workspace logo](project-settings.md#workspace-logo) and Email domains
  ([access and membership](access-and-membership.md#email-domains)).
  The uploaded logo replaces the 32 px uier icon in the current workspace's switcher, including the collapsed
  sidebar and mobile sheet. The uier icon shows while the image loads, on failure and without a logo, unless this
  browser has a copy of that version ([local shell cache](#local-shell-cache)).
  Activity renders access events as sentences (`teams/activityText.ts`, pure, with names from
  `teams/activityNames.ts`, which also looks up people who left, archived teams and who accepted an
  invitation); never show raw actions, ids or before/after JSON. Users shows its filters only past
  `FILTER_FROM` people and invitations, and only those that tell people apart. The invite dialog
  (`InviteForm`) must fit an 800 px tall screen: role cards side by side, long lists scroll in their box,
  and the relationship label is under More options. It starts with the project it was opened from, or
  the only project (not when opened from a team). It never offers the invitation link where email is
  sent: the link signs in as the invited address.

- `ProjectMark` (project cards, the sidebar, the project header, the breadcrumbs) shows the site's favicon, on a light tile
  in both themes, with the project's first letter until one loads or when the site has none. A favicon that is light ink
  on transparency (at least a tenth of it transparent and most of what shows lighter than 0.4 relative luminance) draws
  on a dark tile in both themes instead ([uier #496](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects&comment=comment_i9OZDPFdxK1fDXPIrczIe)):
  `src/lib/app/iconTile.ts` measures the same-origin image once per address when it loads, in the same render that shows
  it, and `imageCache` saves that tile with the copy (copies saved before are measured before they draw, until their daily refresh saves the tile), so the
  tile never changes after the icon shows. The tile is `data-tile="light|dark"`, and an SVG that follows the colour
  scheme draws its version for that tile. It takes the
  project's id and address and loads `/api/projects/<id>/icon?site=<address>` (`projectIconUrl`), so the
  browser never contacts the site and app pages need no `img-src https:`. The route answers members only,
  for one of the project's stored addresses. `src/lib/app/siteIcons.ts` finds the icon the way a browser tab
  does (uier #47: sites built with Next.js declare it at paths like `/icon?<hash>` or a hashed
  `/_next/static/…/favicon.svg`): the page's `<link rel="icon">` (SVG and larger sizes first, dark-theme
  ones last), then `apple-touch-icon`, then `/favicon.ico`, `/favicon.svg` and `/apple-touch-icon.png`.
  Requests reach public addresses only (`publicLookup` from `src/lib/mcp/publicNetwork.ts` on each
  connection, public IP literals only, no `localhost` or single-label names), on ports 80, 443 or the
  address's own, follow at most 5 redirects (each checked again), take 5 s each and 10 s in all, read at
  most 512 KiB of the page and 256 KiB of an icon, and accept an icon only when its bytes are an image
  (the declared type is ignored). Found icons stay in server memory for a day, a missing one for 30 minutes;
  the browser keeps the answers as long. Icons are served as sniffed with `Content-Disposition: attachment`
  and a sandboxing CSP that `proxy.ts` sets for the route in place of the page policy, so a site's SVG never
  runs as a uier.io page. Tests set `UIER_SITE_ICONS_TEST_UPSTREAM` (local runtime only) to send every icon
  request to `e2e/support/siteIconsStub.ts`; `e2e/site-icons.api.spec.ts` covers the resolver. The icon keeps
  2 px of padding inside the 16 px tile (larger tiles set their own with `[&>img]:p-*`), so icons drawn
  edge to edge stay clear of the border and the rounded corners. This browser keeps a copy of each icon, drawn until
  the image loads ([local shell cache](#local-shell-cache)). The image fills the tile inside its 1 px
  border, so the 16 px tile draws a favicon at 10 px. The sidebar's active projects use a 20 px tile with
  the same 2 px padding (uier #87: with 1 px the favicon filled the tile edge to edge), so the favicon shows
  at 14 px clear of the border, like the project header and the projects list; a negative margin keeps
  the tile in the menu button's 16 px icon slot, so project names line up with Projects and My work,
  expanded, collapsed to icons and in the mobile sheet.
- Project marks request a bounded `&size=<pixels>` variant and a 2× candidate via `srcset`. Oversized
  PNG, JPEG, GIF, WebP and AVIF sources are resized on demand to fit, retaining aspect ratio, and the
  result is kept with the fetched source in memory. SVG, ICO, BMP and raster sources the server
  cannot decode keep their original bytes. The URL without a size serves the original for full-size
  use. Each variant uses the same project membership and stored-address checks. Successful and
  missing responses are cached privately by URL and cookie. Access errors and invalid sizes use
  `private, no-store`.
- **Projects list** (`(shell)/projects/page.tsx`): project cards in as many 18rem columns as the page's width holds
  (up to three; the sidebar takes part of a window). A card is one header: the favicon, the name (a link over the whole
  card) and on its line two quiet icon buttons, Open review (`ReviewLinksMenu` with `compact`: a tooltip, named
  "Open review for <project>", a menu when the project has several addresses) and More actions for admins; under the
  name one meta line with the client, who can comment and, at the line's right end, the open count inside uier's own
  comment pin (`CommentCount`: the product pin, `<Pin number />` at 28px, ink with its white ring like on the page, its
  margin trimmed so the line keeps its height, named "11 open comments"; uier #167, [uier #424](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects&comment=comment_H123NTb75m07tg3DdnMo0),
  [uier #430](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects&comment=comment_hlQ1NkDuFLBMOxQWaV33H)), shown only while something is open (uier #169). No footer and no text button. The page renders both the active and the done list (and
  each one's empty state), and `ProjectStatusTabs` (`projects/ProjectStatusTabs.tsx`) shows the one `?status=`
  names. Active and Done are `LinkTabs` with `query`: a click writes the address with `setUrlSearchParams`
  (`push`), so the other list shows at once with no server request;
  Back, Forward and reload keep the tab, and opening a tab in a new window loads its href. Open counts come
  from `loadProjectUsage` for every listed project. `ClientFilter` sits at the right end of the tabs' row ([uier #423](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects&comment=comment_UgreCvXX844P085P2y67j)) and still navigates (server filter) and keeps
  the status from the current address. Its menu and trigger show each client's `ClientMark` beside the name; All
  clients and No client get an empty dashed tile of the same size so the names line up.
  While the lists load ([loading states](../../../docs/design/loading-states/README.md), 4; `ProjectsLoading`, the
  page's fallback) the page's own header is drawn for real: the title, Create project by the role the shell already
  read (`useShellInfo`; the link only opens the page, which authorizes for itself) under the loaded page's rule that an
  empty active list has its own, and `ProjectStatusTabs`, inert, with the address's tab current and the sidebar's
  projects by status as counts (no counts with a client filter in the address: only the page knows how many match).
  The client filter exists only when a project has a client: the shell knows whether one does (`useShellInfo`,
  `workspace.clients`), so its place is kept with an outline of its size then, and which clients it lists comes with
  the lists. Under the header, one card
  outline per project the status lists (up to nine, in the grid's columns), or the empty state's outline when it
  lists none. The header stays inside the page's data boundary, and the loaded page mounts its own: Create project,
  the tabs' counts and links and the filter all follow the lists that request reads.
- The project's Open review (in the top bar) is a menu with Review and Visit site for every address; the header does not
  repeat the addresses. On every tab the header is the panel's width less the gutters, like the comments' filters
  header, the list with its thread or the board's columns ([comments inbox](comments-inbox.md)), and the other tabs'
  pages take it too (uier #521). The install guide
  opens from the empty comments list and from Settings → Installation. It shows "Connected" with the latest
  comment's time once a comment came from one of the project's addresses, with the guide behind Show install
  guide. Its parts (`ScriptSnippet`, `PlatformSteps`, `InstallationCheck`) are exported for onboarding. The script
  is the only place the project code shows. Until `extensionDistribution()` says the extension is available, the
  browser extension tab is one line and the setup guide (`BrowserExtensionGuide`).
- **My work** (`/app/my-work`, `lib/app/myWork.ts`, the sidebar's first page, above Projects) lists what needs the signed-in
  member across the workspace's projects they can see: open threads assigned to them, open threads that mention them
  (`mentionsMe`), then other unread threads; each thread once, in the first group it belongs to. Each group uses a project list's order (`compareCommentOrder`:
  priority, then number, highest first; uier #292), newest first between projects' threads that tie. It
  reads the same authorized snapshot as each project's comments page (`loadProjectComments`), with each listed project's
  people to assign from the same member list, and stores nothing; a row opens its thread on its project's page (`?comment=`).
  Rows and board cards name their project with its icon before the name (`ProjectMark` from the project's first address,
  its initial until the icon loads or without one; `CommentRow`'s `projectUrl`, `BoardProject`'s `url`;
  [uier #339](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fmy-work&comment=comment_ywLI_trKSqzLKf8y0Zu8-)).
  List and Board in the header ([uier #294](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fmy-work&comment=comment_UFce1oOdSATj5MRS9lRNt); `MyWorkBoard.tsx`) show the same threads on the comments board instead
  ([comments inbox](comments-inbox.md)): one column per status, no Archive (My work leaves archived threads out), each column
  in its own sort (below; no project's saved sorts apply), and each card names its project. A card
  opens its thread in the board's sheet with its project's people, and a move (drag, or Move) is saved in the thread's own
  project with its own permissions (`allowedStatuses` reads each thread's, `useStatusChanger` takes each thread's project).
  A thread changed on the board (moved, read in the sheet, archived) that stops needing you stays there with those changes
  until My work is loaded again, so a card dropped on Done stays put and the open thread stays open; a deleted one goes
  (`removed` in `CommentUpdates`). That holds for the last thread too: the page always renders `MyWorkViews`, which shows
  the empty state itself, with no search, Filter or List/Board while it shows (`data-my-work-empty`). The choice works like a project's (`?view=`, list too, G then I or B) but is remembered
  on its own (`commentsView.ts`, scope `my-work`): choosing Board for a project's triage leaves My work's grouped lists alone,
  and the other way round. On the board the page header and the filters take the columns' width (`--board-width`, `data-header-wide`);
  a project's board does not (uier #363: full width from the left).
  The title is the page's shell (`MyWorkHeader`, outside the data boundary): one mounted heading, there before the
  threads ([loading states](../../../docs/design/loading-states/README.md), 5). Search, Filter and List/Board exist only
  when something needs the person, so the loading state (`MyWorkLoading`) does not draw them: it keeps their row free and
  outlines one list (its heading's line and rows like the comments list's, `RowSkeleton`), or, when the address or the
  remembered choice says Board, the board's columns under `data-header-wide="board"`, so the title is already where the
  board puts it. Nothing needing the person replaces all of it with the empty state.
- **My work's search, filters and sorts** ([uier #341](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fmy-work&comment=comment_CiCbLz-eGLRCCw2eBhTDk), `MyWorkViews` in `MyWorkBoard.tsx`):
  under the page header, in the lists and on the board, the comments' own filter row (`CommentFilters`): search (`/` goes there),
  Filter and List/Board. Filter has a Project filter first (`projects`/`project`: the projects with a thread here, by name, each
  with its icon; `?project=`, "Project: Shop" in the filters in effect), then Priority, People and Only unread as in a project.
  It has no Environment and page filter (each project has its own environments and paths), no status tabs (the groups are
  mostly open threads) and no count line. Everything filters what is loaded at once and stays in the address (`?q=`,
  `?priority=`, `?people=`, `?unread=`, `?project=`), using a project's matching (`applyFilters` in `ProjectComments.tsx`).
  A list with nothing matching is left out; nothing matching anywhere shows "Nothing here" with Clear filters. On the board that message replaces only
  the columns: the board stays mounted (columns hidden), so a thread archived from the last card keeps its sheet and Restore. Each list's
  heading (`MyWorkGroups` in `MyWorkList.tsx`) and each board column's ends with its sort (`BoardSortMenu`, a list offering an
  active column's choices: Priority, the default, Newest first, Oldest first, Recently updated; Done adds Recently
  completed). The sorts are this person's, remembered in this browser (`myWorkSorts.ts`, `uier:my-work-sorts`, only choices
  other than the defaults), not saved on any project.
  `e2e/my-work.spec.ts` covers it.

### Idle comments refreshes

The project page and `GET /api/projects/<id>/comments/revision` share
`lib/app/appCommentsSnapshot.ts`. The page sends the opaque revision of its actual authorized
snapshot to `RealtimeComments`. Ready/foreground and the 60-second connected or 30-second fallback
safety checks read that revision first. An unchanged snapshot leaves the shell alone; a real
`comments.changed` notification still refreshes immediately. The completed paged data response, rather than the
revision response, supplies the next baseline, so a write between the check and render is included.

The check retains current session, workspace membership, project/team access, environment and
admin-only author-filter authorization. Its keyed revision covers only the rendered comments,
read cursors, follows, names/avatars, AI title settings/results, agent lease expiry, assignee options,
board policy and the current project's navigation fields. The route is `private, no-store`, varies
by Cookie and rejects cross-site browser requests. The live project-members load is shared only
within that snapshot request; there is no positive authorization cache between requests.

Other projects' names, client grouping and activity still come from their shell or page reads. The five-minute
safety check now refreshes only project comment data and metadata (uier #410), keeping the mounted
shell intact during background loads. `realtime.spec.ts` checks the cadence, read/render races and
late hidden-tab responses; `app-comments-snapshot.api.spec.ts` checks revision privacy, read-state,
current policy/names and lease expiry.


A synthetic in-memory service profile on 9 November 2026 counted store calls through the actual
context, project, comments, member, sidebar and header loaders, with 100 threads per project.
The render branch modeled React's request-scoped cache; the revision branch had no render cache.
With one active project, Name order used 19 calls per full render versus 16 per revision check;
Recent activity used 20 versus 16. With ten active projects, Name remained 19 versus 16 and
Recent activity used 29 versus 16. Each branch loaded the project member list once and made two
team/access queries (the shared snapshot plus the integration-link service's independent check).
These are service-operation counts from equivalent fixtures, not measured Cosmos RU, network
latency, or production savings. The browser regression independently verifies that four unchanged
minute checks make no shell RSC request; the fifth minute sends one paged data request.

### Client navigation continuity

Account sections, sidebar projects, project settings, workspace tabs and breadcrumbs use Next.js
links. The Open review menu's Review setup item does too. Query-only tabs intentionally disable
prefetch because their content is already rendered; this does not force a document navigation.
Workspace selection/creation and other server-action redirects stay within the App Router.
`e2e/app-navigation.spec.ts` checks a window marker, the original toolbar host and the original
pill across these routes and Back/Forward, including Review setup.

Full navigation remains intentional for OAuth provider connect/link routes (HTTP handlers mint
state and redirect to the provider), coding-tool return URLs, review links (single-use codes and a
new tab on the reviewed site), external sites and downloads. Sign-out keeps its session-ending
server action and redirect. Crossing between marketing and `/app` keeps the document-policy
boundary: CSP and COOP belong to a document and must change together.

### Local shell cache

The shell keeps a copy of what its sidebar shows in this browser's IndexedDB (`uier-app`,
`src/lib/app/browserCache.ts`), so opening the app and switching accounts or workspaces draw the workspace, its
projects and the account at once instead of after the server's reads. The server's render then replaces the copy and
saves the new version, so a copy is never more than one load behind.

- **What is kept.** `AppSidebar` saves its props and the projects it lists per account and workspace (`shellCache.ts`,
  `shell:<user>:<workspace>`, `CachedSidebar`): the switcher's workspaces (names, logo URLs, roles, which one is the
  person's own), the projects with their client, first address and open count (newer counts the comments publish
  included), the order, the signed-in accounts, and the person's name, email and avatar URL. The cached shell passes
  its projects to `AppSidebar` in place of `useSidebarProjects`. Also the language's catalog (`catalog:<language>`, once per document) and `shell-current`, the
  copy the next load draws. Project favicons and workspace logos are kept as blobs by URL (`imageCache.ts`,
  `image:<url>`): their responses are private and vary by Cookie, so the new cookie of every switch misses the HTTP
  cache. No comments, page data or credentials. A save is skipped when nothing changed.
- **Loads.** `CachedShell` sits beside the shell layout's Suspense boundary, not in its fallback: a streamed fallback is
  never hydrated, so nothing in it could read the database. Once hydrated it reads `shell-current` and, while the live
  shell has not arrived, draws the copy with the real `AppSidebar`, `AppBreadcrumbs` and the frame's top bar and title
  outline, inert and `aria-hidden` like `ShellFrame` (whose status stays). `global.css` hides the frame while the copy
  draws and hides the copy as soon as `[data-app-shell]` (the live `SidebarProvider`) is in the document; a
  `MutationObserver` then unmounts it, so the two are never in the document together for long. Without its language's
  catalog the copy is not drawn, rather than speaking English first. Its words come from `CachedAppI18nProvider`,
  which leaves the document's language and `[data-app-language]` to the live app.
- **Switches.** Choosing a workspace (`WorkspaceSwitcher`) or an account (`changeAccount`) draws the destination's copy
  over the live shell (`data-switching` hides the live one, which stays mounted) when this browser has one, while the
  server opens it. A workspace switch ends when the live shell renders another workspace, or when its transition ends
  without one (it failed). An account switch predicts the workspace the way `getAppContext` picks it (the selected one
  when the account is in it, else its own, from the account's last copy) and points the next document's
  `shell-current` at it; a failed switch points it back. A 20-second guard ends any switch that neither renders nor fails.
- **Images.** A mark keeps one `<img>` with its usual `src` and `srcset`; until that image loads, the copy draws as a
  background in the letter's place (`ProjectMark`) or the uier icon's (`WorkspaceMark`), and stays there offline. Larger
  tiles pad both layers with `[&>[data-mark-icon]]:p-*`. A copy older than a day is refetched in the background; marks
  inside the cached shell (`CachedShellContext`) draw their copy and request nothing. Each copy keeps the tile its
  image measured (`tile`, `iconTile.ts`), so a project's copy draws on the same light or dark tile; a refetch measures again.
- **Privacy.** Signing out removes the account's copies, and so does deleting the account; signing out of the last or
  of every account removes every copy and image. The sign-in page forgets `shell-current` (and every copy when no account is left), so someone signing
  in never sees another account's copy. The first save in each document removes the copies of accounts no longer signed
  in to this browser, and copies older than 30 days are never drawn. The cookie policy lists the database.
- **Never a source of truth.** The copy is inert; pages and actions read and authorize for themselves.

`e2e/shell-cache.spec.ts` covers both switches with the server held, a load into the shell with the server's render
held (in Croatian, favicon included) and the removal on sign-out.

### Account selection

The sidebar footer's account menu lists this browser's live signed-in accounts (avatar, name and
email) and marks the active one with a check; there is no separate header for the active person
(uier #248). It shows at most three accounts, the active one always among them; with more, a
fourth row (N more accounts) is a submenu with the rest and Add account (uier #249). Below are
Sign out and, with several accounts, Sign out of all accounts (a power icon, not Sign out's
log-out icon; uier #250). The cap is five; at the cap Add account explains that one must be signed out first.
Switching opens a fresh app document on the selected account's own workspace. Sign out opens the
next live account, or sign-in when none remains. The shell sends only menu fields to the client,
never session credentials. `AccountSessionBoundary` reconciles other tabs on focus/visibility,
reconnect, pageshow and account-change events. See [sign-in](sign-in.md#several-accounts-in-one-browser)
for credential isolation and [account switching coverage](../e2e/account-switching.spec.ts).

Project/workspace tabs, project lists and My work use the app language. Titles made from a project, client, workspace or person’s saved name remain unchanged. Request-specific translations run inside the Cache Components content boundary; the static loading shell can start in English before the app provider is available.

Project links opened under the wrong account/workspace resolve through `/app/switch-project-account`.
A single authorized account/workspace opens automatically, with only the shared loading state;
several eligible accounts show the existing picker outside the sidebar shell. Document preflight
and RSC page reads share destination checks, including private comments and admin-only settings;
Proxy overwrites the internal original-link header to preserve the path and query. Only a mounted
navigation submits the same-origin switch POST, which rechecks access and opens a fresh document.
Workspace and account routes without a resource identifier retain the current selection.
