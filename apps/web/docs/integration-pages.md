# Integration pages

The public `/integrations` index and its provider pages use the shared marketing building
blocks and `src/lib/integrations/catalog.ts` for actual provider capabilities, features, configurable
settings and setup steps. The catalog's `features` also render on the project's page for the provider
in the app (`IntegrationFeatures`, with On/Off for two-way status sync and reply sync) and its optional
ones as badges on the app's Integrations cards and chips on the public index. Keep `two-way-status` and
`reply-sync` aligned with the adapters' `supportsStatusSync`/`supportsReplySync`; `e2e/integrations.api.spec.ts`
checks them. Both index pages show `IntegrationLogo`. "Suggest an integration" (`SuggestIntegrationButton`
on the public index, `SuggestIntegration` in the app) calls `openToolbarFeedback()` from `ToolbarScript.tsx`,
which opens uier's own toolbar feedback form: public on the showcase, private on app pages.
Listing illustrations come from `scripts/render-integration-listings.mjs`, existing brand vectors
and Geist fonts. They contain no customer data and are labelled illustrations. Keep permissions,
privacy limits and directory status aligned with the adapters and `docs/integration-publication.md`.
`src/lib/integrations/publication.ts` records dated publication/acceptance scope separately from
capabilities. Each public provider page shows the actual receipt date, installation/listing state,
verified workflow and pending hosted reply-sync qualification before setup. These are evidence
disclosures, not runtime feature flags. Update the dated repository records first when a new
provider acceptance or listing decision justifies a stronger claim. Never refresh dates on build.
`e2e/integration-pages.spec.ts` covers the public guides, their features and settings, the logos, the suggestion
form, support/setup links and accessibility.
Provider guides and the public index use the public entries in the catalog. Group review sessions stays
app-only until each provider passes hosted acceptance, as specified in the [review-session design](../../../docs/design/review-sessions.md).
The Slack guide and index disclose that screenshot and recording uploads are unavailable while the production app
lacks Slack's file-upload permission and hosted delivery verification. Keep the app's feature entry and the public
availability note aligned with the [file permission record](../../../docs/integration-publication.md#slack-file-permission-16-november-2026).

Each provider has a static page that passes its catalog key to `IntegrationGuide`. The heading,
workflow, permissions and setup steps must be visible on a direct visit with JavaScript disabled.
Each route has a colocated social card. The older parameterized image route continues to serve
previously shared cards. Proxy rewrites an encoded catalog name to the same static page, and
unknown guide URLs return 404.

The index's services are tiles in one panel, three to a row on wide screens and two on tablets: the logo, the
name, the catalog's description, its optional features under "Optional" and "Set up <service>", whose link covers the
tile. A sixth tile introduces MCP and links to its existing setup guide at `/guides/mcp`.
The guide covers account permissions for Claude Code, Codex and Cursor. The project sync rules below
the grid apply to the five services with destinations. A separate section links custom integration
developers to the [Scalar reference](rest-api.md) at `/developers/api`.

The index's cover (`integrations/IntegrationsCover.tsx`, the page's one moving picture) is a loop under the header:
a shared thread, the five services in one panel and a hairline between them. The thread is copied to each service
(the item and its state badge come in as its line arrives), a reply comes back from Linear named the way
`importReplies.ts` names imported replies ("Ana via Linear"), and Done updates each copy (GitHub says Closed). Change
it with the catalog: it shows only what the services do. It follows the landing scene's rules: built from the tokens
and the landing's thread pieces, plays only in view, Pause under it with a caption, one still frame with reduced
motion (followed live: turned on mid-loop it stops the loop and the line drawing), a fixed height per breakpoint. The
captions share one grid cell, the inactive ones `invisible`, so the row keeps the longest caption's height and the
section below never moves between phases; `e2e/integration-pages.spec.ts` checks both at 390 px. The picture and its caption are `inert` and `aria-hidden`, so the axe scan
skips their text, which a frame can catch mid-fade; the canvas is `data-uier-decorative` with a `min-height`. It is
self-contained; the feature pages' covers follow the same rules through their own shared `FeatureCover`
([feature pages](feature-pages.md)).

The index links to `/compare/website-feedback-tools` beside the shared integration rules for
people comparing capture, review and issue-tracker handoff together.
