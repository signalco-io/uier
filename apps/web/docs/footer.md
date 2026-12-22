# Footer

The Resources column also links the client-feedback, staging, copy-review, bug-reporting and manual UAT acquisition
pages, the developer portal, MCP server and setup guide, the [private comment counts walkthrough](guides.md#ai-workflows),
the [Gredice review example](guides.md#gredice-review-example) and the GitHub organization.
The Guides hub lists installation guides and worked examples. Compare lists pairwise comparisons. Keep internal destinations in
KnownPages and in the shared footer, SEO and social-card checks.

Every public page gets `SiteFooter` from the marketing layout; pages do not render their own.
Contact and social destinations come from `brand.contact` / `brand.social` in `@uier/brand`
(uier.io contact addresses), routes from `src/knownPages.ts`. The footer links
GitHub but not signalco's X account; `brand.social.x` stays for the structured data (`sameAs`).
Labels are sentence case. `e2e/footer.spec.ts` checks the footer on every public page and its links.
The Contact column links to `/about` for ownership and `/contact` for general support, privacy
requests and vulnerability reports. The direct email and public issue links are also available there.
The bottom line credits signalco: "© <year> uier · A signalco project", with signalco's mark
(`SignalcoMark`, its official paths in the text colour) inside the link to `brand.parent.url`. Never
redraw the mark; copy it from signalco's source if it changes.

The Resources group links to `/compare`; the comparison pages get the same shared footer and
are included in its public-page coverage.
