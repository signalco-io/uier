# Review email notifications

Project creators and workspace admins receive new top-level feedback by default, while they
retain access to it. Members automatically follow threads they
post in; any authorized member can follow or unfollow a thread explicitly. Replies and
resolve/reopen/In progress activity go to followers. A project mute stops all its notification emails
for that member, including targeted activity. The actor never receives their own activity.
The toolbar and app expose follow/unfollow and project mute/unmute (in the app: the project's Notifications
settings and Account → Notifications, which lists every project).

Sending a review session creates one digest for each eligible recipient. Comments and discussion
held in the session create no email until Send. Each resume has its own digest for the new
comments. Delivery checks current access, mute, follow preferences and whether each comment was
already read. The digest receipt and email operation ID survive worker retries.
[Review sessions](review-workflow.md#review-sessions)

Guests can still comment using just a name. After posting, a separate **Email me replies**
control requests an address. A confirmation email expires in 24 hours and requires an explicit
button click; opening the link does not subscribe. Confirmation follows only that thread and
only future activity. Subscription does not create an account or grant project access.
Verification requests are limited to five per address and guest per hour, and twenty per IP
bucket per hour. Unsubscribe removes the address from the guest subscription immediately. Signing out clears the browser
identity but does not unsubscribe an already verified address; use its email unsubscribe link.

## Activity and delivery contract (#83, #84, #91)

- `DbComment.activity.sequence` is the monotonic thread cursor owned by #83. The authorized
  `getReadSequence(domain, actorAuthorId, threadId)` service is the only seen cursor used for email.
- `notificationEvents` contains `{sequence, actorId, kind, at, recipients?, agent?, itemId?, assigneeId?}` metadata, without
  message text or images. `itemId` identifies the comment/reply/mention item; `assigneeId` records
  the new assignee account id (explicit `null` for unassignment). `agent` retains connector
  attribution. Older events can omit these fields. It is written atomically with the comment mutation and shared activity
  sequence; `notificationPending` requests durable discovery. Safe submission retries commit the
  same event and activity cursor with the idempotency receipt, so a lost response cannot duplicate
  an event. Legacy activity is not replayed.
- Kinds are `comment`, `reply`, `resolved`, `reopened`, plus `mention` and `assignment` for #91,
  the fix check's `verification-*` kinds, `progress-started` / `progress-stopped` (a thread moved
  to In progress or back to Open, [In progress](review-workflow.md#in-progress)) and `agent` (an AI
  agent starts, changes or stops working under the assignee: `assigneeId` is that assignee,
  `assigneeAgent` its kind, model and session id, or `null`). Like resolve and reopen, the two
  progress kinds go to followers; the digest line is "moved #12 (/path) to In progress" or
  "moved #12 (/path) back to Open". `agent` events are thread activity and MCP events only:
  `eligibleEvents` never emails them.
- [MCP events](mcp.md#events-webhooks-streams-and-polling), delivered by webhook, over a push stream or polled, read the same
  events after the write (they add no write path); a change to an event's fields or kinds changes
  those payloads too.
  Targeted events may include server-validated `user:<userId>` recipients. Their producer must
  advance the shared activity cursor and append the event inside the same etag-protected write.
  An event never grants access. Explicit unfollow and project mute still apply to targeted events.
- Each actor/thread has one `notification-delivery` ledger in `notifications:<projectId>`, tracking
  `requestedThrough` and `processedThrough`, an optimistic lease, the current provider operation,
  retries and a bounded failure code. Discovery writes ledgers before clearing the pending flag;
  concurrent activity leaves the flag set for a later run.

The digest window starts at the first eligible unread event and lasts five minutes. Activity in
that window is delivered together, with a direct link to the thread on its original authorized
page, retaining the shared approved query/hash state. Later activity forms the next digest.
The production `review-notifications` Vercel Schedule requests a private worker invocation every
five minutes (`*/5 * * * *`, UTC, one-minute jitter). Schedules is currently a Vercel beta;
five minutes remains a batching window rather than a delivery guarantee. The private function
has only the `schedule/v1beta` trigger and no public URL. It needs no public cron route,
`CRON_SECRET`, GitHub Actions token or new deployment credential.

The credential-free build packages the function and static schedule in the Build Output API
artifact, before the existing archive validation and deployment. This repository deploys prebuilt
output; adding a schedule only to `apps/web/vercel.json` would not install it. The private worker's
`.vc-config.json` explicitly sets `regions: ["dub1"]` (Dublin), close to Cosmos DB in Azure West Europe.
Preview build artifacts omit both the function and schedule. The existing production Vercel Cosmos identity
still accesses only `comments` and `app`; it gains no preview or resource-management rights.
Production Blob operations use the app's existing server-side configuration. Production cleanup,
project deletion/transfer recovery, notifications, integration sync and MCP event delivery all run
through the private worker. This function inherits the project's production app environment,
including its existing integration and Blob credentials; it does not retain the old GitHub
worker's smaller allowlisted environment. Keeping that environment isolated as well would require
a separate Vercel project. No existing credential was copied to a new project or exposed to previews.

A durable Cosmos lease replaces GitHub's workflow concurrency lock. Native and manual runs share
it; a busy run defers to the next schedule. The function has an 800-second platform limit and the
runner stops starting phases at its 720-second deadline. The lease can be taken over only after
900 seconds, beyond the native function and manual job hard limits. An owner token and etag protect
release, so an old run cannot release a newer run's lease. Per-ledger leases, idempotency keys and
fresh recipient/provider authorization checks still protect individual operations.

The GitHub **Review notifications** workflow is manual-only for recovery and preview/legacy
maintenance. Preview Cosmos TTL remains seven days, but preview Blob orphan cleanup now requires
an operator to run this workflow; it is no longer automatic. Moving that maintenance into the
production function would require preview rights there, so the migration deliberately keeps it
under the separate privileged worker identity. See [manual maintenance and recovery](#manual-maintenance-and-recovery).

### Schedule investigation, 15 November 2026

The [read-only receipt](evidence/worker-schedule-2026-11-15.json) covers all 91 retained
`schedule` runs between 25 October 14:58:55 and 15 November 09:58:24 UTC. Run creation gaps
had a median of 349.6 minutes and a maximum of 630.73 minutes. At inspection the workflow was
active, repository Actions were enabled, and `main` was the default branch. Every recorded run's
`run_started_at` equalled its `created_at`; the latest three builds started three seconds after
job creation and their delivery jobs five seconds after creation. Successful runs had a median
duration of 2.03 minutes and maximum of 7.43 minutes. The most recent worker successfully
processed 44 notification ledgers and discovered 44 integration source changes, deferring 31.

The multi-hour gaps are in **retained run creation records**. The inspected runner and environment
waits and worker durations do not explain those gaps. The current active/enabled settings do not
establish that they were unchanged throughout the historical window.
There were older worker failures and one recent cancelled delivery job; those need their own
run-level diagnosis and do not account for the missing schedule-triggered run records.
GitHub's API does not disclose why individual scheduled events were omitted or delayed.
[GitHub documents delayed and dropped schedule events under load](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).
Do not report a specific provider incident or account throttle without evidence from GitHub.

An initial off-peak cron adjustment was considered as a limited mitigation. Before merge, the
owner chose to migrate production scheduling to Vercel instead. The GitHub schedule is removed;
the historical creation gaps can still be inspected separately from job start times:

```bash
gh api 'repos/signalco-io/uier/actions/workflows/notifications.yml'
gh api 'repos/signalco-io/uier/actions/workflows/notifications.yml/runs?event=schedule&per_page=100' \
  --jq '.workflow_runs[] | {id, created_at, run_started_at, updated_at, conclusion}'
```

The receipt can support a GitHub support escalation, but it is not evidence of a specific
provider incident or account throttle. No GitHub dispatch credential or Azure permission change
is needed for the Vercel migration. After deployment, verify the production schedule target,
cadence and recent execution records in Vercel. Read `functionRegion` from Vercel's function
invocation logs for actual compute placement, and check worker logs for successful data access and
completed phases. Measure execution duration separately from scheduled-to-start delay, which
includes schedule jitter.

### Manual maintenance and recovery

`workflow_dispatch` remains available for an authorized operator. It processes real pending
production work and privileged preview maintenance unless `verify_only=true`; use
`integrations_only=true` for email-free recovery. The credential-free build job packages the
worker and traced dependencies, then a separate `production-worker` job downloads that exact
artifact, signs in with Azure OIDC and loads only `UIER_WORKER_SETTINGS`. The delivery job has a
13-minute hard timeout so it cannot outlive the 15-minute shared lease. It has no checkout,
Vercel CLI, deployment token, full-environment download, Cosmos account key or screenshot storage key.

`production-worker` allows only `main`, with no reviewers or wait timer. Its distinct OIDC subject
prevents the worker token from matching the deployment app's `production` subject. The dedicated
**uier GitHub Worker** app has Cosmos DB Built-in Data Contributor on `comments`, `app` and
`comments-preview`, and the custom `uier worker screenshot data` role on `screenshots` and
`screenshots-preview` (container read, blob read/write/delete; no container management). Preview
comments/images are needed for the existing migration and cleanup pass; `app-preview` is excluded.
It has no resource-management, state, Key Vault or provider-key-read role.

The settings map contains the deployed Cosmos/Blob endpoints, the existing comments signing secret,
ACS connection/sender settings and only the integration credentials and encryption keys the worker
uses. Sign-in-only credentials, staff settings, endpoint overrides, account keys and deployment tokens
are rejected by `scripts/worker-settings.mjs`. Every value except the `SLACK_DISTRIBUTION_APPROVED`
release gate is masked before it enters the environment; multiline workflow-command characters are
escaped. The gate must be `"0"` or `"1"` and is not a secret: masking `1` hid every 1 in the run log,
including exit codes, counts and the delivery ids needed for recovery. `run-notifications.mjs` accepts no dotenv file.
The worker uses `AzureCliCredential` from its OIDC login; deployed app requests retain Vercel federation.

After changing provider credentials, encryption keys, mail settings or endpoints, an authorized
operator refreshes the allowlisted snapshot from deployed Pulumi inputs, without writing a secret file:

```bash
pnpm -C infra exec node scripts/configure-worker.mjs
```

This command verifies the uier Azure tenant/subscription, decrypts state in memory, validates the map
and sends it to the fixed GitHub environment on stdin. It prints only the setting count. Refresh before
retiring an old encryption key; retain previous keys until stored ciphertext no longer needs them.
Absent mail settings skip email without spending delivery failure budgets; cleanup and integrations
continue, and the run fails as before.

Every run first probes missing Cosmos documents and lists Blob metadata to validate the worker's data
scopes before writes. A manual `verify_only=true` run stops there: no email, integration processing,
migration or cleanup. `integrations_only=true` retains the existing email-free processing mode.
See the [credential rollout](ci-credential-rollout.md#stage-3-separate-builds-and-remove-the-worker-environment-pull)
for activation evidence and credential retirement.

Before each attempt, the worker reloads current project access, membership, private-thread
visibility, subscription, mute and read cursor. Removed members, disabled projects, guests on
invited-only projects, hidden/deleted threads and already-read activity are suppressed.
Bulk Mark all as read uses the same per-thread read cursors, so queued deliveries suppress events
at or below each successful cursor. Failed writes and replies newer than the rendered list retain
their eligibility; bulk acknowledgement needs no new notification storage.

Emails name the actor, action and page for each eligible event. A mention says "mentioned you";
assignment says "assigned #N to you" or "unassigned you from #N", without naming other recipients.
Guests are explicitly labeled as guests; removed members become "Former member" and missing
guest names become "Guest". Connector actions include "via <connector>"; a comment, reply or mention
an AI agent wrote through MCP names the agent instead ("Ana via Claude replied on #12"). A digest shows at most ten
event lines, then "and N more". Multiple-event subjects summarize counts, rather than listing names.
Subjects include the project, thread number (when present) and pathname, without query/hash state.
Each name, connector label, project name and pathname used in a subject/body action line is limited
to 60 Unicode code points (below `MAX_NAME_LENGTH`, 80), with an ellipsis included in that limit.
Control/format/line separator characters become spaces and whitespace collapses. Untrusted names
and paths are plain text, never generated links; `layoutEmail` HTML-escapes them.

Comment text stays out of digests by default. **Include comment excerpts**, in project settings
under Notifications → **Email content**, is off for new and older projects. Only workspace admins see and
save it (the server action calls `adminProject`); while it is on, commenters read that their emails include
excerpts. Enabling it sends excerpts
to every recipient, verified guests included. With it on, a comment/reply/mention event with an
`itemId` may include up to 160 Unicode code points of that item's current plain text. Excerpts
never appear in subjects. Deleted items, older events without an item id, status and assignment
events have no excerpt. Quoted page text, screenshots and reproduction details never enter a digest.
Before a new attempt's first provider request, the worker reloads the project, recipient eligibility
and items and rebuilds the message, honoring settings changes, edits and deletions during preparation.
An attempt retained from a previous run keeps its exact message for provider repeatability. Opening a link still requires the recipient's normal authorized toolbar/app identity.
A guest must use the browser/site identity they commented with to see their private thread.

## Retry and failure evidence

All work is awaited by the scheduled process. Cosmos retains queued work across deployments and
worker restarts. A deterministic actor/thread ledger, shared event cursors and an optimistic lease
prevent concurrent workers or repeated discovery from delivering an activity twice. Before sending,
the ledger stores the exact message, ACS operation UUID and first-send timestamp. Retries query that
operation first, using the ACS status endpoint. Repeated initial requests use the same UUID and
repeatability headers; confirmed provider failures may start another operation with exponential
backoff (up to one hour, eight failures).

ACS repeatability lasts five minutes. If an interrupted initial send has no observable operation
after that window, its outcome is ambiguous. The ledger stops for review instead of starting an
unrelated operation that could duplicate mail. Failed or ambiguous ledgers retain their operation
and failure class. Every run counts them and names up to 20 in a "Notification delivery needs
review" warning with the delivery id, status and failure class. A run fails when one of its own
attempts failed, was rejected or became ambiguous. A ledger that is already waiting for review does
not fail later runs: that kept the workflow red for a week after delivery had recovered and hid
whether email was being sent. Logs identify only the delivery id and bounded failure code, without
recipients or message content. ACS acceptance is not proof of
inbox delivery. The authenticated delivery-report receiver below processes provider reports once its subscription is deployed.

Provider references: [ACS repeatable requests](https://learn.microsoft.com/en-us/rest/api/communication/repeatable-requests)
and [email operation status](https://learn.microsoft.com/en-us/rest/api/communication/email/email/get-send-result?view=rest-communication-email-2025-09-01).

After correcting a delivery configuration error, run the workflow manually with `retry_delivery`
set to the id from the run's review warning. A confirmed failure gets another bounded retry cycle;
a retry rechecks access and read state, so activity the recipient has since read is suppressed
rather than sent. A failed ledger that kept its prepared attempt is retried as that same operation:
if ACS has no record of it after the five-minute repeatability window, it becomes ambiguous instead
of sending. An ambiguous operation retains its original id and only reconciles with ACS; it never starts an
unrelated send. Check the provider's operation evidence before considering any manual data repair.

Unsubscribe/manage links are purpose-signed capabilities that cannot sign in or read comments.
GET is read-only; changes require a POST action. Digest headers additionally point to the cookie-free `/api/notifications/unsubscribe?token=...` endpoint. A form POST containing only `List-Unsubscribe=One-Click` applies thread unsubscribe or project mute with no redirect. Repeated POSTs succeed; expired, superseded and confirmation tokens cannot unsubscribe. Member digests link to thread unsubscribe when
there is an explicit subscription, otherwise to project mute. Manage links expire after a year;
the toolbar/app always offers current controls. Changing a subscription invalidates older links.

Pending guest addresses expire after 24 hours. Verified subscriptions and preferences persist until
revoked; unsubscribe deletes the guest address. Event metadata and delivery evidence remain with
the project until removed; event metadata never duplicates comment content. With excerpts enabled,
the persisted `attempt.message` contains comment text. A failed/interrupted or ambiguous attempt
that retains a message keeps that excerpt until reconciliation, successful acceptance, suppression
or explicit removal of the ledger/project; there is no automatic expiry. Editing/deleting an item
or disabling excerpts does not rewrite a prior-run attempt. Confirmed provider rejection clears
the attempt, so a later fresh attempt uses current settings/content. Failed or uncertain provider
attempts can retain the addressed pending email until reconciled; unsubscribe still prevents further sends. Preview/local deployments follow
the existing no-mail model and expose verification links for testing; the scheduled worker runs
only against production.

## Validation

`notifications.api.spec.ts` exercises the production services with isolated local stores and a
controlled transport: owner and participant delivery, verification, batching, shared read-cursor
suppression, unsubscribe/mute, private/revoked access, provider failure, interrupted-send recovery
and duplicate/concurrent discovery. Browser coverage checks the optional guest flow, explicit
confirmation, member controls, light/dark UI and accessibility.


## Email reports and address suppression (#132)

`POST /api/email/reports` requires the secret `x-uier-email-report-secret` header, the exact
`aeg-subscription-name`, and the configured ACS resource `topic` (case-insensitive Azure resource id) for reports.
The per-subscription secret and exact event-subscription name bind validation to the expected
subscriber; validation topic metadata is not used as identity. Other event-subscription names and
missing credentials remain rejected. Delivery reports additionally require the exact ACS topic.
All three are configured for production only by Pulumi. `acsEmailReports` delivers only report
events with that secret static header, one event per batch, retrying up to 30 times / 24 hours. Validation accepts only a single
`Microsoft.EventGrid.SubscriptionValidationEvent` from that subscription/topic and echoes its
code; it never follows the supplied validation URL. Notifications accept only the ACS delivery
report event type, at most 100 reports / 256 KiB. Failed storage writes return 503 so Event Grid
retries; success returns 200 without a body. No raw report, recipient, status message or content
is logged or retained.

`Bounced` and `Suppressed` create an `email-suppression` document in
`email-reports:<sha256(trim(lowercase(address)))>`, with only the hash and one of those two reasons
besides its document keys/type. Digests check this store again at the send boundary and mark their
ledger `suppressed` / `address_suppressed`. Failed reads use the existing bounded exponential
backoff instead of sending. Only the admin invitation action reveals the generic bounced-address
notice; no date or workspace is disclosed. It refuses the invitation before creating its token.
Sign-in and optional guest confirmation requests keep their existing rate limits and responses;
completed mailbox proof clears uier's suppression. ACS's temporary suppression is independent.

Hashed event-id receipts (30-day TTL, longer than Event Grid's delivery retry window) survive
clearing a suppression, so duplicate old reports do not suppress it again. Receipts also retain
a SHA-256 operation-id hash for production correlation without retaining the report payload.
The first suppression and receipt commit in one Cosmos transaction. Existing suppressions need
no update; a later distinct report may suppress the address again.

`Failed`, `Quarantined` and `FilteredSpam` never suppress an address. Operation matching is guarded
by production-only `UIER_EMAIL_REPORT_MATCH_OPERATIONS=1`, added after the live correlation check
recorded below. When enabled, a report updates only `lastCode` to
`ACSReport_<status>` on a ledger whose current `lastOperationId` equals `messageId`. Unknown ids
are acknowledged without creating a ledger. A report does not trigger a fresh send. Enabling the
gate requires a separate reviewed Pulumi environment-variable change; local tests explicitly
exercise the enabled behavior. Earlier acknowledged reports are not replayed automatically.

Every digest persists `List-Unsubscribe: <https://uier.io/api/notifications/unsubscribe?token=...>`
and `List-Unsubscribe-Post: List-Unsubscribe=One-Click` in `attempt.message.headers` before ACS.
Retries retain that exact message. Sign-in, invitations and guest confirmation omit both headers.
Engagement tracking stays disabled. Sending the headers does not prove that a mailbox offers
one-click: [RFC 8058](https://www.rfc-editor.org/rfc/rfc8058.html) requires both to be covered by a
valid DKIM signature. [The September 2026 ACS report](https://learn.microsoft.com/en-us/answers/questions/5996924/acs-email-dkim-signature-does-not-cover-list-unsub)
observed ACS omitting these from `h=`. Our own received production digest confirms the same
limitation; see the [verification receipt](#production-digest-verification).

### Staged rollout and live evidence

The owner selected `notify.uier.io` and display name `uier` for transactional mail on 29 October 2026.
The earlier requirement for all five Azure verification states is superseded: Azure rejects its
DMARC verification type, so the cutover requires four Azure verifications plus authoritative DMARC
DNS validation. The published rejection policy remains mandatory.

1. Prepare a protected `notify.uier.io` domain and five DNS records through CI, retaining the root
   domain, managed sender and existing communication-service/key configuration. No sender cutover
   is part of preparation. Authoritative preflight on 29 October found no existing subdomain policies.
2. Run **Verify email domain** on main after DNS deployment. Independently read Domain, SPF, DKIM
   and DKIM2 as Verified, and require a single full DMARC rejection policy at both Cloudflare
   authoritative servers. Do not request or wait for ACS's unsupported DMARC verification.
3. In the separately reviewed cutover, recheck the four states and authoritative DNS, configure ACS's
   default sender display name as `uier`, link the subdomain in place while retaining AzureManagedDomain,
   then set `UIER_EMAIL_SENDER` to `DoNotReply@notify.uier.io`. Reject replacement or key rotation.
4. With the recipient's permission, verify a real digest sent through the production worker.
   Independently match the report receipt's operation hash to the actual send operation before
   enabling `UIER_EMAIL_REPORT_MATCH_OPERATIONS=1`. Never infer correlation from local examples.
5. Inspect the received original message for display name `uier`, SPF/DKIM/DMARC pass, intact
   unsubscribe headers and whether DKIM h= covers them. Keep recipient/body/token/raw-header data
   out of committed evidence.

| Production gate | Evidence reviewed on 2 November 2026 |
| --- | --- |
| Existing report subscription/handshake | Confirmed Succeeded and HTTP 200 on 28 October; see receipt below |
| New subdomain DNS preflight | Both Cloudflare authorities returned no TXT/SPF, DKIM or DMARC at the new owners |
| notify.uier.io prepared and verified | #193 deployed; all four supported Azure states Verified in run 40864313704 |
| Authoritative transactional DMARC policy | Both authoritative servers serve the full rejection policy; verification workflow passed |
| Sender identity and in-place link | #196 deployed; ACS display name `uier`, notify domain linked, Vercel production sender `donotreply@notify.uier.io` |
| Real report receipt/message-id correlation | Confirmed against the received digest, production ledger and report receipt; production matching enabled by #274 and verified after deployment |
| Received-message authentication, display name and headers | SPF/DKIM/DMARC pass, display name `uier`, and both unsubscribe headers present |
| DKIM covers unsubscribe headers | No: ACS signs `from:to:cc:subject:date:messageid`, omitting both unsubscribe headers |

Through 30 October ACS accepted no digest: every scheduled attempt since the first production
ledger on 25 October failed, recent ones with `EmailNotConfiguredError`. `ACS_CONNECTION_STRING`
was a Sensitive Vercel variable, so the worker's download had the sender but no key. The variable
is now retrievable (`sensitive: false`; the key is unchanged), and a run without email settings no
longer spends delivery attempts. After that deploy, retry each ledger that reached eight failures
with `retry_delivery`.

That retry was not run. From 30 October 15:23 UTC scheduled runs logged no failed attempts, but two
ledgers had already reached eight failures during the outage and stayed `failed`:
`delivery_13ee92161ef39e0b7f2124bffd0a26a1abc262448eaa8357c9b8d9e4e9f6f521` (since 27 October) and
`delivery_e5008b5d92d2038652ca0de30c90c433e0352b5e055ad6aa4a3c86349c0089e4` (since 29 October). The
worker failed every run while any blocked ledger existed, so the workflow stayed red from 27 October
although email delivery had recovered. From 29 October, when the Slack gate was set to `1`, the
masked gate also printed every 1 in the log as `***`, including the exit code and parts of delivery
ids. Runs now name both ledgers as warnings and pass. Whether to retry them, which may send a
week-old digest of activity the recipient has not read yet, is an owner decision.

Local coverage includes `emailReports.api.spec.ts` (auth, expected handshake, duplicates, write
failure and unknown/matching operations), `notificationTransport.api.spec.ts` (ACS headers and
retry preservation), `notifications.api.spec.ts` (bounce, failed reads, one-click and invalid
capabilities), `users.spec.ts` (admin notice) and `app.spec.ts` (requested sign-in clears suppression).
The received-message, correlation and production matching gates are complete. The receipt below
records the independently verified deployment and its limits.

### Production digest verification

On 2 November 2026, the owner authorized verification against their connected inbox. An existing
digest received on 1 November at 00:40:11 UTC supplied the evidence; no new email or feedback was
created. It was sent during [notification run 41257678873](https://github.com/signalco-io/uier/actions/runs/41257678873).
That run also reported two blocked ledgers, so its overall failure does not mean this digest
failed, and this receipt does not claim the notification backlog is clear.

- Gmail's receiving `Authentication-Results` reports SPF, DKIM and DMARC pass for the direct
  `notify.uier.io` delivery. `From` has display name `uier` and sender `donotreply@notify.uier.io`.
- `List-Unsubscribe` contains one HTTPS URL at `https://uier.io/api/notifications/unsubscribe`
  with an opaque token. `List-Unsubscribe-Post` is exactly `List-Unsubscribe=One-Click`.
  The token, recipient, subject and body are excluded from this record.
- The passing ACS DKIM signature's `h=` is `from:to:cc:subject:date:messageid`. Neither unsubscribe
  header is signed. This confirms the known ACS limitation; RFC 8058 mailbox-provider one-click UI
  cannot be promised. The cookie-free POST endpoint remains available.
- A read-only production Cosmos query found one delivery ledger with the received message's
  request/operation id. A separate query in the recipient's hashed report partition found one
  report receipt, written at 00:41:34 UTC, whose `operationHash` equals SHA-256 of that same ledger
  `lastOperationId`: `6c29c8374c2446e38560ba019743393d394bade84a0d619d33c2a2ebc668077c`.
  This independently proves that the real report's `messageId` matches the send operation id.
  The receipt retains its 30-day TTL. At readback the ledger was inactive with zero failures.

Production configuration readback confirmed the matching flag was absent before this change.
[#274's reviewed preview](https://github.com/signalco-io/uier/pull/274#issuecomment-6565317893)
showed exactly one environment-variable creation and 104 unchanged resources. Its
[production deployment](https://github.com/signalco-io/uier/actions/runs/41360983038) succeeded
with the same resource counts and a successful web deployment.

Independent readback on 2 November confirmed `UIER_EMAIL_REPORT_MATCH_OPERATIONS=1`, scoped only
to production. Vercel's Ready production target for commit `9ac867a71e141aaaaea36a1dd041bb613da85712`
includes the canonical `uier.io` alias. A credential-free report POST still returns 401 with
`Cache-Control: no-store`. No old report was replayed, no synthetic provider event was sent,
and no infrastructure was applied locally. Validation passed workspace typecheck/build and the
default browser/API suite (535 passed, one skipped, no retries), plus infrastructure
typecheck/build and all 21 tests.


### Historical rollout evidence

The following records describe the earlier root-domain and five-state plan, before the owner
selected the transactional subdomain and revised verification gate on 29 October.

The first #163 deployment stopped before Vercel deployment because Azure's live 2026-03-18 custom
Domain response supplied Domain/SPF/DKIM/DKIM2 records but omitted DMARC (its state was `NotStarted`).
The repair keeps supplied records authoritative and uses the explicit owner policy
`_dmarc.uier.io TXT "v=DMARC1; p=reject"` when DMARC is absent. Authoritative DNS still had no DMARC
record before that repair. This follows [ACS sender authentication guidance](https://learn.microsoft.com/en-us/azure/communication-services/concepts/email/email-authentication-best-practice)
for rejection of unauthenticated mail; it does not invent an aggregate-report mailbox. All five
Azure verification states are still required before any sender cutover.


The main-only [verification run](https://github.com/signalco-io/uier/actions/runs/40742143767)
verified Domain, SPF, DKIM and DKIM2, then the documented 2026-03-18 `initiateVerification` request
for `DMARC` returned `InitiateVerificationFailed: Invalid verification type: DMARC`. Independent
Azure readback confirmed DMARC is still `NotStarted`. The public DMARC record exists, but it does
not satisfy the issue's Azure verification gate. Keep the guarded cutover PR unmerged until this
provider-side inconsistency is resolved; do not weaken the guard or manually change protected
infrastructure. The receiver deployment completed successfully in
[run 40741903769](https://github.com/signalco-io/uier/actions/runs/40741903769), and the public report
endpoint rejected a credential-free POST with 401. Production message-id/authentication/header
checks still require an authorized recipient and remain unverified.


The first subscription creation in [run 40743676944](https://github.com/signalco-io/uier/actions/runs/40743676944)
was rejected with 403. Vercel request evidence confirms the request reached the serverless receiver;
the expected subscription name is configured. The likely cause is the original topic check rejecting Event Grid's
[documented subscription-root validation topic](https://learn.microsoft.com/en-us/azure/event-grid/end-point-validation-event-grid-events-schema).
The receiver now accepts only its configured ACS topic or that topic's Azure subscription root for
validation, while reports continue to require the ACS topic. The secret and expected subscription
name remain mandatory. Rejections expose only bounded reason codes, never headers or report data.
Subscription provisioning is paused for this receiver deployment and must be re-enabled in a later
infrastructure PR after the fix is live. The Azure-managed sender remains unchanged.


A second subscription attempt in [run 40747762369](https://github.com/signalco-io/uier/actions/runs/40747762369)
still received 403 after the subscription-root compatibility change. The first topic hypothesis
was not sufficient. Firewall inspection found no custom configuration, bypasses or Attack Mode;
a local request with Azure's documented headers/body reached the handler and returned 401 for an
invalid credential. Validation now binds identity to the per-subscription secret and exact
`aeg-subscription-name`, as the official handshake guidance prescribes. Source topic metadata is
not an identity check for validation; delivery reports retain their strict ACS-topic check.
Bounded rejection logs make any further mismatch observable without retaining header values or
payloads. Provisioning is paused until this receiver revision deploys, then resumed through CI.


The guarded subscription attempt in [run 40754446941](https://github.com/signalco-io/uier/actions/runs/40754446941)
passed its authenticated validation-only readiness probe, then Azure's real callback reached the
deployed receiver and logged only `unexpected_subscription`. This rules out the prior topic and
WAF hypotheses for that attempt. The byte-sensitive name comparison conflicts with
[Azure's resource identity rules](https://learn.microsoft.com/en-us/azure/azure-resource-manager/management/resource-name-rules),
which require case-insensitive comparison and allow returned casing to differ. The receiver accepts
only the same name ignoring case, retains the per-subscription secret and strict report topic, and
logs only bounded missing/other-name or case-normalization codes. Raw headers are never logged.
Creation is paused until this receiver deploys, then resumed through a separate reviewed PR.
Actual callback name casing is not yet proven; independent provisioning readback remains required.


### Delivery-report provisioning receipt

On 28 October 2026, [#186](https://github.com/signalco-io/uier/pull/186) deployed the Azure resource-name
comparison repair before [#187](https://github.com/signalco-io/uier/pull/187) resumed subscription creation
through [CI run 40759280950](https://github.com/signalco-io/uier/actions/runs/40759280950). The preview
showed one subscription creation and 44 existing resources unchanged. Independent Azure readback
confirmed `uier-email-delivery` is `Succeeded`, with Event Grid schema, only
`Microsoft.Communication.EmailDeliveryReportReceived`, TLS 1.2, one event per batch, a secret static
`x-uier-email-report-secret` header, and 30 attempts / 1440 minutes retry retention.

Production request evidence at 20:01:04.863Z and 20:01:07.573Z recorded HTTP 200 for the uppercase-name
readiness request and Azure validation callback. Both logged only `normalized_subscription_case`,
confirming the callback name differed only in casing. No header values, validation codes, recipient
addresses, provider status messages or event bodies were logged. Credential-free POST still returned
401. No firewall bypass, secret rotation or local infrastructure apply was needed.

This completes subscription provisioning and its real validation handshake. It does not prove a
delivery report was processed for a real digest. No test email was sent. Production message-id
correlation, received-message SPF/DKIM/DMARC and intact unsubscribe headers, and DKIM header coverage
remain unverified. `UIER_EMAIL_REPORT_MATCH_OPERATIONS` stays unset.

At this earlier stage, the owner confirmed the five-state sender gate must remain intact. Azure
reported Domain, SPF, DKIM and DKIM2 as `Verified`, with DMARC `NotStarted` despite authoritative
`_dmarc.uier.io TXT "v=DMARC1; p=reject"`. The Azure-managed sender remained active and
[#178](https://github.com/signalco-io/uier/pull/178) was held unmerged. This hold was superseded by
the owner's 29 October subdomain and authoritative-DMARC decision above. Issue #132 remains open
for the received-message acceptance gates.


### Transactional subdomain preparation

On 29 October 2026, [#193](https://github.com/signalco-io/uier/pull/193) provisioned the protected
`notify.uier.io` domain and five DNS records through CI, with six creations and all 59 existing
resources unchanged. [Deployment 40863868454](https://github.com/signalco-io/uier/actions/runs/40863868454)
succeeded. Root-domain resources, the Azure-managed sender and the communication-service key remained.

[Verification 40864313704](https://github.com/signalco-io/uier/actions/runs/40864313704) succeeded.
Independent Azure readback confirmed Domain/SPF/DKIM/DKIM2 Verified and both `fromSenderDomain` and
`mailFromSenderDomain` equal `notify.uier.io`. Both Cloudflare authorities serve the supplied ownership
TXT, SPF, qualified DKIM owners and `_dmarc.notify.uier.io TXT "v=DMARC1; p=reject"`.
The unsupported Azure DMARC state remains NotStarted and is intentionally not a cutover gate.

#178 checks these conditions afresh before managing the existing default sender's display name as
`uier` and linking the new domain in place. The production sender variable also waits for that link,
so scheduled workers cannot observe the new sender address before Azure accepts the domain.
The default username stays DoNotReply; this adds no reply mailbox or new sender alias.
The application and digest transport share the same production sender configuration.

### Transactional sender activation

The first #178 apply stopped before changing the domain link or sender variable: Azure had already
created `/domains/notify.uier.io/senderUsernames/donotreply`, which Pulumi refused to create again.
[#196](https://github.com/signalco-io/uier/pull/196) imported that exact default sender, then updated
its display name in place. [Deployment 40866577521](https://github.com/signalco-io/uier/actions/runs/40866577521)
succeeded with one import, three updates and 63 resources unchanged, followed by a successful web
deployment. The updates were the default sender metadata, the existing communication service's
domain links and the production sender variable. The temporary import option is now removed;
the adopted sender remains protected and managed by Pulumi.

Independent readback on 29 October confirmed:

- ACS default sender username `DoNotReply` and display name `uier`.
- `notify.uier.io` Succeeded, Domain/SPF/DKIM/DKIM2 Verified, and both From and MailFrom domains
  `notify.uier.io`. Azure's unsupported DMARC state remains NotStarted.
- Both configured Cloudflare authorities pass the full DMARC rejection-policy check.
- The existing communication service links both AzureManagedDomain and `notify.uier.io`.
- Vercel production `UIER_EMAIL_SENDER=donotreply@notify.uier.io`, with operation matching disabled.
- The canonical production deployment is Ready; credential-free report POST returns 401 with
  `Cache-Control: no-store`.

No test message was sent during sender activation. The later
[production digest verification](#production-digest-verification) completed the received-message,
report correlation and unsubscribe-header checks independently of configuration and deployment.

## Retention and deletion

Whole-thread deletion shares `comments/cleanup.ts` across app, public and review APIs: it removes
thread subscriptions (including guest email addresses), delivery ledgers and per-reviewer read
cursors. Identifier-only cleanup intents retry failed cleanup through the scheduled worker without expiry
until success, then remain for one day to catch in-flight writes. Thread-scoped records expire no later than a thread with a finite TTL.
Caught-up accepted/suppressed ledgers expire after 30 days. Active work, failed and ambiguous
ledgers have no shorter expiry than their thread; manual recovery remains required for blocked sends.
Discovery records `notificationDiscoveredThrough` on the thread after every recipient ledger is
durable, so a recreated expired ledger starts after already-discovered events. Worker blocked
counts use exact server aggregates for inactive failed/ambiguous ledgers. Active delivery
selection loads only due candidates; the reported checked count is that due selection, with
lease/access checks repeated before dispatch. See [Cosmos query costs](cosmos-query-costs.md)
for measurements and the complete-list contract. The same schedule sweeps orphan screenshot
metadata in pages of 100 without fetching pixels, protecting writes younger than one hour and
concurrent replacements with etags.

The worker adopts the 30-day expiry for old completed ledgers in batches of at most 100 per
status per run, selecting only records without a TTL. It first saves their discovery floor on
the owning thread; a conflicting checkpoint defers expiry until a later run. Failed and
ambiguous ledgers are excluded from this adoption.

## Fix-check notifications

Verification adds `verification-requested`, `verification-confirmed`, `verification-rejected` and
`verification-canceled` event kinds to the same atomic activity outbox. Requests target the
requested reviewer; decisions target the requester and reviewer. Existing current access,
visibility, follow/unfollow, project mute, unread suppression and verified guest subscription
rules apply. An unverified guest address is never a delivery destination. No event is generated
for receipt replay or a no-op, and the acting person does not receive their own update.

The existing five-minute worker groups these events into digests. Wording distinguishes a fix
check, confirmation, needs-work decision and cancellation. Admin confirmations explicitly say
admin override. Queued work is not evidence of email receipt. Summaries and fix links are not
copied into notification events; delivery reads current authorized thread context.
