# Landing page

Copy and structure follow `BRAND.md`, "Marketing and metadata": the tagline is the `h1`, the
review layer is shown with persisted starter threads (the toolbar renders their pins and highlights), one solid
"Get started" and one outlined secondary action ("See features", to `#features`), no badges above the headline.
The secondary action and the header's links go to sections lower on the page: a link to `#how-it-works` from
the top of the page moves nothing on wide screens, where the scene is already in view, and reads as a bug. The cover beside the
headline is the how-it-works scene (`HowItWorks`), and the description stays a direct child of the
hero's first column (tests select it as `main>section>div>p`). "Try it on this page" points visitors
to the real toolbar; it does not embed a thread.

Sections, in order, each with an `h2` whose id has a `KnownPages` route:
how it works (`#how-it-works`, the small heading over the cover scene), features (`#features`), get
started (`#get-started`), pricing (`#pricing`, `LandingPricing`) and questions (`#faq`,
`LandingFaq`, native `<details>`). The header navigation links features, compare and FAQ, not
how it works or pricing; the footer links both. The site header is fixed and 64px tall: the marketing layout sets
`scroll-padding-top` on the document (80px), so every in-page link on the marketing pages, followed from
the header or footer, or opened directly (`/#pricing`), lands with its heading below the header. Don't add
`scroll-margin-top` to anchored sections or headings; it adds to the padding. Next.js scrolls to the hash
itself, so the global `:target` margin does not apply there and the layout turns it off.

