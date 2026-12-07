# Integration foundation

## Linked pull request state

`lib/comments/pullRequestLinks.ts` recognizes GitHub.com `/pull/<number>`, GitLab
`/-/merge_requests/<number>` (including nested groups and self-managed HTTPS hosts/ports), and
`dev.azure.com` / `<org>.visualstudio.com` PR links in current messages and replies. It never infers
a repository from a bare `#472`. Self-managed GitLab MRs can also be attached through the same manual
link and MCP operation. They retain their origin and appear without a state: the server never fetches
their host or sends their repository paths to GitLab.com. The local monitor uses its authenticated
`glab` instead. Other unsupported URLs remain ordinary message links and never trigger a fetch.

`lib/integrations/pullRequests.ts` is a read path independent of the mirror worker and its sync toggles.
The app-session-only `GET /api/projects/<project>/comments/<thread>/pull-requests` accepts only
project/thread ids, validates them, resolves current membership and reloads the visible saved thread.
It uses `no-store`, rejects cross-site browser requests and does not allow CORS or review-token access.
It runs outside the server action queue so a slow provider never delays a reply. It checks source access before external calls and again before
returning. The DTO has canonical URLs and optional states only, never provider titles, bodies or tokens.
The UI lists all recognized links and reads at most twenty states per view, three concurrently.

Private GitHub reads require this project's current binding to the exact repository, the connecting admin,
an active installation with repository access and unrevoked user authorization. A separate installation
token requests only Metadata read and Pull requests read; issue writer tokens retain their existing
permissions. GitHub installations without the optional permission fall back to public reads or a plain link.
Azure DevOps reads require the bound organization and project, the current connecting admin and a connected
grant with `vso.code` (or its stronger code scopes). Ordinary connections request only work-item/profile access and offline access.
The explicit **Show pull request state** reconnect in integration settings requests optional code read;
its scope choice is bound to the OAuth state and token exchange. Grants keep their original scopes on
refresh. Missing or denied code consent leaves PRs as plain links and work-item sync available.
Cached private state is checked against current connection/installation authority before returning it.
Preview deployments cannot use these provider credentials.

Public GitHub and GitLab reads send no authorization. URLs are constructed on `api.github.com`,
`gitlab.com/api/v4`, or `dev.azure.com` for authorized Azure reads; no message URL or provider redirect is
followed. Calls time out after five seconds and JSON reads are bounded to 512 KiB. The local-only public
API override accepts loopback hosts for `e2e/support/pullRequestsStub.ts`.

`pullRequestCache.ts` stores only hashed identities, state, expiry and leases, with a one-day TTL. Public
cache scopes are per provider; private scopes include workspace, project, connection and revision (and
Azure grant generation). A conditional 30-second lease deduplicates cold reads across instances; concurrent
views wait up to ten seconds for the existing read with bounded, spaced cache checks. State
expires after five minutes; unavailable state after ten. Durable hourly budgets allow 40 unauthenticated
GitHub reads, 120 GitLab reads and 120 reads per connected provider bucket. A 429 or GitHub rate-limit 403
pauses its shared bucket for at least fifteen minutes, honoring later provider retry/reset headers (up to
one day). A failed read stays a plain link. There is no scheduled polling or provider write.

`pull-requests.api.spec.ts` covers parsing, mapping, caching, budgets, private GitHub authority, visibility,
redirects and failures. `azure-devops.api.spec.ts` covers the connected-project scope and old-grant refresh.
`pull-requests.spec.ts` covers the app's details, list and board on desktop and mobile.

## Synchronization

### Review sessions

The scheduled worker prepares integration signals for committed review releases before discovery.
The send route can start the same work after responding. Held review comments are excluded from
discovery, backfill, worker reads and linked copies. Normal thread activity continues after Send.

Review group ledgers use `<provider>-session-sync` in the same project partition as that provider's
thread ledgers. The connection and destination identity pin the selected delivery mode on the
first eligible send. A resume adds to that route. Each parent gets the usual lease, provider
authority checks, and uncertain-write recovery. Child ledgers retain their own copy IDs. Parent
updates recheck current child visibility and omit free text when the destination cannot see the
full review. Project deletion and transfer use the existing connection cleanup paths.

Slack puts child cards and enabled reply, status and file delivery under the same root timestamp.
The app tracks card timestamps separately for updates or deletion. Incoming Slack messages stay in
the grouped thread. GitHub links verified issues through the sub-issue endpoint, reading back a
relationship after an uncertain write. Linear sends the parent issue ID. Azure DevOps writes the
reverse hierarchy link on each child. Notion can populate a mapped rich text or select column.
The [review sessions design](../../../docs/design/review-sessions.md) describes provider acceptance.

