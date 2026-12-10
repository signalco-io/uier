# Legal documents

`/legal/privacy-policy`, `/legal/terms-of-service`, `/legal/cookie-policy`,
`/legal/acceptable-use-policy` and `/legal/sla` describe what the site actually does: what the
comments API stores, the `__Host-uier_visitor` cookie and `X-Uier-Visitor` fallback, rate limits, BotID,
disabled analytics collection, where data
is stored and for how long. When you change any of that (a new cookie or storage key, a new
third party, a different retention), update the matching document and its effective date in the
same pull request. The token creation/revocation counter contains no token metadata and expires
90 days after its last update; creation audit receipts expire after 30 days. The SLA states that there are no service commitments; do not add uptime targets
or credits before they are decided. `e2e/legal.spec.ts` checks each document, the legal navigation
and the footer links. The short `/privacy` URL redirects to the canonical `/legal/privacy-policy`.

Public contact addresses come from `brand.contact`: privacy requests use privacy@uier.io and
general questions use contact@uier.io. Keep the displayed addresses and mailto links aligned with the brand constants.

The terms cover configured customer projects, invited/guest access and coding tools. Distinguish
public guest feedback from signed-in feedback private to its author and the uier team. Both uier
feedback projects use the 90-day thread TTL; customer project threads stay until deleted. Individual
message removal can preserve other replies; authorized whole-thread deletion removes the discussion.
Done and Archive do not erase data. Keep cleanup retries, seven-day backup copies and outside
recipients' retention explicit. Correcting these disclosures does not change product behavior.

