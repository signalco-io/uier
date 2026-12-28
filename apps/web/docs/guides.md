# Guides

`/guides` lists the guides; each guide is its own page under it: `/guides/client-website-reviews`,
`/guides/gredice-website-review`, `/guides/nextjs`, `/guides/html`, `/guides/react`, `/guides/wordpress`, `/guides/webflow`,
`/guides/shopify`, `/guides/mcp`, `/guides/feedback-to-pull-request`, `/guides/private-comment-counts`,
`/guides/ai-feedback-triage`,
`/guides/review-ai-generated-websites`, `/guides/browser-extension`, `/guides/website-review-checklist` and
`/guides/website-bug-report-template`. Their titles, descriptions and paths are in
`src/lib/guides.ts` (metadata, social cards and the tests read them there). Metadata, the sitemap and
the cards follow [search indexing](search-indexing.md) and [social cards](social-cards.md).

## Layout

Guides are visual and scannable: numbered steps with a picture each, short copy. The building blocks
are in `src/components/marketing/guides/`; use them only for the guides, and keep guide-only parts
there rather than in the shared marketing components.

- `GuideHeader`: a link back to `/guides`, the title, the description and the actions, with the
  outline beside them ("In this guide": every step and section, linked to its id). Its column
  aligns children to the start, so an action passed directly (a lone `Button`) keeps its own width
  instead of stretching across the column; `PageHeader` on the other public pages does the same.
- `GuideSteps` and `GuideStep`: the numbered steps on a rail. Each step is a `section` with its `id`
  and an `h2` (`${id}-title`), like `PageSection`, so tests find it as a region by its title. A small
  picture goes in `aside` (beside the step on wide screens), a wide one under the text. On small
  screens the number sits above the heading and the content takes the full width.
- Reference sections after the steps (troubleshooting, headers, help) use `PageSection`, so they
  read differently from the steps.
- `Tips` are titled cells with an outlined icon (Lucide, 1.75 stroke), in a panel of hairlines like
  `Panel`. `CodeWindow` shows a code example with its file name and marks the lines to add; its text
  stays the snippet exactly. Workflow prompts use `wrap` to fit narrow layouts without changing the copied command.
- `GuideTeaser` is a card on the index: picture, label, the title as the card's only link, the
  description.

Each guide keeps its `sections` object (id, title, number) in its page, and the outline is made from
it. Keep existing ids when a section is renamed (the client guide's first step keeps
`prepare-the-review`); links elsewhere may use them.

## Pictures

`GuideSpecimens` draws the pictures from the tokens, like the landing's specimens: never
screenshots, hidden from assistive technologies, the landing's imaginary restaurant site as the
example. Each copies the shipped control it shows, and its comment names it: the app's Site
addresses, install guide tabs and Copy the script, Who can comment (`projectAccessLabels`), review
links (`?toolbar-code=`), Check installation, the toolbar pill (`ToolbarIllustration`), New comment
with its screenshot toggle, and the extension popup's states. Recheck them when those change. The
client guide also reuses `PinnedSpecimen`, `BoardSpecimen` and `FixVerificationSpecimen` unchanged.
Highlights in pictures are neutral (ink outline, muted fill); blue stays for a commented text range,
a commented area, unread and links (BRAND.md).

