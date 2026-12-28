# Comparison pages

`/compare` is the visual workflow chooser. `/compare/website-feedback-tools` compares all seven tools;
`/compare/bugherd`, `/compare/marker-io`, `/compare/usersnap`, `/compare/pastel`, `/compare/userback`
and `/compare/ruttl` give each alternative
its own decision, feature matrix, switching tradeoffs, setup, integration scope, pricing model and
official sources. Unknown slugs return 404.

`src/components/marketing/comparisons/content.ts` is the claim ledger: supported, limited,
unsupported or unverified, with a detail and source per documented competitor capability. Its
`reviewed` records a date and its readable label per product, printed beside that product's source
list. It is the actual source-review date, not a build date or the date another vendor was added.
The general sources for all seven products were checked on 10 December 2026. The 19 November dates
on individual editing and uier proofing sources record those focused reviews. Update dates after
reviewing the relevant sources. These pages are written by uier and say they compare
documented capabilities rather than a hands-on benchmark: that note sits in each page's "Sources
and scope" section, not under the hero actions, and the `/compare` hub (no sources section) does not
repeat it. Do not infer missing competitor
features from documentation silence or turn an unverified entry into a negative. Preserve plan,
browser and capture-mode caveats. Do not count coming-soon features as available or claim MCP
is exclusive to uier.

## BugHerd and Ybug checkout example