Issue [#289](https://github.com/signalco-io/uier/issues/289) requires owner review of its final legal
wording before merge. Prepare the tested text for review; do not infer that passing checks approve it.
The privacy policy's 13 November 2026 update describes explicit screen recordings, browser-memory
drafts, private video storage, access and cleanup. Its changed wording needs the same owner review
before merge. Other policies retain their existing dates. The 19 November 2026 text also covers projects created
from the browser extension: what the request sends, the random request id the extension keeps in session storage
until sign-out or the end of the browser session, the identifier-only receipt kept for 30 days
(`PROJECT_RECEIPT_SECONDS`) that prevents a second project, the hourly count of these requests kept under the account
id for about an hour (`project-receipt-slot`, in the receipt's partition `project-receipt:<userId>`, so the one
counter that is not a keyed hash: the rate-limit section says so), the workspace marker (project id and time) kept
until 31 days after the request, both kept through deletion and transfer, and the project code that stays reserved
with the workspace id when a request stopped before its project existed and was never sent again. The owner approved
that paragraph's wording on 2026-11-19; change it with those constants, the slot record and the worker's attempt
records, and with a new owner review. `legal.spec.ts` guards the project/privacy distinction, identity fallback,
analytics status and erasure limitations.

The privacy policy's 14 November 2026 update also describes optional workspace Notion project imports
and the identifier-only associations retained to prevent recreation after manual override, deletion
or transfer. This wording remains subject to the owner review above before merge.

The cookie policy's 19 November 2026 update lists `uier-app`, the app's IndexedDB copy of the sidebar
([local shell cache](app-shell.md#local-shell-cache)): what it holds, that it never grants access and that signing out
removes it. Change that entry with the cache.

The privacy policy describes screenshot and recording uploads to Slack as currently unavailable.
The [provider publication record](../../../docs/integration-publication.md#slack-file-permission-16-november-2026)
records the outstanding permission and hosted verification. Reconcile this disclosure when the
capability goes live, including opt-in, where files are posted and when uier removes them.

The privacy policy and terms of service were updated on 19 November 2026 to describe self-service account deletion in Account →
General, workspace handoff, retention of contributed feedback and history, and the one email that
confirms the deletion to the account's address. The cookie policy's 20 November 2026 update adds that
deleting the account removes its `uier-app` copy, as signing out does. The existing owner review applies before merge.

The privacy policy's 19 November 2026 update describes the composer's screenshot thumbnail ([uier #476](https://uier.io/app/review/uier00000002?url=https%3A%2F%2Fuier.io%2F&comment=comment_MHq-BrZmONnqI7ugzvoOX)):
the comment box shows the automatic screenshot as a thumbnail that can be previewed, and removing it
(turning off Attach screenshot in browser extension 0.1.9 and earlier) omits only the automatic
screenshot; an image or recording the person attaches is still sent. This wording needs the same owner
review before merge.

The privacy and cookie policies were updated on 19 November 2026 for sign-in freshness: Google and
Microsoft may tell uier when the person last signed in there, that time stays in the session cookie,
and steps that need a recent sign-in use it. The existing owner review applies before merge.

The 25 November 2026 revision identifies Aleksandar Toplek as the individual operator in Croatia.
Keep the controller notice, terms and public contact addresses consistent if the operator changes.
The customer data processing agreement is part of the terms at
[/legal/terms-of-service#data-processing](https://uier.io/legal/terms-of-service#data-processing).
It covers hosted customer projects. The operator acts as controller for accounts, support, security
and uier’s own feedback. The sign-in form links the terms before authentication, and invitation
emails link the privacy policy in both formats.

Before putting this version into effect, confirm the publication date, notify existing workspace
admins and retain the terms version and the customer’s acceptance. For an organisation accepting
by email, retain its authorised representative’s confirmation with the workspace and version.
Verify the contracts, transfer arrangements and locations for each provider used in production.
Before changing a subprocessor, follow the advance notice and objection procedure in the agreement.

The 10 December 2026 privacy policy update identifies the
[scheduled Vercel worker](../../../docs/review-notifications.md#activity-and-delivery-contract-83-84-91)
in Dublin and the manual GitHub workflow. It describes the public hostname sent to the
[optional TLS checker](../../../packages/toolbar/docs/page-checks-security.md#tls-and-certificates)
and distinguishes browser-local composer drafts from comments and attachments saved to a
[review session](review-sessions.md) before Send review. Those comments follow project and
thread access rules. Outbound delivery waits for Send review. This wording needs owner review
before merge.

## Operating the agreement

The cookie inventory also covers parked accounts, the signed-out review marker, the List/Board
and collapsed-column preferences, and the guest access and verification cookies for file reviews.
The one-year last-used sign-in method only labels a button. The app sets it automatically.

Workspace admins can open the agreement and draft a versioned acceptance email from Workspace →
Settings. The representative fills in the customer's legal name and their name and role, then sends
the message. Opening a link or signing in as an ordinary member creates no acceptance record.
On receipt, verify the sender's authority and workspace, acknowledge the agreement, send the
applicable text and retain the exchange with a dated copy of that text. Use the same process
for existing customers when their agreement is required. Keep customer names, correspondence
and account-specific evidence in the operator's restricted records.

For each provider, record the product, account holder, applicable DPA and date, subprocessors,
processing and support locations, transfer mechanism and how changes are notified. Cover the
mailbox that receives role-address email as well as Cloudflare routing. Assess the applicable
transfer safeguards and any supplementary measures. Revise the public notice when the actual
arrangements change. Before an addition or replacement, notify affected admins individually,
track delivery and objections, and resolve objections or allow return and termination before
the provider receives the customer's data.

## Requests and incidents

- On receipt of a rights request, record the date, role, scope and response deadline. Use
  proportionate identity checks. Route customer-project requests promptly to the customer
  and assist it. For controller requests, reply within one month. Explain any permitted
  extension within the first month and record the reason. When refusing, explain why and
  identify the complaint and judicial remedies.
- For access, return or erasure, identify the relevant account, workspaces, threads, file
  versions, approval records, notification and integration records, mail and media. Verify
  authority and third-party rights before releasing an export. Deliver through a restricted
  channel. Record deletion jobs, retries, outside recipients and backup expiry. Apply outstanding
  erasures before making restored records accessible. See [privacy cleanup](privacy-cleanup.md)
  and [backup and restore](../../../docs/backups-and-restore.md).
- For a possible breach, contain the incident and record when the operator became aware,
  what happened, affected data and people, likely consequences, and measures taken. As
  processor, notify affected customers without undue delay and provide updates. As controller,
  notify the competent authority without undue delay and where feasible within 72 hours of
  awareness unless risk to people's rights and freedoms is unlikely. Explain any delay and
  supplement an incomplete first report. If high risk is likely, inform affected people in
  clear language without undue delay unless an Article 34 exception applies. Record the
  decision and its reasons for every personal data breach.