`TwoWaySync` and its admin-only action save the independent, default-off `twoWaySync` connection
setting for GitHub, Linear, Azure DevOps and Notion. Notion requires a mapped Status/Select property.
`statusSync.ts` rotates a bounded accepted-ledger scan in the scheduled worker. Status-only delivery
shares the outbound lease and authority boundary; provider writes are prohibited. Recheck current
source/version, visibility, destination, toggle and admin before conditionally updating activity,
notifications and the source marker together. Pending uier edits win; polling never acknowledges
outbound progress or recreates external objects. An unchanged provider cursor skips its replacement.
Slack has no task-status sync.

`src/lib/integrations/` owns the shared outbox and delivery protocol described in
[`docs/integrations.md`](../../../docs/integrations.md). Every eligible non-public project mutation
records its source signal in the same write, including an unbound request snapshot; do not gate
that write on cached settings. Hard deletes use the conditional delete+tombstone batch. The
public showcase, private-only changes and no-ops are excluded. Ordinary DTOs/reads never
contain signals or tombstones.

Published [file proof threads](proof-review.md) use the same outbox and provider leases.
The proof projection contains the nonprivate discussion, ordinary status and a uier link
pinned to the original version. Providers receive no source credentials, guest identity,
media URLs, captured quotes or named decisions. The link always checks the viewer's own
access. Delivery, backfill and inbound updates recheck the current asset and published source
version. Going private clears managed copies. Retiring an asset makes it unavailable at
once and uses the deletion sweep to queue the existing thread tombstones and remote cleanup.
Project transfer and project deletion retire delivery with their existing disconnect
semantics. Copies already sent to a disconnected destination follow that provider's
retention rules.

Discovery is bounded and cursor-paged by indexed `syncKey`. Acknowledge only after every target
is durable and source/binding checks still pass. Each provider gets independent leases, attempts,
budgets and progress. Preserve uncertain creates for reconciliation, and run cleanup with no
feedback packet. Every external call checks current membership, binding, source and destination.
Never persist feedback bodies in integration ledgers or expose credentials in views/logs.

