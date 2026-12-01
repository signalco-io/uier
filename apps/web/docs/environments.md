# Environments

- **Environments** is one table, `ProjectSitesForm`: each address with its label and the addresses it shares feedback
  with (a group of origins, stored as the environment's `group`; the UI never names groups). `siteRows.ts` holds the pure
  rules (`e2e/site-rows.api.spec.ts`): addresses show without their default scheme (`typedAddress`), addresses on one
  origin follow the first one's label and sharing, sharing goes both ways, groups of one site are dropped, and a group
  keeps the name it was saved with (environment filters link to it) or is named after its first row's label or host.
  The table is a card per address below the `@xl` container width. A file-only project starts with
  a blank first row. Saving it enables website review on the normalized address. The main site stays required once added.

- `src/lib/app/environments.ts` owns origin labels, explicit shared groups (Settings → Environments, "Shares feedback with") and historical-source
  fallback. Apply `environmentFilter` before storage limits and before activity/unread selection;
  Cosmos and memory stores share `repo/originFilter.ts`. Do not infer missing origins or retarget
  removed sources. App direct-comment redirects load the authorized stored thread and retain its
  permitted original source plus canonical saved page state. Environment filters never grant access.

- **Base paths** ([uier #516](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2Fapp%2Fprojects%2Fz9tjlbn647k1&comment=comment_Ggva3iOBojx_byJhSHjGX)): an address with a path (`https://example.com/cms`) is the project's root there, so the app
  shows page paths relative to it: `/cms/articles` reads `/articles`, `/cms` itself `/`, and `/cmsx` stays (segment
  boundaries only, `relativePagePath` in `components/app/comments/pageFilter.ts`). An origin has a base only when every
  address on it has the same path (`originPageBase`; `/` and `/cms`, or `/cms` and `/admin`, give none), and only a
  configured source does (`source.base` from `projectCommentRouting`; removed and unrecorded sources keep their full
  path). Rows and cards, the thread's Page detail and the page filter use it; stored paths, links, page filters and URL
  parameters keep the full path. `e2e/environments.api.spec.ts` and `e2e/environments.spec.ts` cover it.

- **Switching environments in the toolbar** (Options → Environment, `ToolbarOptions.tsx`): with more than one http(s)
  address in `GET /api/review/<code>`'s `environments` (sent only to those who can comment), Options names the one being
  reviewed and lists them all, the current one checked (`aria-current`). Each other one is a link to this page there
  (`environmentLink` in `packages/toolbar/src/review.ts`): only the origin changes; the path, query and hash are copied as
  they are (the path set on its own, so `//host` can't lead away), and a review appends its review link (`toolbar-code` or
  `review=true`, as a comment link does) so the toolbar opens there too. It opens in the same tab: the UI kit's links open
  another origin in a new one unless given `target="_self"`. The packaged extension ends its activation on a cross-origin
  navigation, so there the reviewer starts the review again. `e2e/environments.spec.ts` covers it.
