# uier documentation

Start with the [project README](../README.md) to run uier locally or find the main packages.

## Development

- [Local development and testing](development.md): setup, ports, local MCP OAuth, test categories, focused implementation checks and PR verification.
- [Contributing](../CONTRIBUTING.md): workflow, code conventions and documentation ownership.
- [Agent guides](../AGENTS.md): package code maps and implementation rules.
- [uier monitor](uier-monitor.md): the agent skill that resolves a uier project's feedback end to end, its watcher token and this repository's notes for it.
- Feature notes for [apps/web](../apps/web/docs/README.md) and [packages/toolbar](../packages/toolbar/docs/README.md): one file per area, read the one for the area you change.
- [Brand guide](../packages/brand/BRAND.md), [live brand page](https://uier.io/brand) and [component catalog](https://uier.io/brand/components): voice, tokens, logo and every component in its states.
- [Public page inventory](public-page-inventory.md): canonical route intent, sources, publication gates, editorial ownership and review procedure.
- [Search rollout baseline](search-baseline-2026-11-15.md): available publication evidence, missing search data, manual 28-day review and activation/attribution limits.
- [GitHub presence](github-presence.md): repository details, social preview assets and the signalco company profile.

## Product and APIs

- [File and design proofing plan](design/file-design-proofing.md) covers file review, version comparison, existing fix verification and whole-version approval.
- The [review sessions plan](design/review-sessions.md) records the reviewed design for collecting comments, explicitly sending them together and resuming the same Slack thread or parent issue.
- [Filtering and ordering design](design/filtering/README.md): Notion/Linear research, app/toolbar guidelines, Cosmos-first architecture and costs, component contracts and delivery plan.
- [Loading states](design/loading-states/README.md): every loading state of the app, the toolbar and the extension, before and after, with the rules they follow and how to capture them again.
- [Toolbar guide](../packages/toolbar/README.md): embedding, modes and configuration.
- [Browser extension](browser-extension.md): the published desktop extension's design, security boundaries, local loading, receipts and public pages.
- [Extension releases](browser-extension-release.md): protected release/status CI, owner bootstrap and recovery.
- [Firefox releases](browser-extension-firefox-release.md): current submission status, native acceptance, publisher setup and recovery; [reviewer source](browser-extension-source.md) explains reproducible builds.
- [Extension listing](browser-extension-listing.md): prepared copy, artwork and disclosure worksheet.
- [Review workflow](review-workflow.md): the app, access, assignment, AI thread titles, screenshots, drafts, unread activity and environments.
- [Teams and access](teams-and-access.md): team grants, external reviewers, invitations, email domains, revocation, history, limits and rollback.
- [Project deletion](project-deletion.md): what deleting a project removes, in what order, what stays and how failed steps are retried.
- [Project transfer](project-transfer.md): moving a project to another workspace, what moves with it, what stays behind and how an interrupted move is retried.
- [Screenshot storage](screenshot-storage.md): private Azure Blob bytes, direct reads, migration and cleanup.
- [Screen recordings](recordings.md): capture, uploads, private playback, limits and cleanup.
- [API reference and toolbar delivery](api.md): review and public comments routes, limits, storage and bundle caching.
- [Google sign-in](google-sign-in.md): Sign in with Google, account linking rules, what is stored and creating the Google OAuth client.
- [Microsoft sign-in](microsoft-sign-in.md): Microsoft login, inbox confirmation, tenant identity and Entra app registration.
- [Coding tool access (MCP)](mcp.md): OAuth sign-in and consent, connected apps, access tokens, client setup, protocol revisions, tools, prompts, events (webhooks, push streams, polling) and retry contracts.
- [Public REST API](api.md#public-rest-api-for-custom-integrations) covers custom integration tokens, endpoints, pagination and write retries.
- [Coding agent plugins](agent-plugins.md): Claude Code and Codex marketplace installation, single-sourced skills and package validation.
- [Agent plugin submissions](agent-plugin-submissions.md): prepared OpenAI directory material and the Claude public-listing hold.
- [MCP OAuth plan](mcp-oauth-plan.md): the design record for coding tool sign-in, the decisions taken and where the implementation differs.
- [Feedback context](feedback-context.md): the shared export packet used by Copy issue and MCP.
- [Connected services](integrations.md): Notion pages, GitHub and Linear issues, Azure DevOps work items, Slack notifications and the shared delivery protocol.

## Operations

- [Directory tracker](directory-tracker.md) lists publication evidence, launch dates, listing resources and separate tasks for product and maker profiles.
- [Search discovery](search-discovery.md): search console proofs, IndexNow deployments, public guides and disabled analytics status.
- [Infrastructure and operations](operations.md): infrastructure setup, CI/CD, credentials, security disclosure, status checks and moderation.
- [CI credential rollout](ci-credential-rollout.md): staged least-privilege environments, build/deploy separation and production Cosmos DB identity access.
- [Live rewrite evaluation](rewrite-evaluation-2026-11-02.md): bounded Opus/Sonnet measurements, provisional quality screen and accounting limits.
- [Rewrite usage and costs](rewrite-costs.md): daily operational reports, versioned estimates, accounting limits and model evaluation evidence.
- [AI thread title costs](ai-title-costs.md): the Haiku request, price estimates, what bounds the calls, usage events and how to turn titles off.
- [Backups and restore](backups-and-restore.md): policy rollout gates, access, recovery procedure and drill evidence.
- [Cosmos query costs](cosmos-query-costs.md): operation inventory, bounded profiling, measured RU results and query/count contracts.
- [Review notifications](review-notifications.md): email delivery, retention, scheduler and production acceptance gates.
- [Integration setup](integration-setup.md): provider registration, production credentials, activation and manual acceptance tasks.
- [Integration activation](integration-activation.md): application ownership, deployment receipts and controlled live acceptance evidence.
- [Integration publication](integration-publication.md): public setup materials, directory drafts and provider review gates.
- [Integration operations](integration-operations.md): inspect stopped delivery and explicitly reconcile uncertain writes.
- [MVP launch verification](mvp-launch-verification.md): coverage, measurements and outstanding hosted/device checks.
- [Pinned toolbar bundles](operations.md#pinned-toolbar-bundles): retention, API compatibility and rollback builds.

## Integration plans

These plans record the design for outbound integrations. Each records scope,
authorization, delivery and recovery rules, privacy limits, validation and release gates.

- [Notion](notion-integration-plan.md), including the shared provider architecture.
- [GitHub](github-integration-plan.md), for a one-way issue mirror.
- [Linear](linear-integration-plan.md), for a one-way issue mirror.
- [Azure DevOps](azure-devops-integration-plan.md), for a one-way Azure Boards work item mirror.
- [Slack notifications](slack-integration-plan.md), for project updates in a channel.

The shared connection, discovery, delivery and external-link contracts are defined in the
[Notion expansion model](notion-integration-plan.md#21-expansion-to-other-services).

The adapters and project settings are implemented. Availability still requires provider registration,
production credentials and provider-specific approval. The [implemented contract](integrations.md)
records behavior and limits; the plans retain their original phases and proposed acceptance gates.
