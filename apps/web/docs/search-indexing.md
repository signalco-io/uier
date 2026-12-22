# Search indexing

[The public page inventory](../../../docs/public-page-inventory.md) records each canonical route's
intent, priority, maintained source, review date, owner and outstanding gate, plus planned pages
that must stay out of discovery. Follow its registration and maintenance procedure for every new
page. KnownPages and the existing catalogs remain the code registrations; the inventory adds their
editorial ownership rather than another routing or crawl-file system.

The public `/guides` index links [AI workflows](guides.md#ai-workflows), client review, Next.js and browser extension setup, plus the human
website-review checklist and copyable bug-report template
([guides](guides.md)). Use the existing `ContentPage` and guide components, snippet generator,
metadata and social-card helpers; add public routes to SEO, card and footer checks. `SiteStructuredData` connects the homepage `WebSite` to its actual
signalco publisher. Preserve the homepage Bing verification meta tag after setup.
`/about` and `/contact` are indexable routes linked from the footer. The publisher's contact
point uses the public support address and contact page. Its address records the operator's
country as published in the privacy policy. The short `/privacy` redirect stays out of the sitemap.
`search-index.mjs` generates the public static-page manifest in the uncached web `build` task,
after the cacheable `build:compile` task produces the sitemap and HTML. It records the current
commit even on a compilation cache hit. Toolbar archive retention also runs in finalization;
neither step is restored from a task cache. See [build caching](../../../docs/development.md#build-caching).
The production workflow skips the IndexNow job when those content hashes have not changed; otherwise it submits
only added, changed and removed public URLs. See
[search discovery](../../../docs/search-discovery.md) for safeguards and recovery.

`/compare` is linked from the marketing navigation, footer and landing page. Its website-feedback
matrix and tool comparisons are public static pages, included in the sitemap, IndexNow manifest,
canonical and social-card checks. Contextual links from the client review guide, feedback triage
and integrations connect the comparisons to the workflows they describe. The client review guide
links the Pastel comparison for reviews that include files as well as a live website.

Public pages use `publicPageMetadata` (`src/lib/metadata.ts`) with their own pathname, title and
description. Set `searchTitle` when the document title needs more context than the short
label on a social card. Open Graph and Twitter keep the card title. The SEO tests check for
duplicate document titles and descriptions across the entire public inventory.
The client review guide links to pinned comments and screenshot privacy at the reporting step.
The AI and open-source pages link to the MCP server, and the homepage and open-source page
point to the developer sandbox. These links must be visible in the initial main content.
The seven-tool comparison links to licensing. The client example links to the review brief
and installation options. The bug example links to the report generator. The annotation
exercise points to the local screenshot tool. Keep these links in the initial HTML when
revising the examples. The SEO API test checks destinations including the section fragments.

Canonicals and Open Graph URLs point to the production URL without query parameters;
never put a homepage canonical in the root layout, where other pages would inherit it.
`next-sitemap.config.cjs` excludes app flows, notification preferences, empty verification bridges
and metadata assets. Add public pages outside the prerender inventory through `additionalPaths` (currently `/status`).
The status shell now prerenders, but `search-index.mjs` still excludes live health from IndexNow
content submissions.
Keep `autoLastmod` off. After compilation, the uncached manifest step adds a verified
`lastmod` to each eligible child sitemap entry. A change to the main text, links, search
metadata or structured data can advance the date. A build or footer edit alone cannot.
See [sitemap dates](../../../docs/search-discovery.md#sitemap-dates) for the initial history,
production comparison and the behavior of local builds.

The developer portal at `/developers` links the REST reference, scoped account tokens, the local
in-memory sandbox and `/mcp`, the canonical MCP server discovery page. `/guides/mcp` owns detailed
client setup. The footer links the portal, MCP page and the GitHub organization. `/llms.txt` is a
plain-text Markdown document with task and connection guidance, links to OpenAPI, the AI Catalog,
the MCP Server Card and both OAuth metadata documents, and pointers to the maintained protocol
references. It links to the compatibility manifest and the complete guide at `/llms-full.txt`.
The sitemap omits both text files. The developer portal's sandbox quickstart
uses the local sign-in and token screens and checks access by listing the new project over REST and MCP.
The sandbox command accepts keyboard focus so readers can scroll it on narrow displays.

The fictional booking example at `/mcp#read-only-example` shows the selected thread, selector
and viewport available with `feedback:read`. It separates screenshot access and repository
permission from reading feedback and links to the tested pull request walkthrough. Keep the
example aligned with `src/lib/markdown/developers.ts` and the [MCP reference](../../../docs/mcp.md).

App pages, notification preferences and verification/session bridges declare `noindex`. Keep them
crawlable in `robots.txt` so search engines can read that directive; authentication protects app
data. `e2e/seo.api.spec.ts` checks generated HTML, the sitemap and these crawl directives. See
[search indexing](../../../docs/development.md#search-indexing) for checks and Search Console context.

## Markdown page content

The homepage, feature pages, browser extension, integrations, comparisons, guides, developer
portal, REST reference and MCP page support `GET` and `HEAD` with `Accept: text/markdown`.
Keep the homepage in `src/lib/siteMarkdown.ts` and the other documents in `src/lib/markdown/`.
Each document has a canonical link and public editorial content. Markdown uses `Vary: Accept`.
On uier.io, a bare Markdown request for the [homepage](landing-page.md) uses its own CDN
prerender. HTML and that Markdown response require downstream revalidation. Proxy-generated
Markdown and 406 responses stay `no-store`. A request excluding both formats gets 406 on a
supported page.

The proxy matcher skips exact public discovery files on uier.io, including robots, numbered
sitemaps, both text guides, the web manifest and selected `/.well-known/` documents and probes.
Keep the literal matcher and the corresponding public headers in `next.config.ts` aligned.
The OAuth and MCP rewrites still use their original handlers. Unsupported probes remain 404.

The same collection loaders build `/llms-full.txt` at compile time. It includes the short
instructions, the homepage and the individual documents. The comparison index links every pair
and the seven-product matrix includes the shared facts once. Keep integration qualifications,
dated comparison sources and public-only feature filters in the renderers. Reuse the guide
snippets and public OpenAPI operations. Never include request data or user feedback.

When adding a page in these sections, add its Markdown representation alongside the page.
`e2e/site-markdown.api.spec.ts` checks the sitemap against the negotiated pages and the full
guide. `e2e/developer-discovery.api.spec.ts` checks the discovery links and manifest.
