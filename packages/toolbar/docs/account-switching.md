# Active account and review sign-in

The app can retain up to five independently signed account sessions; its active session alone
supplies the review companion. `ProjectGate.loadReviewInfo` asks the bounded background frame on
foreground identity checks even when a review token is already stored. Concurrent checks share
the same attempt. [Passive startup](project-mode.md#silent-member-sign-in) can pause briefly after
a forbidden response. Exact frame source, origin and request nonce are required. Native extension
adapters keep their independent identity lifecycle.

A valid handoff replaces the old review token. `X-Uier-Active-Account` on the same-origin SSO response
also tells the bridge when a known active account lacks project access, or an explicit final sign-out
marker exists. In either case the old token is cleared before asking for project info. Reviewer-scope
changes use the existing cache clearing and keyed viewer tree so another account's comments and
drafts are not reused. The marker has its own signed purpose and authorizes no account.

A blocked/failed frame or missing cookie is not evidence of sign-out: preserve the authenticated
review-link fallback and its original token lifetime. No storage-access prompt or popup is opened.
Toolbar Sign out still disables automatic sign-in for this project/site until an explicit successful
review-link exchange. The app's account switch does not override that choice.
A guest on a project open to anyone with the link can start that exchange from Profile or Options
(**Sign in**, [the pill](pill-and-options.md#profile-and-options)); it uses the same review link as the notices.

`apps/web/e2e/account-switching.spec.ts` covers selection, loss of access and final sign-out on
foreground; `review-sso.spec.ts` keeps the blocked-cookie, origin and nonce boundary coverage.

App review links under another signed-in account/workspace now offer an explicit switch in the app before continuing to the review target. The existing active-account SSO companion is updated through the same browser-account switch; toolbar identity and blocked-frame behavior are unchanged.

The extension popup offers **Switch account** even for an unlisted site or an active review. Its
first-party consent window lists live signed-in browser accounts and their accessible matching
projects, with workspace names. Selection uses the existing cookie-bound account switch and reloads
the validated consent request; approval still checks the displayed active account. Only the exact
site origin is passed as a discovery hint. Cancelling preserves the extension's current sign-in;
successful approval retires its old credentials, proofs, private drafts and all active reviews.
The extension retains one account at a time, independently of later app account switches.