The [checkout example](https://uier.io/compare/bugherd#bugherd-vs-ybug) compares a single
intermittent failure on two client sites with three staff members. Keep `bugherdCheckout`
on the BugHerd page, in HTML and Markdown. It has its own source date and shares the
BugHerd monthly amounts and replay limits with the matrix. The example uses published
capabilities. No vendor account or real order was involved.

On 28 December 2026 we checked [BugHerd pricing](https://bugherd.com/pricing),
[replay help](https://support.bugherd.com/en/articles/18485901-session-replay),
[replay features](https://bugherd.com/feature/session-replay), [Ybug pricing](https://ybug.io/pricing),
[extension logs](https://ybug.io/docs/extensions/logs) and [extension video](https://ybug.io/docs/extensions/video).
Preserve the different replay durations below. BugHerd network capture and Ybug automatic
visual replay remain unverified. Ybug’s Chrome extension needs logging enabled before page
load. The screenshot-only limit applies to the Edge and Firefox extensions. Keep the
[uier recording limits](../../../docs/recordings.md) and [verification opt-in](fix-verification.md#project-opt-in)
in the example.

## Comparing monthly costs

The hub links directly to the seven-tool matrix’s `#pricing` section. Each pair includes the
same two entries before its worked example and feature table. Keep the dated plan examples
(`monthlyPlan` and `pricingReview` in the ledger) and the official `pricingUrl` together.
The pricing section preserves the full uier pricing promise. Plan details below the table explain restrictions.
The seven-tool overview links from the uier pricing row to `/open-source` for licensing and
local sandbox limits. Keep that link in the overview Markdown too. Pairwise pages keep
their existing pricing and source links.
Verify monthly billing, currency, included seats and plan restrictions for every amount before
changing the shared date. Use a separate date for a partial refresh. Follow the
[public inventory review schedule](../../../docs/public-page-inventory.md#registration-and-maintenance-procedure).

On 17 December 2026 we checked monthly billing against
[BugHerd](https://bugherd.com/pricing), [Marker.io](https://marker.io/pricing),
[Usersnap](https://usersnap.com/pricing), [Pastel](https://usepastel.com/plans),
[Userback](https://userback.io/pricing/) and [ruttl](https://www.ruttl.com/pricing).
Usersnap’s EUR monthly rate and ruttl’s per-user rate follow their monthly selectors.
Avoid annual discounts, promotional offers and extrapolated team totals. The 10 December
general source dates remain separate from this pricing review.

On 27 December 2026 we rechecked all six pricing pages above and [uier pricing](https://uier.io/#pricing)
for the seven-tool overview. Keep its `overviewReview` separate from the pairwise `pricingReview`.
The HTML and Markdown use the same `workflowChoices` and `access` entries. The shortlist links to
the detailed comparisons for automatic replay, live client review and approval of a file version.
Screen recordings start when the reviewer records. Pre-report replay requires prior capture.

Keep the access label and the practical limit beside the monthly example. [Customer project feedback](https://uier.io/security)
stays until deleted. Userback Free limits access to seven days. Pastel allows one active canvas.
ruttl Basic covers one project with five pages, with conflicting user and guest counts.
[BugHerd’s FAQ](https://bugherd.com/) gives seven trial days and Marker.io lists 15.
Usersnap offers a trial with a conditional Premium promotion. Avoid treating promotional months
or free reporting on a paid workspace as ongoing free access.

On 27 December 2026 we rechecked [Marker.io pricing](https://marker.io/pricing),
[diagnostic links](https://help.marker.io/en/articles/1669763-console-logs) and
[content quality checks](https://help.marker.io/en/articles/18692134-content-quality-checks).
The three sources carry their own dates. Keep the Team monthly rate in `markerTeamMonthly`
so the summary and the plan example agree. The pair uses an absolute search title because
it already names uier. The social card keeps the shorter alternative title.
The header links the seven-tool matrix. The [sidebar walkthrough](https://uier.io/guides/private-comment-counts)
precedes the fictional booking report. Keep both links in the Markdown response too.

The Marker.io page pairs the [sidebar example](https://uier.io/compare/marker-io#sidebar-example)
with the tests from [pull request 809](https://github.com/signalco-io/uier/pull/809/files).
The 35-second silent video uses cropped views from two local commenter sessions. Start with
four shared open comments. Add a fifth as one commenter, then have an admin make it private
and public again. Reload both sidebars after each step. The counts should read 4/4, 5/5,
5/4 and 5/5. Keep the separate six-thread API test and the single-comment browser test
clearly labeled. The original reviewer’s thread stays private.

Keep the native player, poster, optional English captions and transcript usable without page
scripts. The three files in `public/compare/sidebar-counts.*` and the transcript in
`sidebarDemo` should stay in sync. Check playback by keyboard and on narrow screens.
The booking scenario compares documented capabilities. The separate restaurant video
opens on YouTube. Keep third-party frames out of the comparison page.

On 28 December 2026 we checked [ruttl pricing](https://www.ruttl.com/pricing) for the
six-page restaurant example on `/compare/ruttl`. Basic lists one project and five pages.
Contact is the sixth. Pro lists unlimited pages at $18 per user per month. Keep the warning
about conflicting user and guest counts in the pricing section and Markdown. These are
published limits. We did not test how ruttl enforces them. Distinguish a
[URL-based website review](https://www.ruttl.com/features/comment-on-website) from a
[web app review with a script](https://www.ruttl.com/features/review-web-applications).
The uier example uses one project for six paths, a proposed change to the booking button,
optional fix verification and a separate PDF review. Keep the matrix review date independent.

On 27 December 2026 we checked [Pastel plans](https://usepastel.com/plans) and the
[FAQ](https://usepastel.com/faq) for the two-client example on `/compare/pastel`.
One active canvas on Free covers multiple pages of one website. Archive it to review
the second site, then restore it later. Pro covers both at once. Free includes approvals
and unlimited guest reviewers. Use `pastelSites.reviewed` for this example and both
prices on this pair. Keep the shared `pricingReview` for the other pairs.
In both HTML and Markdown, link the seven-tool matrix early and show the two-site choice
before the email approval example. The [Gredice review](https://uier.io/guides/gredice-website-review)
shows one pinned request. The reply and checks are proposals. Avoid implying an endorsement.

Pastel's [HTML upload guide](https://help.usepastel.com/en/articles/17629923-get-feedback-on-html-files-upload-directly-from-your-ai-agent)
documents single files and folders or ZIPs with bundled assets. An agent can upload a revision to the same
canvas using the CLI or MCP. The [MCP reference](https://help.usepastel.com/en/articles/16399713-connect-your-ai-agent-to-pastel-mcp-server)
documents its permissions and comment tools. The ledger distinguishes an uploaded prototype from a live website URL.
The [Pastel FAQ](https://usepastel.com/faq) documents test-email delivery and EML uploads.

uier’s integration summary covers its project destinations, the pending hosted Azure DevOps delivery
check, MCP access for coding tools and the project-scoped REST API for custom integrations. The hub,
overview and each pair link the public REST reference.

uier's claims follow the shipped feature pages, `docs/review-workflow.md`, the reproduction
allowlist and screenshot/recording policies. Short screen recordings have explicit browser,
permission, size and duration limits; built-in capture has no audio and ends on full-page navigation.
The ledger marks them available and keeps those limits in the detail text.
Keep the limits on replay, console/network capture, surveys, task due dates and release-wide
approval visible. Up to 30 workspace statuses, with project overrides, refine the four workflow categories
Open, In progress, Ready to verify and Done. Archive preserves workflow status. Guest actions retain their category permissions. Project search covers the authorized scope with paged results;
the former 1,000-recent-thread cap does not apply. Bulk operations still affect at most 50 shown
threads. In-browser checks cover the reviewed page. The manual
[TLS check](../../../packages/toolbar/docs/page-checks-security.md#tls-and-certificates)
has separate public-hostname eligibility. No competitor-history importer is provided.
Change these entries with the product.

## Checking a report after a change

The Userback and Usersnap pages use `reviewCases` for the opening decision in HTML and
Markdown. The December 28, 2026 date applies to the example sources. Keep the monthly
pricing and wider product review dates separate.

- [Userback’s feedback availability FAQ](https://userback.io/pricing/) describes a lock
  after seven days on Free. The client needs paid access to read the report a month
  later. Avoid inferring deletion or how long a replay lasts. In uier, feedback in
  [customer projects](https://uier.io/security) stays until deleted. The policy for
  uier’s own feedback projects differs.
- [Usersnap conditional surveys](https://help.usersnap.com/docs/survey) can ask diners
  where they looked if they missed the menu filter. Check the plan first. Keep survey
  responses separate from a named reviewer’s [fix verification](fix-verification.md)
  of the original overlap at the reported width. Verification needs project opt-in.

## File review and approval scope

The hub, overview and tables describe six file format families. Each project enables the families
it needs. The proofing row uses “Has limits” for project settings and input scope, including
upload-only EML. Inbound SMTP is unavailable. The public comparisons mark guest review of
interactive HTML ZIP uploads as preview.

- Images cover member and guest review. Selected Figma frames can be resynced after a rename.
  The review link stays stable, and the existing thread keeps its original version and location.
- Protected preview tested two real PDF revisions with three and four searchable pages.
  The sanitized display PDF and the authorized original download were served separately.
- Hosted video qualification covered two versions each of MP4, ProRes MOV converted for playback,
  and WebM. The browser could play and seek all six versions. Authorized original downloads
  matched their source digests.
- Hosted EML qualification covered two uploaded versions.
- Two HTML ZIP revisions opened and ran interactively on the isolated preview host. Hosted
  acceptance at `47235b6e` reopened historical native controls and showed a captured reference for
  the custom menu state. A scoped MCP client published a second version, and revoking the share
  blocked guest access. [Hosted preview deployment](https://github.com/signalco-io/uier/actions/runs/44520142945)
- On production `24040d3c`, the dedicated renderer returned the expected anonymous 404 at its root.
  A signed production guest review with an interactive render is still pending.
  [Production deployment run](https://github.com/signalco-io/uier/actions/runs/44522256999)

Preview recorded two independent whole-version approvals and a separate fix verification on an
existing thread. The matrix has separate rows for
[version approval](proof-api.md#version-approvals-and-review-record) and
[per-thread fix verification](fix-verification.md). Fix verification needs project opt-in and a
request on the thread. An approval round may have a deadline, while tasks have no due dates.
A new file version starts with fresh approval decisions. The [file viewer](proof-viewer.md) and
[format settings](proof-api.md#format-settings-and-processing) document the review workflows.

Follow the [release plan](../../../docs/design/file-design-proofing.md#release-and-verification)
for the workflows the comparisons describe. Remove the HTML guest review preview label after
the signed guest journey passes in production.

The approval row points to official sources that distinguish actual decisions from version history
and task status. BugHerd documents design versions across plans. Marker.io documents an issue review status.
ruttl documents page and image approval. Those sources do not establish per-version file decisions.
Pastel documents decisions tied to individual canvas versions on all plans.

## Website editing and capture scope

The CSS and text demonstration row describes a single-element preview and exact original and proposed
values for implementation in source. The linked pinned-comments page explains how to use it. ruttl's
website projects support edit mode, and the current web app project FAQ excludes it. Pastel documents
on-canvas text previews and copying edited text. BugHerd documents replacement text in a pinned task.
Keep CSS previews for Pastel, on-page previews for BugHerd, and on-page editing for Marker.io, Usersnap
and Userback unverified based on the linked sources. These editing and annotation sources were checked
on 19 November 2026. For a review of one capability, set `reviewed` on its individual source entries
and retain the general product review dates.

Current uier context states capture attempts,
optional omission and member-only device details; saved original/reply images do not imply automatic
masking before upload. Drawings and recordings follow their current export and permission rules.

`ComparisonPages.tsx` renders the hub, full matrix and pairwise pages using the existing public
page building blocks. `WorkflowPicture.tsx` draws conceptual workflow illustrations from brand
tokens, not competitor screenshots or replicas. Each picture is decorative; the nearby visible
text carries the meaning. `ComparisonCover.tsx` is each pairwise page's cover, beside the header on
wide screens and under it on narrow ones, as on the browser extension page: uier's `<Mark />` and the
alternative's official logo on bordered tiles over a dot grid, each with its name under it. The
logos in `public/compare` are unchanged copies of what the vendors publish: Marker.io's colour
symbol from marker.io/brand, and the square site icons bugherd.com, usersnap.com and
usepastel.com serve. The new icons are unchanged downloads linked by the vendors' own homepages:
[Userback](https://userback.io/favicon.png) and [ruttl](https://www.ruttl.com/icon-color.png), retrieved
15 November 2026. The source SHA-256 hashes are `6c7c27a59569669963bf4c09cb369056fa09b085a979f5c25b527d7024a9fcd2`
(Userback, 32 × 32) and `f523ff0e0a09370bea364a1df78d78dc598b94a9b8545e1efa885f6d49dce2ea`
(ruttl, 168 × 168). Replace a file only with the vendor's own newer asset; never recolour, redraw
or crop one. Feature tables have proper headers, a keyboard-focusable horizontal
scroll region and text labels for all status icons. Keep that scroll region positioned and bounded
(`relative min-w-0 max-w-full`), so absolutely positioned screen-reader labels stay inside it rather
than extending the document. The fixed-layout wide matrix uses native disclosure
elements for the detailed caveats and sources, retaining those details in the server HTML.

The routes are statically generated, each with distinct canonical metadata and a social card.
Each concrete route has a thin page and social-card entry, with copy from the shared claim ledger.
Sitemap and IndexNow generation discover these public routes.
Navigation, footer, landing, client-review guide, triage and integrations link into the section;
the comparisons link back to the relevant shipped features and setup guides.
Each pair has its own search intent, title and lead in `pairMetadata`. The six fictional examples
use matching tasks for the two tools. The trial steps link the bug report template, installation
guides, pinned comments and screenshot details. Keep the [sidebar change](https://github.com/signalco-io/uier/pull/809)
linked through the AI feature page as a separate real example. On 17 December 2026 we advanced the opening steps of the public
[BugHerd](https://bugherd.com/book-a-demo) and [Usersnap](https://usersnap.com/interactive-demo)
interactive tours without submitting data. The `walkthroughs` notes cover only those guided steps.
No competitor account was used to benchmark these scenarios. Every pair links the public MCP setup guide. MCP is not exclusive to uier,
and connecting a client does not automatically change code or establish human approval.

## Competitor source review

The 10 December 2026 review used the official product, help, integration, MCP and pricing URLs in
each product's `sources`. This is documented capability research, not authenticated acceptance of a
competitor account or a performance benchmark.

- BugHerd’s [help article](https://support.bugherd.com/en/articles/18485901-session-replay)
  gives 20 seconds per replay and the [feature page](https://bugherd.com/feature/session-replay)
  gives 40 seconds before a report. Both confirm 30 days of retention. Keep both statements
  and sources on the overview and the pair until they agree. We checked both on 27 December 2026.
  Premium and higher plans include console logs. Network request capture remains unverified. Keep general MCP
  availability and released design versions distinct from the interactive HTML prototype beta.
- Marker.io documents account-free guest widget reporting and project access for extension users.
  Its monitored pages include broken-link detection. Dedicated SEO and GEO checks are still
  announced. Its optional issue review
  status is a handoff, with named reviewer decisions unverified.
- Usersnap lists console capture on every published tier. Help calls the widget recorder gated
  and directs customers to support. Keep both statements and the widget's capture limits visible.
- Userback distinguishes video feedback, widget-enabled feedback replay and the separate full-session
  replay offering. Plans bundle sites and seats; the free tier's seven-day feedback availability is
  stated. The pricing source places MCP from Team, and diagnostics, feedback replay, surveys and
  project-management integrations from Business. The Feature Portal is a paid Team add-on and
  included on Business and higher plans. Its MCP reference documents OAuth, existing workspace
  permissions and explicit read/comment/assignment/workflow tools. Keep plan claims tied to the pricing
  source. Keep currency amounts in the dated plan examples. Check each integration’s sync scope.
- ruttl documents URL-based site reviews and guest links separately from script-installed web-app
  review. Its visual bug-report guide documents screenshots and automatic browser, operating system
  and screen-size capture for that workflow. Website project recording is documented, with current
  browser, audio and duration limits unverified. Its product pages also cover image/PDF feedback and
  task organization. Its MCP page documents reading/resolving feedback and client setup.
  Accessibility/SEO entries are marked coming soon, so the ledger does not count them as available.
  Pricing cards and the detailed table disagree on some free user/guest allowances; the copy states
  that conflict and links the current source instead of choosing an unsupported exact entitlement.
- Silence in checked sources stays unverified, including several capture and approval capabilities.
  Do not infer absence or promise private-site compatibility from a
  generic live-site claim. Test the chosen installation and login flow before recommending a switch.

`e2e/comparison-pages.spec.ts` covers disclosure interactions, sources, honest gaps, navigation,
responsive width and accessibility. The shared SEO and social-card API suites cover generated
HTML, sitemap inclusion and actual card PNGs. The public-footer suite includes all eight pages.
Focused comparison coverage also guards general and scope-specific source-review dates, CSS and text
claims, current custom-status/paging claims, the six proofing families and their scope, distinct
approval and verification rows, distinct examples, ruttl's announced checks and pricing conflicts, and the shared MCP limits.