- **Only what uier does today.** Every step, feature and answer describes behaviour that ships: in
  the toolbar (check `packages/toolbar`) or in the app's projects (check `src/lib`) before adding
  one. Say which parts can be tried on the page itself: the showcase is a guest, so pins, threads,
  the inbox and the Accessibility and SEO panels work here, while mentions, assignment, the board,
  environments, integrations and the MCP connector only work in a project. Each feature tile is one link to
  its page ([feature pages](feature-pages.md)): the "More on ..." line under its text, stretched over the whole tile
  (its focus ring is the tile's edge), with an arrow; a link inside the text (Fix verification) stays above it. While
  hovered the tile rises from resting to floating (BRAND.md, "Borders and elevation"). Keep the link names, the tests
  find the tiles by them. The showcase runs on
  every public marketing page and its inbox includes other public pages. Project embeds work on
  their configured addresses, with headers for identity and BotID proofs for writes.
- **Pictures are specimens.** The cover scene and the feature tiles are built from the tokens and
  `<Pin />` (`HowItWorks`, `LandingSpecimens`), hidden from assistive technologies, never
  screenshots (the tiles play, see "The tiles play" below); keep their text out of the strings the e2e tests look up on the page (the FAQ's
  "add one script tag to your site", the description). The starter thread "Try it here" is pinned
  to the "Try it on this page" box by `id="first-step-comment-anchor"`; the id is stored in
  production, so keep it.
- **Pictures copy the shipped controls.** Each specimen draws the control it shows as it ships: the toolbar pill
  (`ToolbarIllustration`, in `CommentToolbar`'s order), the thread header with its status menu and each status's
  colour (`CommentThreadHeader`), the inbox's search, page picker, filters and Active/Done/All tabs (`sidebar/`),
  the checks panels (`components/checks/`), and the app's board, rows and filter bar (`CommentBoard`, `CommentRow`,
  `CommentFilters`). Recheck the pictures when one of those changes; the component comments name what each copies.
- **Feature tiles alternate wide and narrow** (wide, narrow, narrow, wide, ...): at `lg` each row is one wide and
  one narrow tile, at `md` the narrow ones pair up and the wide ones take a row, so neither width leaves a gap.
  Add or remove tiles in pairs that keep the pattern.
- **"And the details"** follows the tiles: an `h3` over a `Panel` of six cells (icon, title, one sentence), three
  columns at `lg` and two at `md`. Keep it to six, the strongest things the tiles do not show; swap one out
  rather than add a seventh.
- **Compare workflows** links from below the feature panel to `/compare`. Keep it a contextual
  link for people choosing a tool; the comparison hub carries the feature matrices and tradeoffs.
- **One section moves.** The how-it-works scene is a timeline of phases (`phases` in
  `HowItWorks.tsx`); everything in it is always rendered and shown or hidden with the brand's fade,
  and the pointer's targets are measured from the scene, so it follows any width. It plays only
  while in view, Pause stops it, and with reduced motion it shows one still frame. Its canvas is
  `data-uier-decorative` with a `min-height`: the toolbar's screenshots keep its box but not its
  content (copying it made every capture on the landing page much slower). The e2e axe scan skips
  the scene (`data-landing-scene`): it is a picture, and a frame caught mid-fade has low contrast. Besides it only the feature tiles move (next); keep the other sections still, and keep each section's layout
  different from its neighbours.
- **The tiles play** ([uier #475](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2F&comment=comment_a7NAZVJwcc6NBwaQi4sP4)).
  On the landing each tile's picture is a slow loop of its feature (`animated` on the specimen): a click, a drag and
  a selection each pin a comment; the screenshot attempt and the device details come in; the assignee, a reply and
  its image arrive; a new thread lands unread at the top of the inbox; a card is dragged to In progress; Check again
  checks the page; a shared thread goes to GitHub and is an open issue there; the agent's steps run and show on the
  thread. The integrations loop sends to GitHub only, the others dimmed: issue creation is what GitHub's recorded
  checks cover (`src/lib/integrations/publication.ts`); change the service only with that record. Rules:
  - The still picture is the loop's first and last frame, and what the specimen shows on every other page
    (use cases, guides) and before the script runs. A loop rests on it, the parts its story adds leave together and
    come back one step at a time; a loop that moves something away (the board's card) puts it back before it ends.
  - The script is in the specimen, beside the part it moves, in seconds: `specimenLoop(seconds)` of
    `specimenMotion.tsx` gives `enter`, `during`, `grow`, `pointer` and `frames`, which put keyframes in
    `data-motion`; `Swap` changes a value in place and `LoopPointer` is the pointer. Without `animated` they add nothing.
    Keep the pace of BRAND.md's example loops ("Motion"), slower than the product, and leave a few seconds of rest.
  - `FeatureExamples` (the only client code) hands the keyframes to the Web Animations API. A tile plays only while
    half of its picture is in view, tiles that come into view together start 600 ms apart, the one "Pause examples"
    button beside the section heading stops them all (the tiles are links, so none has its own; 44 px tall on touch
    screens), and with reduced motion, read live, there are no animations.
  - With reduced motion a note takes the button's place. Both are always rendered in one cell of a fixed height, the
    one not shown `invisible`, so the grid never moves when the setting changes. CSS picks the one to show until the
    script runs, the state after that: when the setting changes while the one that leaves has the focus, the focus goes
    to the other in the same commit (a CSS-only swap lets the browser drop it to the page first).
  - Only `opacity`, `translate`, `scale`, `rotate` and a card's shadow move, inside the picture's fixed box, so nothing
    shifts. Distances are in the part's own size (`calc(100% + 8px)` for a card and the gap under it) or fixed
    pixels, never measured, so a loop follows any width; check a new one at 390 px, where the board shows two columns
    and the pictures with a page beside the panel show only the panel.
  - An animated picture is `inert` as well as `aria-hidden`, so the axe scan skips a frame caught mid-fade; the tile's
    title and text say what it shows, and nothing is told by motion alone.
  - `e2e/feature-overview-pages.spec.ts` covers playing only in view, the button and its touch size, reduced motion
    (the grid's place and the focus when it changes mid-loop, at 390 px) and a loop that moves nothing around it.
- **Get started** (the hero and pricing) opens `/app`, like the navigation's "Sign in": signed-out
  visitors land on sign in, signed-in people in the app. The `#get-started` section below the
  features still offers both paths: trying the showcase toolbar on this page, or a project for
  your own site. That card shows the install guides and the browser extension's browsers as chips
  (see [browser-extension.md](browser-extension.md)).
- **Pricing** is `brand.pricing`, word for word, and one free offering: no prices, tiers, trials
  or limits. The app has no billing page while everything is free.
- **File review:** the feature lead and FAQ mention project file reviews and named approval by
  version. The FAQ lists the six project-enabled formats, with EML upload-only and interactive
  HTML guest review in preview. The About page and the Markdown homepage point to the same
  [comparison matrix](https://uier.io/compare/website-feedback-tools).
- **Context and privacy:** the context tile describes a screenshot attempt, not guaranteed capture.
  The saved-data FAQ names sensitive visible content, omission before posting, later redaction and
  its inability to recall delivered copies, member-only browser/OS details and requested rewrite
  inputs sent to Anthropic. Guest feedback is public; signed-in uier feedback is author/team-private.
  Both uier feedback projects have the 90-day TTL; customer projects retain feedback until deleted.
  Keep the own-website question, persisted demo ids, tagline and pricing unchanged when updating copy.
  The homepage description owns broad website-feedback, client-review and bug-report intent.

The six platform links in Get started lead directly to the installation guides in both HTML and
Markdown. The search title names the free website feedback and annotation tool. It uses absolute
metadata so the root template cannot add the brand twice. The visible heading and social title
keep the tagline `Say it on the page.`
The integration tile/FAQ point to each service's dated qualification and explicitly retain pending
Azure DevOps delivery and optional reply-import verification instead of implying every adapter is
equally accepted. The integrations FAQ links to the MCP setup guide for coding tools and the REST API reference for custom integrations.
Preserve the provider qualification details when #300's evidence changes.

The home page serves a Markdown representation for requests that prefer `text/markdown`. Ordinary
browser navigation still serves prerendered HTML. Keep the summary and links in
`src/lib/siteMarkdown.ts` in sync with the visible page. On uier.io the CDN serves the prerendered
homepage directly for ordinary HTML requests. A bare `Accept: text/markdown` rewrites to a separate
prerender at `/api/markdown/landing`. Both advertise `/llms.txt` and require downstream revalidation.
Markdown varies by `Accept`. Next.js owns the router-specific `Vary` fields on HTML. More complex
preferences still use the full proxy parser, including quality weights and explicit rejections.
The [full guide](search-indexing.md#markdown-page-content) incorporates this same Markdown homepage.

`e2e/landing.spec.ts` asserts the title, the `h1`, the "Get started" links, the sections, the
pricing copy, the FAQ keyboard behaviour and the footer line through the brand constants; update
the test when you change those on purpose.
