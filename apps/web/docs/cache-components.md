# Cache Components

`next.config.ts` enables Cache Components and Partial Prefetching on Next.js 16.5.
See [Partial Prefetching](partial-prefetching.md) for the link audit and navigation contracts.
There are no `instant = false` exceptions.
The version-matched migration and API docs ship in `node_modules/next/dist/docs/`.

## Rendering and data

Public content, navigation, footer and social cards prerender. `/status` keeps its header,
explanation and service rows (each "Checking…") static and streams the live summary and each
row's result. Both readers wait for a request
before using the existing 30-second status snapshot. `/api/status` does the same and retains its
200/503 contract and `no-store`. `/notifications` streams token inspection and its form beneath a
static header; neither tokens nor preferences enter a shared cache.

App layouts and pages put their request reads beneath explicit Suspense boundaries. No private names,
permissions, comments or form values are prerendered.

On `/app/projects`, the reusable frame ends before the workspace lookup. The project list,
client names and open counts depend on membership and visibility. Keep those reads request-scoped.
`e2e/instant-nav.spec.ts` opens the same URL for the owner, a separate account and the owner again,
without IndexedDB. It inspects the shared HTML while the server is paused, then reloads the same
address after release to check the authorized list. The app CSP blocks Next's test-only inline
bootstrap. The client navigation from My work is covered separately in
`e2e/partial-prefetching.spec.ts`.