The registry resolves all five adapters lazily to avoid initialization cycles with shared authority
helpers. Settings rendering is database-only; provider option/schema requests require an explicit
admin action (Slack's Change channel is one: it opens the channel form and reads the channels; Change destination and
Change database read the lists and the saved destination's choices the same way).
OAuth return routes bypass the signed-out proxy so transient codes and states are
never echoed into a sign-in return URL. Provider credentials are production-only, configured
through the setup runbook. Off/disconnect must work even when credentials are unavailable.

GitHub organization approval returns (`setup_action=request`, no installation id) consume bound
state, recheck admin access and select the original workspace before opening `settings/integrations?github=pending#github`.
Invalid GitHub setup/callback returns open `/app/github/error` in the app shell with recovery and
organization approval guidance. Never carry unverified project ids, callback codes or state into
that destination. `github.api.spec.ts` and `github.spec.ts` cover pending approval and recovery.

`replySync` is a separate default-off opt-in for all five providers. `replies.ts` bounds native
comment reads and owns marked-copy reconciliation; `importReplies.ts` projects source-labelled,
read-only imports. Server-only `integrationSource` identifies the external target and must never
appear in DTOs. Do not map provider identities to members, infer deletion from list absence, or
blindly resend uncertain creates. Commit incoming status/replies together after the source,
toggle, binding, destination and admin checks; keep verification-state semantics intact.
Slack history needs an explicit optional-scope reconnect; Notion needs read/insert comment
capabilities. Scheduled Slack reply polling checks a persisted history cooldown before taking a
ledger lease. It leaves the next row at the cursor when the remaining budget cannot cover the
channel and history reads. The deferred adapter in the worker's registry forwards both checks.
The regular rate and authority checks still run before provider calls.
Slack reply polls checkpoint the ledger when the page cursor or original-check offset moves.
Reply imports and the shared lease still run when both values stay the same. A successful poll
with no incoming replies skips the source import checks because it has nothing to commit.

Slack replies also arrive through the Events API. `slack/events.ts` (route
`app/api/integrations/slack/events`) verifies Slack's `v0` signature over the raw body with
`SLACK_SIGNING_SECRET` and a five-minute replay window, answers the URL check and acknowledges every
other request at once; Slack retries after three seconds. `slackEventReply` keeps only replies,
edits and deletions in a thread and drops other channel messages before any read, storage or log.
`slack/threads.ts` stores identifier-only pointers from a root message to its ledger (written when a
reply-sync root is posted and refreshed by the poll, 120-day TTL); every use rechecks the ledger.
The import runs after the response as a status-only delivery with `pushedReplies`, so it keeps the
poll's lease, authority, visibility, reply-sync and channel checks without a history read. It first
sends a pending uier change and afterwards acknowledges its own sync mark, so the next reply is not
held back. The poll remains the fallback. `users:read` (optional, requested with reply access) names
new imports through `users.info`; a failed lookup never blocks the reply.

`immediate.ts` queues `deliverNow.ts` after a reply, a thread change or a deleted reply (`review/comments.ts`).
It updates only ledgers whose adapter reports an existing copy (`deliversAfterChange`, Slack today) and
uses the worker's discovery and delivery; new threads keep the worker's batching window. Like MCP
events it does nothing without `after()`, so API specs call `deliverThreadNow` and
`receiveSlackEvent` with an inline scheduler (`slack.api.spec.ts`). Keep normal notification permissions minimal. Native-copy cleanup also runs when
reply sync is off. The React settings serialize booleans, never grants or source provenance.

The shared API suites are
`integrationSignals.api.spec.ts`, `integrationCredentials.api.spec.ts` and `integrations.api.spec.ts`.
Credential-lease expiry assertions use the issued `lease.until`: acquisition advances the clock
while reading storage and checking authority, so the call's start time is not its issuance time.
Azure DevOps (`azure-devops/`) uses Microsoft Entra delegated OAuth with one grant per project
connection, so its work items are written as the connecting admin. It mirrors each thread into one work
item's text field rather than its Discussion, sets the mapped state only when the uier status changes,
and reconciles a lost create through WIQL and the copy's marker; see
[the Azure DevOps design](../../../docs/azure-devops-integration-plan.md). `azure-devops.api.spec.ts` and
`azure-devops.spec.ts` run against `e2e/support/azureDevOpsStub.ts`.
Provider tests and live acceptance are additional gates, not substitutes for shared isolation.

Manual thread pull requests use the same canonical parser and state read path as message links. The server validates URLs, limits manual links to twenty, checks current triage and thread access on every conditional write, and retains server-derived ownership for removal. Linking does not fetch the pasted URL.

Notion Kind select values use the saved feedback type label for custom kinds (commas become spaces,
as Notion refuses them in option names); built-in values retain their original lowercase names so
existing database options remain stable.
Slack notification titles also use the saved custom label, retaining the existing Feedback, Bug and
Suggested rewrite titles for built-in kinds in English. Built-in names are translated; saved custom
labels remain literal, bounded text.

Slack messages and buttons use the project's review/toolbar language, falling back to the workspace's
review language and then English. An explicit English project choice overrides the workspace. Personal
app/toolbar preferences and request headers do not change shared channel output. The same six app
catalogs translate roots, status/reply-count summaries, verification details and UTC dates, native
reply attribution/link labels, missing-author labels and connection tests. Names, environment values,
custom feedback labels, feedback and replies remain as written; Slack escaping and size budgets still apply.
Changing the language affects future delivery and updates existing managed roots and native reply
copies on their next eligible sync. It does not replay old summary notifications or create duplicate
messages. Reply copy hashes include the rendered translation while reconciliation markers remain stable.
`slack.api.spec.ts` covers all six languages, inheritance/fallback, literal user content, bounded output,
native-copy language changes and provider delivery. Listing language claims still require a deployed
version and hosted acceptance; local tests do not change Marketplace state.

The Slack card (`slack/message.ts`) is a heading, the reviewer's words and one line of details. The
heading is a rich text block: the type and thread number in bold, linked to the thread, then the
project name ("Bug #7 in Acme"). It is translated as one sentence (`{thread} in {project}`), so the
linked name sits where each language puts it. The details line gives Open or Done, the priority unless it is
Normal, the page path (cut at 60 characters) and the environment label, separated by middle dots;
the verification sentence keeps its own line. Reviewer text (the excerpt and the page path) stays in
`plain_text` objects with Slack's three entities. Slack documents no escaping for rich text
elements, so the heading holds only the admin's type and project labels and the number, with angle
brackets replaced by `‹` and `›`. Do not move reviewer text into rich text or `mrkdwn` before
checking in a real workspace that `<!channel>` and `<@U…>` stay inert there. The fallback `text`
repeats every line. A changed layout reaches an existing card the next time its thread changes
(`chat.update`, no notification).

A uier reply copied into the Slack thread (`slackReplyMessage`) is one `mrkdwn` text: 💬, the author
in bold and the translated "{author} via uier:", then every line of the reply as a quote (`>`, blank
lines too), then the "View in uier" link that carries the reconciliation marker. Slack shows the
app's messages under one name, so this keeps a reply apart from the card's files above it. The
author is one line and is bold only without an asterisk. Leading and trailing blank lines are
dropped and a reply without words has no quote. Slack has no code block inside a quote, so a
backtick-fenced block (uier's rule for its fences) stays unquoted between quoted lines, and a fence
the reply leaves open is closed at the end. Every other line already starts with `> `, and Slack's
three entities keep reviewer `<`, `>` and `&` literal, so reviewer text never becomes a mention,
a link or a quote of its own. Avatars are not used: uier's pictures are only for signed-in users and
Slack cannot load them. The copy hash covers the rendered text, so a layout change updates existing
copies on their next sync, as a language change does. How Slack draws this is an
[acceptance item](../../../docs/slack-integration-plan.md#6-choosing-the-channel-and-message-content).

`slack/files.ts` shares screenshots and recordings under that card when the connection's `files`
setting is on and its grant has `files:write` ([design](../../../docs/integrations.md#slack-files)).
It runs last in a delivery, after the message, summaries and replies, and returns a code instead of
failing them. Rules to keep: bytes are read through the connecting admin's access
(`getProjectScreenshot`, `commentRecordingBytes`) and only inside `context.operation`; the upload
address must pass `slackUploadUrl` (Slack's hosts, or the local stub); every file method is sent as
form fields; `share_file` and `delete_file` are repeatable because an unconfirmed share is deleted by
its known id first; a stale or orphaned copy is deleted even when the setting is off; cleanup deletes
files before messages. File names and titles are fixed words and the thread number, never reviewer
text; the title and an image's alt text use the project's review language as it is when the file is
sent, and a later language change does not rename files already in Slack. The reply reader and the
Events API import (`slack/events.ts`, which accepts `file_share` messages) skip these messages because
the bot user posted them. Delivery right after a change (`deliverNow.ts`) runs file sync too, inside
its 15 second budget: an upload cut short is non-definitive and the worker repeats it by file id.
`slack.api.spec.ts` covers the permission and setting, upload, replacement, cleanup, replies, a lost
share response, a refused file and a lost permission against `e2e/support/slackStub.ts`. Real Slack
behaviour that the stub only assumes is listed as acceptance items in
[the Slack plan](../../../docs/slack-integration-plan.md#6-choosing-the-channel-and-message-content).

Signed-in integration setup, status badges, capability descriptions, confirmation dialogs and results use the [app language](localization.md). Provider names, remote destination names, mapped fields and configuration snippets remain unchanged. Machine operation ids are never translated.

## Workspace projects from Notion

Workspace settings → Projects from Notion is a separate workspace-scoped OAuth connection using
Notion's existing client, encryption keys, callback, grant-refresh lease and rate gates. It requests
no additional capability or secret and never writes database content. Project feedback mirrors and
their grants/settings stay independent. Preview deployments cannot use either connection.
Settings rendering only reads storage; Load databases and Load fields explicitly read Notion.

An admin picks a shared database data source, one or more URL/text/multi-select address columns,
an optional title/text name column, and a Status/Select/text/checkbox completion column. They choose
the exact Done values (a checked checkbox means done). Save validates against the live source schema
and enables sync; Pause and Disconnect fence existing work and require no provider credentials.
The existing `Review notifications` worker polls this connection during its Notion turn, with a
bounded call/time budget, a conditional lease, durable page cursor and exponential retry delays.
Request timeouts round fractional worker deadlines down to integer milliseconds before creating abort signals.
A completed scan schedules the next one in five minutes; invalid schemas and inaccessible sources
retry without deleting or changing projects. Invalid/empty address rows are skipped independently.

Each row creates one invited project with all its normalized, deduplicated addresses. Name defaults
to its first site's host. Later scans update only the name, addresses and Active/Done state; a source
row returning to another status reopens its project. Renamed columns keep working through property
IDs. There is no inference of deletion from missing, archived or trashed rows. Credentials, connecting
admin, workspace, connection revision, lease and project version are checked before writes; workspace,
member, grant, connection, project and new receipt writes are conditionally committed together.

`notion/projects/` owns the importer. `notion-project-row` is an identifier-only receipt in the workspace
partition, keyed by the source/row hash. Its deterministic project code claim and atomic receipt/project
creation make lost writes and repeated pages idempotent. Receipts intentionally survive manual override,
project deletion and transfer, preventing recreation or reassignment. Transfer drops the management flag
in the target workspace. There is no feedback content in receipts, leases or cursors. Removing/demoting
the connecting admin stops credential use through the existing grant revocation checks.

New project codes use domain-separated HMAC-SHA256 through `keyedHash` under the existing app server
secret, so public workspace/row identifiers cannot predict them. Saved receipt codes remain authoritative
across secret rotation. No additional secret is configured.

`notion-projects.api.spec.ts` covers OAuth isolation, schema mappings, pagination/budgets, lost writes,
manual/disconnect races, retained feedback, transfer/deletion, refresh, rate limits and authority.
`notion-projects.spec.ts` covers admin setup, drafts, pause/disconnect, language and desktop/mobile access.