Keep the pictures' text out of what the tests look up: no second `pre code` on the Next.js guide, no
element whose text is exactly a label the extension test finds (Omit screenshot, the Firefox notice,
the store button's label), and no list items in the extension guide's install section other than the
three steps.

## Copy

Every fact comes from the shipped product: the app's labels, `src/lib/extension/release.ts` for the
extension (see [browser extension](browser-extension.md)), `nextJsSnippet` for the Next.js example.
Shorten rather than add. A step is a title and one or two short sentences.

The checklist scopes a human review, includes content/layout/responsive/interaction/accessibility
checks and a fictional filled example, and separates Pass/Finding/Not checked from certification.
The content and layout step and the guide’s Markdown link to
`/use-cases/website-copy-review#check-one-sentence` for a detailed edit with a client.
Keep that link outside the copyable checklist text.
The report template records expected/actual behavior, steps, page/environment, available context and
checked evidence; it promises no replay/console/network diagnostics. The client guide's added brief
and review-round sections retain earlier anchor ids and distinguish team practice from mandatory
workflow or site-level approval. Examples are fictional and contain no real customer data.
The client review guide also covers the toolbar's Start review session and Send review actions
for collecting comments across pages before releasing the batch. Keep those actions aligned with
[review sessions](review-sessions.md) and their visibility and delivery rules.

`src/lib/guides/reviewResources.ts` owns the reusable text. `CopyableGuideText` adds only an explicit
clipboard write to server-rendered `CodeWindow` children, never reads the clipboard, announces success
and selects/focuses the visible preformatted text when copying fails. It uses the public UI-kit Button.
`PracticalReviewSpecimens` draws static decorative notes, not scores or invented diagnostics.
Keep setup and handoff claims synchronized with [review workflow](../../../docs/review-workflow.md),
[feedback export](../../../docs/feedback-context.md), current checks/triage/verification pages and
dated integration qualification. New practical content does not add a blogging engine or analytics.

## Gredice review example

`/guides/gredice-website-review` quotes the open suggestion visible in the
[public screenshot](https://github.com/signalco-io/uier/blob/1edfc7bfb968749eb2afb1c107c2c6fd91733c58/docs/design/website-review/assets/uier-website-review.png).
The guide presents the image as evidence in a semantic figure with a text transcript and a link
to the original 2400 × 1500 PNG in `public/guides/`. Keep the figure outside `GuidePicture`,
which hides decorative artwork from screen readers. Only the index uses a decorative preview.

The HTML and Markdown share the suggestion, proposed reply and test ideas in
`src/lib/guides/grediceReview.ts`. Preserve the distinction between the open question and
the proposed checks. Any outcome needs a documented decision, a matching change and a verified
before-and-after review. Confirm permission before adding any new material.
`e2e/guides.spec.ts` checks the image, transcript, layout and original dimensions without scripts.

## Interactive review tools

The review checklist and bug report guide each have an outline entry pointing at `#tool`.
The original blank templates and worked examples still render in the initial document.
The checklist uses the same nine checks as the text version. Each starts at Not checked.
The browser builds review notes from explicit outcomes and observations. The generator numbers
nonempty reproduction steps and labels missing details unknown. Both previews use
`CopyableGuideText`, including manual selection when clipboard access fails.

All four tools, including the [acceptance checklist](use-case-pages.md) and
[screenshot annotator](feature-pages.md), keep work in memory, exclude the editor from
toolbar screenshot capture and never submit it to a project. Copy or download before leaving.
Keep private data out of notes and screenshots. `e2e/public-review-tools.spec.ts` covers the
edited previews, clipboard output, input methods, image export and mobile layout.

## Platform installation guides

`PlatformInstallGuide` renders the five HTML/React/WordPress/Webflow/Shopify guides on the server.
`src/lib/guides/installations.ts` owns their distinct requirements, script placement, publication,
navigation, surface limits, removal, troubleshooting and first-party sources. Its checked date is a
real source review on 15 November 2026, not a build date or hosted-platform acceptance receipt.
`embedScript` and `cspSnippet` from `src/lib/app/integration.ts` generate both default/pinned
examples and the full CSP additions, just as they do in the app. Keep that source shared.

- HTML covers each static page/shared template. React uses the HTML entry, outside the React
  root, once per document. The repository's React adapter exists but is not published to npm;
  the public setup requires no invented package install. Route unmount does not uninstall a script.
- WordPress distinguishes self-hosted/theme/footer-hook access from WordPress.com's plugin-enabled
  plan and activated-hosting restrictions. A content block is not automatically a site-wide install;
  block themes do not necessarily expose `footer.php`. No native uier plugin is claimed.
- Webflow records eligible plans/roles, Footer code and the separate publish step. Staging and custom
  domains are separate origins. Enterprise custom-header controls do not imply every site has them.
- Shopify covers the chosen Online Store theme's `layout/theme.liquid`, access/backup/paid-theme
  constraints and publication. Checkout, customer accounts, the editor and alternate layouts are
  separate surfaces; no native Shopify app or blanket coverage is claimed.
- The small loader and bounded background member check can run for ordinary visitors. The review
  UI opens for a review link or automatically for authenticated project members when background
  authentication works. Project settings still authorize all feedback. The app's installation copy
  and its six language catalogs use that same distinction.
- CSP lists are additions to an existing policy, including media/`blob:` and any configured upload
  origin. Styles are constructed, fonts come from uier, and existing app nonces/sources stay. Copy the
  current per-project list rather than treating a static example as a complete host policy.
- Removal means deleting the source snippet, publishing and clearing relevant HTML caches, then
  checking a fresh document. It does not unload an already running tab or delete saved comments.

## Installation acceptance boundaries

`installation-guides.spec.ts` uses `support/guideInstallationSite.ts` for two actual local sites:
plain HTML and a bundled React app with client-side routing. Both use the maintained footer embed
and strict generated CSP against the real local review API. Coverage checks the installation
handshake, saved first feedback, reload, navigation and return, source removal on a fresh document,
no toolbar requests after removal, and feedback retained in the app. HTML exercises a pinned/SRI
embed; React exercises the default embed and proves navigation keeps the same document. These are
local contract tests, not hosted WordPress/Webflow/Shopify acceptance.

Existing `project-review.spec.ts`, `embed.spec.ts`, `page-state.spec.ts` and `installation.spec.ts`
remain the broader project/origin/SRI/CSP/React-adapter/navigation/diagnosis coverage. The published
Next.js guide uses the maintained `nextJsSnippet`; do not relabel those shared fixtures as a new
hosted Next.js/WordPress receipt or repeat an old pass as fresh verification.

Hosted WordPress, Webflow and Shopify installation/removal acceptance remains **pending** until
the owner supplies representative site access. Record the actual platform/version or plan, theme,
reviewed surface, deployed snippet/build and first-feedback/reload/navigation/check/removal outcomes
in #294/#305. Keep account access and publication HTTP/metadata checks separate. The owner chose
to continue with local checks while leaving hosted acceptance pending; the guides include no claim
that their availability establishes platform qualification.

Focused verification after the shared production build:

```bash
PLAYWRIGHT_FULL=1 pnpm -C apps/web exec playwright test e2e/installation-guides.spec.ts --project="Desktop Chrome" --project="Mobile Chrome" --retries=0
```

The bug-report handoff links directly to the GitHub and Linear issue setup guides. The client-review
triage step links to Slack setup for teams following shared feedback in a channel. Its service
list links to the individual setup guides.

## AI workflows

- `/guides/review-ai-generated-websites` tests a fictional restaurant preview with an isolated
  booking service. The copyable regression brief assumes a reviewer has observed the false success.
- `/guides/ai-feedback-triage` starts with read-only grouping and shows a Claude Code session
  [loop](https://code.claude.com/docs/en/scheduled-tasks). Keep the first cursor, paging and recovery
  advice aligned with [polling](../../../docs/mcp.md#polling). A visitor must replace the placeholder
  and run the command in their own client. The page never starts a task or accesses a project.
- `/guides/feedback-to-pull-request` separates diagnosis in Codex from approved edits, pull request
  creation, linking with Read feedback and Assign feedback permissions, and a reviewer’s check.
  The mobile menu scenario is fictional. [PR #809](https://github.com/signalco-io/uier/pull/809)
  supplies a separate public example with an implementation and tests.
- `/guides/private-comment-counts` walks through the [sidebar tests](https://github.com/signalco-io/uier/blob/c08c939800ac901e4b30a3f4d94183c00733395e/apps/web/e2e/sidebarActivity.api.spec.ts#L139-L179)
  from that change. `lib/guides/privateCommentCounts.ts` shares revision-pinned sources and counts
  between Markdown and the accessible `CommentCounts` table. The index thumbnail reuses that table.
  Keep the original thread and its attachments private. The query test uses a stub, and the exercise
  needs an admin to change visibility on a test thread. Recheck the [permissions](../src/lib/review/comments.ts)
  and [sidebar behavior](app-shell.md) before updating the exercise.
- `/guides/mcp` remains the maintained client setup page. The workflow examples add no client
  qualification or product automation. The AI overview and guide index link all three.
  Guide tests cover navigation, narrow layouts and visible examples with JavaScript disabled.

## Tests

The MCP setup guide is distinct from the AI feature overview. Its client and plugin blocks come
from `mcp/clients.ts`, shared with Account; `guides/mcp.ts` owns metadata. Keep its first-read,
operations, original/reply-image access, host-dependent read-only card, token/header troubleshooting
and revocation guidance with the maintained MCP/plugin references. `mcp-guide.spec.ts` checks
configuration parity, internal links, responsive layout and accessibility. Public documentation
does not qualify another client's OAuth flow or start monitoring.

`e2e/guides.spec.ts` follows the index to the Next.js guide and on to the client guide, checks the
snippet, the outline links, the back link and accessibility of every guide. `browser-extension.spec.ts`
checks the extension guide's sections, labels and problems; `seo.api.spec.ts`,
`social-cards.api.spec.ts` and `footer.spec.ts` include the guide paths.
`installation-guides.spec.ts` checks every new guide's outline, shared snippets, platform limits,
source links, narrow layout and light/dark accessibility, plus the local lifecycle flows above.
