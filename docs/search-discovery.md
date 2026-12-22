# Search discovery and analytics status

Public content lives under `apps/web/app/(rest)/(marketing)`. The homepage publishes connected
`WebSite` and publisher `Organization` JSON-LD. The signalco publisher lists a description,
the support email and contact page, and the operator's country from the privacy policy.
`/about` identifies the individual operator and `/contact` publishes support, privacy and security channels.
The guides at `/guides/client-website-reviews`, `/guides/nextjs` and `/guides/browser-extension`
describe shipped controls. The Next.js example uses the same `nextJsSnippet` generator as a
project's installation guide.

## Search consoles

The [15 November baseline](search-baseline-2026-11-15.md) records current publication evidence,
unavailable authenticated search metrics, the manual 28-day comparison and attribution limits.
It preserves the owner and review procedure in the public inventory; measurement remains #311.

Google Search Console's domain property uses the existing Cloudflare verification TXT record.
The homepage's `msvalidate.01` meta tag is the manual Bing Webmaster Tools proof for the uier
account. Preserve these proofs after verification. Both services should receive
`https://uier.io/sitemap.xml`. Submission and ownership verification do not guarantee indexing,
ranking or citation by an AI system. Bing's search and AI reports need real traffic and processing time.

## Sitemap dates

The uncached web build finalizes each numbered sitemap after reading the generated HTML.
Each static page in `/search-index.json` has an `editorialHash` for its main content, links,
image descriptions, search metadata and JSON-LD. It falls back to the body for a page without
a main element. Changes to other parts of the site such as a shared footer still count towards
IndexNow's full-page hash. The live status page has no editorial date.

The production workflow captures the published manifest in `indexnow-before.json` before
building. An unchanged editorial hash retains its previous `lastmod`. New or revised content
gets the UTC date of the commit being published. Changing only a date never triggers IndexNow.
The [historical snapshot](../.github/sitemap-dates.json) seeds known dates for the original
pages, including the [December 17 comparisons](https://github.com/signalco-io/uier/pull/1047)
and [use-case links](https://github.com/signalco-io/uier/pull/1059). Each date is bound to
one path and editorial hash. For older manifests without editorial hashes the full-page
comparison can identify changes when no snapshot matches.

Local and preview builds have no production baseline. They use matching historical entries
and omit unknown dates. Leave the historical snapshot alone when adding or editing a page.
Verify subsequent changes on the deployed sitemap and manifest. Google describes how it
uses [accurate modification dates](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).

## IndexNow after production deployment

`.github/scripts/search-index.mjs generate` runs after `next-sitemap`. It hashes public static
HTML's text, links, image descriptions, search metadata and JSON-LD into `/search-index.json`.
Framework scripts, CSS, class names and generated social-card query keys do not change a hash.
The dynamic status page stays in the sitemap but is omitted from notifications: health checks
are not editorial changes. Missing HTML for another sitemap entry fails the build.

The production build job captures the previously published manifest before building, then compares
it with the built manifest's public URLs and content hashes. If no public page was added, changed
or removed, the entire IndexNow job is skipped, even when the build's revision changed. Otherwise,
the baseline is saved in an artifact containing public URLs and hashes only. After successful
deployment, the IndexNow job checks that the new manifest's revision matches the workflow commit,
validates the public proof file from `.github/indexnow.json`, then sends added, changed and removed
URLs. The first deployment without a prior manifest submits all static public pages once.
Non-production deployments never submit. The random proof key is intentionally public.

The job runs without deployment credentials. It accepts only the exact HTTPS production host,
canonical public paths, bounded manifests and a verified public key. It refuses app, API,
notification, bridge and social-image paths, query strings and fragments. This is not a general
URL-submission endpoint.

HTTP 200 acknowledges submission; 202 means key validation is pending. Other responses fail the
notification job without rolling back the already deployed website. Inspect the failure and
rerun just the failed job while production still serves that workflow's commit. The baseline
artifact is retained for one day; for a later recovery, use a known previous manifest rather than
silently treating a failed fetch as an empty baseline. A superseding deployment must complete
its own comparison. Never bypass the revision check to submit from an obsolete run.

```bash
node --test .github/scripts/search-index.test.mjs
```

## Analytics status

The owner chose to keep analytics collection disabled on 3 November 2026. Vercel Web Analytics
is disabled for this project, and `ClientProvider` does not inject the analytics SDK. This release
adds no acquisition events, source tracking, milestone records, cookies or browser storage.

A future analytics setup needs a deliberate provider/cost decision and matching privacy disclosure.
The existing Vercel Pro plan supports custom events with two properties; Pro Web Analytics is
metered at $0.03 per 1,000 events, subject to the team's existing usage credit. No Plus add-on
was enabled. See [Vercel pricing](https://vercel.com/docs/analytics/limits-and-pricing).

Focused checks are `guides.spec.ts`, `seo.api.spec.ts`, `social-cards.api.spec.ts` and the existing
onboarding/install journey in `app.spec.ts`. Production verification inspects public HTML,
manifest/proof, console sitemap status and deployment logs.
