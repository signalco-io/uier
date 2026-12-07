# Project mode

A site's toolbar with `data-uier-project` runs in project mode: the project decides who may review and what
they may do. The rules for its notices and gate failures are in [the toolbar guide](../AGENTS.md#rules); the
active account is in [active account and review sign-in](account-switching.md).

## The gate

`project/ProjectGate.tsx` and `project/projectSession.ts`: who the reviewer is and what the project allows
(comments, or a notice with Exit review: sign in, comments off). The review token, the guest name and the visitor
id are kept in the reviewed site's `localStorage`.

## Silent member sign-in

`project/backgroundSession.ts` signs a member in silently through `/review-session`:

- exact frame, origin and nonce checks;
- a three-second attempt shared by startup and the gate on the page;
- no popups or storage-access prompts.

The sign-out opt-out and Exit review in this tab take precedence. After a bridge POST returns 403,
the frame pauses passive POSTs for 60 seconds in the same tab, site, API and project when there is
no saved review token. Review links, foreground identity checks and checks with a saved token run
immediately. A 204 response or a network failure keeps the usual retry behavior on later pages.

Only authorized members auto-open the toolbar without a review link. The loader's authorized project
info can initialize the gate once within ten seconds, in memory on the same page, with the same API,
project and review token. The member response includes the account's language and draft scope.
The gate still waits for the selected language and fetches fresh info for review-code exchanges,
identity changes, foreground refreshes and invalidations.

## Installation check

`project/installationCheck.ts` is the explicit `uier-check` nonce flow behind the install page
([installation](../../../apps/web/docs/onboarding.md)). It reports the public configuration and status, within a
bounded lifetime, with browser CSP evidence and the read API and verification proof. It never posts a test
comment or sends tokens in a diagnostic report.

## Paired design review

A member arriving with an authorized `uier-design` link sees the comparison
controls and **Report discrepancy**. The shipped embed and extension use the same
project review API and ordinary point-mode composer. The pair applies only on
its authorized page and origin. A new linked draft keeps its pairing across
resumes; a revoked pairing cannot be posted. The comparison puts only the
app-origin reference in a frame and leaves the staging site top-level. A
member's direct link can open the private reference beside the page if frame
loading is blocked.