The root layout preloads Geist Sans for visible text. Geist Mono uses the same bundled font and
loads on first use, so a page such as an empty Comments tab has no Mono transfer competing with
its render-blocking CSS (uier #523).

**The frame first** ([loading states](../../../docs/design/loading-states/README.md)). Nothing above a group's
layout waits for the request (`(app)/layout.tsx` only mounts providers), so each group's own frame is the static
shell of its pages and the first bytes of a full load draw it. `AppBoundary` (`src/components/app/AppBoundary.tsx`)
is the group's Suspense boundary with the app's language, tooltips and toaster under it; its fallback is the frame:

- `ShellFrame` for the sidebar layout: the real sidebar components at their sizes, with what is the same for
  everyone and in every language drawn for real (the app icon, the icons of Projects, My work and Give feedback,
  the sidebar toggle). Labels are bars because text needs the language; the workspace, the projects, the account,
  the breadcrumbs and the page are data. Workspace is not drawn: only some roles have it. The sidebar's bars use
  `bg-sidebar-accent` (the default skeleton is the sidebar's own grey).
- Beside the sidebar layout's boundary, `CachedShell` draws this browser's copy of the shell in `ShellFrame`'s place
  when it has one: the workspace, its projects and the account as the last load showed them, in the app's language
  ([local shell cache](app-shell.md#local-shell-cache)). It is beside the boundary because a streamed fallback is never
  hydrated; the live shell replaces it like the frame.
- `AuthFrame` with `loading` for the sign-in card's pages and a coding tool's consent: the logo and the card with an
  outline of its content (`AuthCardOutline`, inside the card's padding). Each page's own fallback is the same
  outline with that page's number of lines and controls (`AuthCardLoading`), so the card keeps its size as the form
  arrives. The frame's own outline is the sign-in card's (`signInOutline.ts`: two lines and four controls, the form
  with every sign-in option; a deployment with fewer gives a control back). The logo sits in a box like the home
  link's, so it does not move when the link replaces it.
- `StatusPageOutline` for review links and the internal error entries: the logo and the browser-frame picture, bars
  for the text.

The language and the workspace then arrive together and replace the frame in place: one step from the first bytes
to the app, and nothing moves. The app's error page (`app/error.tsx`) replaces a whole group, so it sits above the
group's language boundary and speaks the language the document last rendered (`LastAppLanguage`).

Nested project, workspace and account segments have their own boundaries, so an existing layout can remain visible
while the destination loads. Inside the shell a loading page may show at once what the sidebar beside it already
shows (`useShellInfo`: the workspace's name and the person's role in it, each project's name, favicon and open
count), for loading states and navigation only: pages and actions still read and authorize for themselves. Where
data goes, a page draws an outline in the shape of what replaces it (`src/components/app/loading/outlines.tsx`:
section cards with their real titles, list rows, tables, card grids), still for a shell a navigation shows at once
and pulsing only inside a loaded page; a project's layout, Comments and Page checks have their own
([app shell](app-shell.md), `ProjectLoading`, `CommentsLoading`, `PageChecksLoading`).

**Static shell first, skeletons for data** ([uier #439](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fz9tjlbn647k1&comment=comment_K_yAq5Ee4WzEjnCBNx_2z)). This is the direction for every app page:
what a page shows without its data (its frame, tabs, toolbars, view controls and the containers that always exist) renders
as real UI in the static shell, and skeletons, rich ones included, fill only the places data goes. A control or
container that depends on the data or on the person's permissions is never drawn while loading, so nothing appears
and then goes away. Prefer moving such UI out of the data boundary over drawing it in a fallback; where it stays in a
fallback, reuse the loaded page's component (`ProjectLoadingTabs` renders `ProjectTabs`, `PageChecksLoading` the Page checks headings) or its shared class names
(`CommentsLoading`'s search row), never a skeleton of it. The project comments follow it: the comments region is
outside the page's data boundary, the project's tabs every project has are real links while its layout loads, and
the comments' loading state draws only the controls and board columns every project has. The workspace area follows
it too ([app shell](app-shell.md)): its name and tabs come from `useShellInfo` in a layout with no boundary of its
own (`WorkspaceHeader`), Teams' toolbar and Activity's line sit outside their lists' boundaries because they follow
the address or nothing at all, and the other tabs' fallbacks reuse `WorkspaceTabHeader` with the controls that need
no data. A part that streams apart from its page shares the page's read through React `cache()` (Teams'
`workspaceManagement`), never a second read or a promise started in the shell. The project header and its
page still reveal together: the header's height follows the project's name, so revealing it on its own could move the
content under it ([CLS](project-comments-cls.md)). The next steps are the comments' search row and the project's tabs
outside their data boundaries, keeping one mounted instance across the reveal (focus included), which needs the
inbox's URL state and the Install tab's flag to reach them without remounting.

Two client-navigation shells reuse the already-resolved app language instead of waiting for another
server language read. Projects → Create project shows the heading, instructions, onboarding
progress and the form itself (`NewProjectForm`, whose addresses and name need no data); the client field's control
and the enabled Create project button stream into it once the page has authorized the person and read the client
suggestions ([onboarding](onboarding.md)). Projects → Account shows the
Account heading and all five section links before its email and section forms stream independently.
`NewProjectHeader` and `AccountFrame` use the existing language provider; they import no catalogs or
account services. `OnboardingSteps` uses that same provider on creation and installation pages.
The completed markup, responsive containers and data sources stay the same. Account navigation and
focus survive the email/form reveal. Neither the account's layout nor a project's settings layout has a boundary
of its own: `AccountFrame` and `ProjectSettingsNav` read only what the shell resolved and the address, so the
section links are mounted once and each section loads under them in its own shape
([account](account.md), [project settings](project-settings.md)). These show on client navigations; an initial signed-in document
starts from the sidebar frame (`ShellFrame`) and shows them once the language and the workspace are read.

Projects, My work and onboarding's install steps follow the same rule ([app shell](app-shell.md), [onboarding](onboarding.md)).
My work's title (`MyWorkHeader`) and onboarding's step list (`InstallFrame`, from `useParams` and `useSearchParams`) are
outside their pages' data boundaries: one mounted instance, there at once. The projects list's header stays inside its
boundary, because Create project, the tabs' counts and links and the client filter all follow the lists that request
reads; its fallback (`ProjectsLoading`) draws the page's own `PageHeader`, `CreateProjectLink` and `ProjectStatusTabs`
(inert) from what the shell already read (`useShellInfo`: the role, the projects by status) and outlines only the cards.
`/app` itself only redirects and keeps the frame's title outline meanwhile.

`pageAccess.ts`, called by Proxy for document requests, completes session, project, author-filter,
team/person and settings access decisions before streaming. Redirect-only entries, including workspace,
onboarding, legacy install and client links, keep HTTP redirects. Repeated query keys retain the pages'
array semantics. This preserves document redirects and 404s. Denied pages rewrite
to internal `/app/unavailable` or `/app/review-unavailable` error shells. Their synchronous
`notFound()` decisions persist HTTP 404 in the prerender metadata before anything streams.
The review-specific shell retains the account hint and original-address account-switch link. The
generic error shell uses a request marker to give resume scripts the request nonce without making
the public 404 or marketing pages dynamic. RSC redirects and Server Actions stay under Next's
protocol and their own checks, rather than being intercepted by document preflight. Pages, metadata, APIs and
server actions still perform their own authorization; the preflight never grants data access.
`requestContext.ts` shares workspace-selection rules without depending on Next's render context.

The two internal error entries live in `(rest)/(app-errors)`, whose layout has no request reads.
Their synchronous `notFound()` decisions must run before the language boundary can stream; placing
them beneath `(app)/layout` would otherwise turn denied documents into HTTP 200 loading shells.
Their not-found content resolves `AppLanguage` inside its own Suspense boundary, retaining localized
copy, noindex, providers, the review account hint/return address, and the generic nonce marker.
This repairs a pre-existing 200 response reproduced with both route optimizations reverted.

API handlers retain their request reads and response cache policies. `appBaseUrl()` reads request
headers before resolving its unconfigured-runtime error, so builds stop at that request boundary.
OAuth metadata explicitly reads the request before consulting runtime configuration. Legacy
`dynamic`, `dynamicParams` and `runtime` exports are removed; Node.js is the default. Unknown social
card ids still return 404 through the existing explicit allowlist.

## Cache boundaries and writes

Only two new shared caches exist:

- `SiteFooter`: `cacheLife('hours')`, including its copyright year.
- `socialCardFonts`: `cacheLife('max')`, immutable font files from the pinned Geist dependency.
  Fonts cross the cache boundary as ArrayBuffers so the image renderer receives the same bytes.

Neither contains mutable application data or needs mutation invalidation. Account, workspace,
project, permission, comment, notification and usage data remain request-scoped. Existing React
`cache()` calls deduplicate only a render. Existing actions keep their `revalidatePath` calls and
return fresh RSC data; do not add a second browser refresh after them. A future mutable shared cache
must have scoped keys/tags and a verified write-then-read invalidation path before it is introduced.

## Security and verification

See [page security](page-security.md) for the static-shell CSP and the verification
bridges and their BotID instrumentation. The app keeps `no-store`; only public content and immutable assets are shared.

Run `pnpm typecheck`, `pnpm build` and the short `pnpm test` suite. Focused coverage includes
`landing.spec.ts` (CSP, inline injection, document-policy navigation), `app.spec.ts`,
`app-navigation.spec.ts`, `app-performance.spec.ts`, `account-sessions.api.spec.ts`,
`status.spec.ts`, `social-cards.api.spec.ts`, `review-sso.api.spec.ts` and `extension.api.spec.ts`.
Check desktop, mobile and tablet layouts when changing shell geometry. Runtime verification uses
Next.js MCP plus an isolated browser session, including authenticated navigation and mutations.
Keep the dev and production-test servers on separate ports.

### Meaningful instant UI regression tests

[`../instant-nav.rig.md`](../instant-nav.rig.md) records the production-build rig and the exact
navigation, authentication and data contracts. `PORT=4314 pnpm test:instant` builds a disposable
artifact with the opt-in testing API and runs all 15 `@next/playwright` assertions across desktop,
mobile and tablet. Empty and populated workspaces use the real local sign-in and project actions.
The tests require headings/navigation plus their existing loading states, with private content absent
under the lock and present after release. Account links retain keyboard focus through the stream.
The `/status` hard-load contract checks both independently suspended live regions and the service
rows its shell draws ([status page](status-page.md#loading)); it needed no optimization.

`playwright.instant.config.ts` rejects an artifact without the testing API and opts in the test server
as well as the build. Ordinary builds exclude the API; VERCEL, VERCEL_ENV or UIER_DEPLOYMENT_ENV also
force it off even if UIER_INSTANT_TEST is set. Turbo hashes those inputs. CI's browser job first builds
an ordinary artifact for browser/security essentials, then builds a separate disposable artifact with
the flag immediately before this dedicated suite. Next's test-only inline bootstrap must not affect
ordinary CSP verification; the production policy and security assertions remain unchanged.
Regular `pnpm test`/`test:full` exclude the dedicated-build specs.

The optimizer differential changes only the two route entry files: moving their stable UI back behind
the original server awaits makes all 12 optimized navigation/variant/viewport cases fail at the
heading assertion, while the three status controls pass. Restoring the focused boundaries makes all
15 pass. Unlocked baselines established each real destination and data variant before that comparison;
the baseline scaffold is not shipped. Test runs attach locked and completed PNGs for visual review.
This is a content-readiness guarantee, not a measured latency claim.

Other reviewed candidates stay request-scoped: project/workspace headings and tabs depend on private
names or permissions (the project tabs every project has show while the project loads, the Install tab with it unless the page being opened is that tab; the
workspace's name and tabs are never prerendered either, they come from the shell that already read them); My work reads fresh assignments under its fixed title; auth pages
already expose their card and legal shell. No new shared cache was introduced. Partial Prefetching
is now enabled; [its navigation inventory](partial-prefetching.md) records the separate adoption
and URL-specific prefetch decisions.

The internal error entries deliberately throw `notFound()` before rendering. Next's dev-only
instant validator reports that it cannot validate those entries when a denied request reaches them.
This is an error-route diagnostic, not a deferred product route; their production prerender metadata
and HTTP responses retain 404. No validation is disabled for the app.

## Hidden routes (Activity)

Cache Components keeps up to three visited routes in the document under a hidden `<Activity>`
(`display: none`) instead of unmounting them (`01-app/02-guides/preserving-ui-state.md` in Next's bundled docs).
Their DOM stays queryable, so a kept project page used to add a second h1 and repeat `comments-title`
for page checks ([uier #324](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fuier00000002&comment=comment_RLnLWusRvffjIsAuALPVX),
[uier #328](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fuier00000002&comment=comment_yoSU6NY4KIOUigdkq7kca)).

- An id that ARIA or a label refers to comes from `useId` (client components), never a fixed string:
  `CommentsSection`'s heading, the board's `DndContext`.
- `useViewVisible` (`src/hooks/use-view-visible.ts`) is false while the view is hidden: Activity runs
  layout effect cleanups when it hides one. `PageTitle` (`PageHeader`'s h1) passes `untilShown`, so a view
  mounted while hidden (Next refreshing a kept route) renders its title as a plain block too; the server
  and hydration still render the h1. Fixed anchor and focus ids (`#comments`, `#feedback-search`) are
  dropped while hidden, so links, scrolling and `getElementById` reach the visible page.
- A page left before it finished loading mounts the rest of its tree while hidden, where no layout effect runs.
  `CommentsSection` sets `#comments` in a layout effect (the server and hydration render it): present in the commit
  that mounts a visible region, before Next's hash scroll, and never on one mounted hidden. The search's
  `#feedback-search` uses `untilShown`. Since the comments region is in the page's static shell
  ([uier #439](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fz9tjlbn647k1&comment=comment_K_yAq5Ee4WzEjnCBNx_2z))
  it mounts with the project layout, so that window grew.
- `app-navigation.spec.ts` keeps one project page hidden behind another and checks one h1 and no repeated
  id, then goes back.

## Client bundle boundaries

Keep client entry-point splits inside the existing server Suspense boundaries. Pages still resolve
their request data inside their `PageContent` component; a narrower form import must not move those
reads into the prerendered shell. `ClientProvider` keeps next-themes' inline initializer inert and
wraps the development toolbar in Suspense while public notifications have their own entry point.
The Board retains its synchronous client entry and server rendering inside the project page's
request boundary. Its sort schema stays separate from browser choices and validates every board
column, including Archive.

Project comments read the browser's saved List/Board cookie inside `ProjectPageContent`'s request
boundary. Explicit URL views still win. With no valid cookie the server renders the list, so most
visitors never wait for a loading state; only a browser with the older localStorage-only Board choice
switches once after hydration and then moves it into the cookie. This avoids the
server-list-to-client-board replacement without putting preferences or authorized comments into a shared cache. Populated inboxes retain their width container and unread-row space
through empty filters and live updates ([CLS investigation](project-comments-cls.md)).


Project Board/List page selection stays inside `ProjectPageContent`'s authorized request boundary.
The validated view cookie is resolved before selecting first pages. Summary cursors, exact counts,
metadata revisions and canonical thread details remain private/no-store; no mutable shared cache
was introduced. Client filter/page POSTs independently check the current session, workspace,
project and visibility. The initial request catches a query-budget error as an explicit narrowing
state with scope filters; other failures still propagate, and page POSTs still return 422 for the
budget. Refresh depths share one authorized scan and reuse its read state.
See [paged project comments](comments-inbox.md#paged-project-comments).
