# Use-case pages

The public acquisition pages explain five distinct situations:

- `/use-cases/staging-feedback` shows when to share feedback across addresses, separate audiences,
  switch environments and retest a path. Keep this with [environments](environments.md).
- `/use-cases/website-copy-review` covers the selection, edit, temporary preview, drift and
  CMS handoff. Keep the four steps at `#check-one-sentence` in the initial HTML after the
  fictional restaurant example. They cover checking hours, line breaks on a phone, the
  precise wording and the CMS entry before publishing and rechecking each changed language.
  Keep access to Text rewrites and the optional AI disclosure visible.
  Use the toolbar’s [selection](../../../packages/toolbar/docs/point-mode.md#selected-text)
  and [review](../../../packages/toolbar/docs/comment-thread.md#reviewing-a-saved-suggestion)
  contracts and the privacy policy’s AI disclosure.

- `/use-cases/client-feedback`: an agency reviewing two client sites, the first client comment,
  a reusable brief, invited and guest access, discussion, ownership and handoff.
- `/use-cases/bug-reporting`: a reproducible website finding with expected/actual behavior, steps,
  environment, chosen evidence and developer handoff.
- `/use-cases/user-acceptance-testing`: a manual acceptance round with agreed journeys, separate
  environments, findings, not-checked areas, individual fix checks and a team release decision.

`src/lib/useCases.ts` owns their titles, descriptions and paths. Each static route reuses
`ContentPage`, public UI-kit buttons and existing decorative product specimens. Its social image
reads the same catalog entry. Keep the content substantive in the initial HTML, use sentence case
and semantic brand tokens. Keep static examples server-rendered. The UAT page also uses the
shared [interactive checklist](guides.md#interactive-review-tools) at `#tool`. Its eight manual
checks cover scope through release handoff. Unchecked items remain visible in the copied notes.
No outcome writes to a project, runs a test or grants approval.

## Sources and boundaries

Keep project and site access, client grouping, review links, guest identity, assignment and environments
with [the review workflow](../../../docs/review-workflow.md) and [review briefs](project-review-briefs.md).
The agency, restaurant and florist are fictional. uier records findings and thread decisions.
The team decides whether to release.

The agency example assumes two invited-only projects with separate commenter grants. Check
[team and workspace grants](../src/lib/app/accessRules.ts) before assuming isolation. A client label
never grants access. The developer can see shared threads in both projects. A private website
thread is visible only to its author and workspace admins. Link directly to the reusable brief in
the client-review guide. Guest feedback without a browser install requires the site script and
guest access. The [desktop extension](browser-extension.md) requires sign-in and project access.
Neither method grants access to the site itself.

`/features/pinned-comments` remains the canonical annotation explanation. It links the use cases;
the client-review guide does too. Do not duplicate it at `/features/website-annotation` or
`/use-cases/website-annotation`, or create a second UAT page at `/use-cases/website-uat`.

The client’s opening-hours example links to the website copy review workflow. Its publishing
section links to the ruttl comparison for handing off text and spacing changes together.
The bug-reporting evidence section links to the Marker.io comparison for teams that need
events from before a recording started. Keep these links in the initial page content.

Capture copy follows [screenshots](../../../docs/review-workflow.md#screenshots),
[recordings](../../../docs/recordings.md) and the Screenshots and context feature page. The booking
example pairs a screenshot of the dimmed page with a recording of opening and closing the navigation.
For a full page load, send any clip first and add more evidence in a reply. The report generator
stays in the template guide. Capture can fail. Select the thumbnail for a preview or choose
**Remove screenshot** to omit the image before posting. **Redact screenshot** edits an already saved image and
cannot recall earlier copies.
Explicit screen recording is not automatic session replay, console-log capture or network recording.
Keep the 60-second/25-MiB limits, video-only built-in capture, uploaded-audio/metadata caveat,
navigation/browser/policy limits and absent video redaction accurate.

Status labels can be customized within the supported categories. Guest responses do not expose
workspace/project workflow definitions. Fix verification follows [its area note](fix-verification.md):
off by default, an admin enables it for a project, then a member requests an optional check on an
individual thread. A chosen reviewer confirms; another admin's decision is labeled as an override.
Ordinary Done, bulk Done, connected-service closure and MCP status never imply reviewer confirmation
or release sign-off. The existing verification specimen depicts an enabled project.

## Registration and verification

Register pages in KnownPages, footer/contextual navigation, the public inventory and the existing
SEO/social-card checks. The normal static sitemap and search-index pipeline discovers them; no
new routing or analytics mechanism is needed. Unknown and superseded unshipped route suggestions
remain real 404s. After deployment, verify the exact revision, live pages, canonicals, links,
sitemap and advertised images before recording publication complete.

`e2e/use-case-pages.spec.ts` covers distinct worked examples, access/capture/verification boundaries,
the journey from annotation to bug reporting and UAT, keyboard links, narrow layout and light/dark
accessibility. `e2e/use-case-pages.api.spec.ts` checks route metadata, substantive initial HTML,
route-specific social images and unpublished-route 404s. Run them on API, Desktop Chrome and
Mobile Chrome after a fresh production build, with `PLAYWRIGHT_FULL=1` and `--retries=0`.
