import { brand } from '@uier/brand';
import { KnownPages } from '../../../knownPages';
import type { WorkflowKind } from './WorkflowPicture';

const currentReview = { date: '2026-12-10', label: '10 December 2026' };
export const pricingReview = { date: '2026-12-17', label: '17 December 2026' };
export const overviewReview = { date: '2026-12-27', label: '27 December 2026' };
const markerReview = { date: '2026-12-27', label: '27 December 2026' };
const markerTeamMonthly = '$199';
const recordingGuide = `${brand.repository}/blob/main/docs/recordings.md`;
const demoReview = { date: '2026-12-17', label: '17 December 2026' };
const editingReview = { date: '2026-11-19', label: '19 November 2026' };
const proofingReview = { date: '2026-11-19', label: '19 November 2026' };
type Review = { date: string; label: string };
type Source = { label: string; url: string; reviewed?: Review };
export type Support = 'yes' | 'limited' | 'no' | 'unknown';
export type Fact = { support: Support; label: string; detail: string; source?: string; additionalSource?: Source };
export const dimensions = [
    { id: 'website', name: 'Comments on a live website' },
    { id: 'editing', name: 'Demonstrating CSS and text changes' },
    { id: 'context', name: 'Screenshot and browser context' },
    { id: 'recording', name: 'Screen and audio recording' },
    { id: 'replay', name: 'Session replay before a report' },
    { id: 'diagnostics', name: 'Console and network capture' },
    { id: 'assets', name: 'File and design proofing' },
    { id: 'confirmation', name: 'Reviewing a finished fix' },
    { id: 'approval', name: 'Approving a file version' },
    { id: 'research', name: 'Surveys and request voting' },
    { id: 'workflow', name: 'Organizing the work' },
    { id: 'mcp', name: 'MCP for coding tools' },
    { id: 'checks', name: 'Accessibility and SEO checks' }
] as const;
export type Dimension = typeof dimensions[number]['id'];
export type Product = {
    name: string;
    reviewed: Review;
    kind: WorkflowKind;
    focus: string;
    bestFor: string;
    facts: Record<Dimension, Fact>;
    setup: string;
    access: { label: 'Free' | 'Free trial'; detail: string; source?: Source };
    monthlyPlan: string;
    pricing: string;
    pricingUrl: string;
    integrations: string;
    integrationUrl: string;
    sources: Source[];
};

const fact = (support: Support, label: string, detail: string, source?: string): Fact => ({ support, label, detail, source });
const unverified = (source: string) => fact('unknown', 'Not verified', 'The sources checked do not establish support or absence.', source);

export const uierHtmlGuestReview = 'Guest review of HTML ZIP uploads is in preview.';
export const uierProofFormats = `Images, searchable PDFs, selected Figma frames, MP4, ProRes MOV and WebM video, uploaded EML, and interactive HTML from ZIP uploads. ${uierHtmlGuestReview}`;
export const uierProofSources = {
    viewer: `${brand.repository}/blob/main/apps/web/docs/proof-viewer.md`,
    formats: `${brand.repository}/blob/main/apps/web/docs/proof-api.md#format-settings-and-processing`,
    approvals: `${brand.repository}/blob/main/apps/web/docs/proof-api.md#version-approvals-and-review-record`
};

export const uier: Product = {
    name: brand.name, reviewed: currentReview, kind: 'review', focus: 'Live pages and file versions',
    bestFor: 'Preview changes on a live page and request a fix check. Collect feedback and named approvals on file versions.',
    facts: {
        website: fact('yes', 'Element, text, area and drawing', 'Review the actual page with anchored comments or draw a change on the page.', '/features/pinned-comments'),
        editing: fact('yes', 'On-page text and style previews', 'With Text rewrites available, propose replacement text, text and background colors, text size and weight, padding and corner radius on one eligible element. Switch between Original and Proposed on the page while the target matches. Copy the exact values from the thread for your team to implement in the site’s source.', '/features/pinned-comments#preview-a-change'),
        context: fact('limited', 'Screenshot and device details', 'Capture is attempted and can be omitted. Saved images can accompany original messages and replies; device details depend on browser support and are visible to project members.', '/features/screenshots'),
        recording: fact('yes', 'Short screen recordings', 'Attach a recording up to 60 seconds and 25 MiB. Browser capture needs permission and a secure context; upload MP4 or WebM when capture is unavailable. Built-in capture has no audio and ends on full-page navigation.', recordingGuide),
        replay: fact('no', 'Not supported', 'No timeline of what happened before a report.'),
        diagnostics: fact('no', 'Not supported', 'Browser details are captured; console logs and network requests are not.'),
        assets: fact('limited', 'Six format families, enabled per project', `${uierProofFormats} PDF previews are sanitized. Authorized reviewers can download the original separately. Play and seek video in the browser. ProRes MOV is converted for playback. HTML runs on an isolated host. Email is upload-only. Inbound SMTP is unavailable.`, uierProofSources.formats),
        research: fact('no', 'Not supported', 'No NPS or CSAT surveys, public voting board or product roadmap.'),
        workflow: fact('yes', 'Custom statuses and labels', 'Up to 30 workspace statuses, with project overrides, grouped under Open, In progress, Ready to verify and Done. Archive keeps the workflow status. Search covers the authorized project scope with paged results. Bulk actions affect at most 50 shown threads. No task due dates.', `${brand.repository}/blob/main/apps/web/docs/project-settings.md#custom-statuses`),
        confirmation: fact('limited', 'Named reviewer per thread', 'A project admin enables fix verification. A member can request a named reviewer’s check on one thread. Ordinary Done and admin overrides remain separate.', '/features/fix-verification'),
        approval: fact('yes', 'Named reviewers per version', 'Required reviewers each approve or request changes on the whole file version. Set an optional deadline for the round. Each new version starts with fresh decisions. Fix verification is a separate check on one thread.', uierProofSources.approvals),
        mcp: fact('yes', 'Read and approved actions', 'Coding tools can work with feedback. An agent cannot confirm a fix.', '/features/ai'),
        checks: {
            ...fact('limited', 'In-browser page checks', 'Accessibility and SEO checks on reviewed pages. You can also run a TLS and certificate check for eligible public hostnames. No site-wide scheduled crawler or compliance certification.', '/features/page-checks'),
            additionalSource: { label: 'TLS and certificate check scope', url: `${brand.repository}/blob/main/packages/toolbar/docs/page-checks-security.md#tls-and-certificates` }
        }
    },
    setup: 'Create a project and use the script, a review link or the desktop extension. Guest commenting depends on the project’s access settings. Test the chosen route on your site, including its login and content security policy.',
    access: {
        label: 'Free', detail: 'Feedback in customer projects stays until deleted. Guest commenting depends on your project settings.',
        source: { label: 'Feedback retention', url: '/security' }
    },
    monthlyPlan: brand.pricing,
    pricing: 'Reviewing a fix requires project opt-in. Enable the file formats you need in project settings.', pricingUrl: '/#pricing',
    integrations: 'Send shared feedback to GitHub, Linear, Notion or Slack. Hosted Azure DevOps delivery still needs verification. Connect Claude Code, Codex or Grok Build (formerly Cursor) through MCP, or use the project-scoped REST API for a custom integration.',
    integrationUrl: '/integrations',
    sources: [
        { label: 'uier review workflow and limits', url: `${brand.repository}/blob/main/docs/review-workflow.md` },
        { label: 'uier capture and device context', url: `${brand.repository}/blob/main/packages/toolbar/src/feedbackContext.ts` },
        { label: 'uier recording scope and limits', url: recordingGuide },
        { label: 'Custom statuses and labels', url: `${brand.repository}/blob/main/apps/web/docs/project-settings.md#custom-statuses` },
        { label: 'Paged project search and bulk selection', url: `${brand.repository}/blob/main/apps/web/docs/comments-inbox.md#paged-project-comments` },
        { label: 'Drawings and protected reply images', url: `${brand.repository}/blob/main/docs/feedback-context.md` },
        { label: 'TLS and certificate check scope', url: `${brand.repository}/blob/main/packages/toolbar/docs/page-checks-security.md#tls-and-certificates` },
        { label: 'uier features and pricing', url: '/#features' },
        { label: 'On-page text and style previews', url: '/features/pinned-comments#preview-a-change', reviewed: editingReview },
        { label: 'File viewer and version links', url: uierProofSources.viewer, reviewed: proofingReview },
        { label: 'File formats and project settings', url: uierProofSources.formats, reviewed: proofingReview },
        { label: 'Approval rounds and review records', url: uierProofSources.approvals, reviewed: proofingReview }
    ]
};

const bugherdSources = {
    features: 'https://bugherd.com/features', pricing: 'https://bugherd.com/pricing',
    video: 'https://bugherd.com/video-feedback-tool', board: 'https://bugherd.com/use-case/website-qa-tool',
    mcp: 'https://bugherd.com/feature/mcp', editing: 'https://bugherd.com/feature/suggest-text-edits',
    setup: 'https://support.bugherd.com/en/articles/11424313-get-feedback-from-clients-on-websites-and-files',
    versions: 'https://support.bugherd.com/en/articles/17594088-manage-design-versions',
    prototypes: 'https://support.bugherd.com/en/articles/18708047-create-and-share-prototypes-with-ai-agents-beta',
    versionRelease: 'https://updates.bugherd.com/release/v0F4U-introducing-design-versions',
    replayRelease: 'https://updates.bugherd.com/release/CbDGX-session-replays-console-logs-are-here',
    replay: 'https://support.bugherd.com/en/articles/18485901-session-replay',
    replayFeature: 'https://bugherd.com/feature/session-replay'
};
const bugherdStandardMonthly = '$50';
const bugherdPremiumMonthly = '$150';
const bugherdReplayLimits = 'BugHerd keeps replays for 30 days. Its help guide says up to 20 seconds per replay. Its feature page says up to 40 seconds before a report.';
export const bugherdCheckout = {
    title: 'BugHerd vs Ybug for a checkout failure',
    situation: 'Imagine three teammates reviewing two client sites. A client clicks “Place order” in a test shop. Nothing happens, but the next attempt works.',
    reviewed: { date: '2026-12-28', label: '28 December 2026' },
    questions: [
        {
            title: 'What did the client click?',
            plan: `BugHerd Standard covers five members and unlimited projects for ${bugherdStandardMonthly} a month. Automatic replay and console logs start on Premium at ${bugherdPremiumMonthly} a month for 25 members.`,
            evidence: `A replay can show the clicks before the report. ${bugherdReplayLimits} Network request capture remains unverified.`,
            sources: [
                { label: 'BugHerd plans', url: bugherdSources.pricing },
                { label: 'Replay help', url: bugherdSources.replay },
                { label: 'Replay features', url: bugherdSources.replayFeature }
            ]
        },
        {
            title: 'Did the order request fail?',
            plan: 'Ybug Basic covers three members and three projects for €13 a month with limited console logs. Network logs and video start on Startup at €29 a month for seven members and seven projects.',
            evidence: 'Enable logging in Ybug’s Chrome extension before loading the shop. A screenshot can then include the recent order request and its status code. Automatic visual replay remains unverified.',
            sources: [
                { label: 'Ybug plans', url: 'https://ybug.io/pricing' },
                { label: 'Extension logs', url: 'https://ybug.io/docs/extensions/logs' },
                { label: 'Extension video', url: 'https://ybug.io/docs/extensions/video' }
            ]
        }
    ],
    recording: 'If you can repeat the failure, Ybug’s Chrome extension on Startup can record up to a minute across pages in one tab. Its Edge and Firefox extensions only take screenshots.',
    review: 'In uier, pin the button and list the steps. Built-in recording lasts up to 60 seconds without audio and ends on full-page navigation. uier cannot retrieve an earlier session or network log.',
    recordingGuide
};

const markerSources = {
    pricing: 'https://marker.io/pricing', integrations: 'https://marker.io/integrations',
    annotation: 'https://marker.io/website-design-feedback',
    replay: 'https://help.marker.io/en/articles/6673880-session-replay-videos',
    handoff: 'https://help.marker.io/en/articles/1669763-console-logs',
    statuses: 'https://help.marker.io/en/articles/13645268-issue-statuses',
    recording: 'https://help.marker.io/en/articles/952693-how-to-record-videos-or-gifs',
    extension: 'https://help.marker.io/en/articles/6495644-browser-extensions',
    widget: 'https://help.marker.io/en/articles/18692164-how-marker-io-works',
    mcp: 'https://help.marker.io/en/articles/14034657-mcp-integration-model-context-protocol',
    mcpPlans: 'https://marker.io/mcp-use-case-library',
    checks: 'https://help.marker.io/en/articles/18692134-content-quality-checks'
};
const usersnapSources = {
    features: 'https://usersnap.com/product-feedback', pricing: 'https://usersnap.com/pricing', integrations: 'https://usersnap.com/integrations',
    recording: 'https://help.usersnap.com/docs/feedback-with-a-screen-recording',
    annotation: 'https://help.usersnap.com/docs/feedback-with-a-screenshot',
    diagnostics: 'https://help.usersnap.com/docs/console-recorder-feature', mcp: 'https://usersnap.com/integrations/mcp'
};
const pastelSources = {
    faq: 'https://usepastel.com/faq', pricing: 'https://usepastel.com/plans',
    editing: 'https://help.usepastel.com/en/articles/5063677-editing-text-in-a-canvas',
    website: 'https://help.usepastel.com/en/articles/1996011-reviewing-websites-in-pastel',
    files: 'https://help.usepastel.com/en/articles/5395323-review-pdfs-and-image-files-in-pastel',
    html: 'https://help.usepastel.com/en/articles/17629923-get-feedback-on-html-files-upload-directly-from-your-ai-agent',
    mcp: 'https://help.usepastel.com/en/articles/16399713-connect-your-ai-agent-to-pastel-mcp-server',
    approvals: 'https://help.usepastel.com/en/articles/5899720-approvals-for-pastel-canvases-finish-review-button'
};
const userbackSources = {
    features: 'https://userback.io/features/', pricing: 'https://userback.io/pricing/',
    recording: 'https://userback.io/feature/video-feedback/',
    annotation: 'https://userback.io/feature/screen-annotation/',
    replay: 'https://support.userback.io/en/articles/17212348-feedback-session-replay-vs-full-session-replay-what-s-the-difference',
    workflow: 'https://support.userback.io/en/articles/5209239-configure-your-feedback-settings',
    setup: 'https://userback.io/feature/browser-extension/',
    integrations: 'https://userback.io/feature/integrations/', mcp: 'https://docs.userback.io/docs/userback-mcp'
};
const ruttlSources = {
    features: 'https://www.ruttl.com/', pricing: 'https://www.ruttl.com/pricing',
    comments: 'https://www.ruttl.com/features/comment-on-website',
    webApps: 'https://www.ruttl.com/features/review-web-applications',
    editing: 'https://www.ruttl.com/blog/marker-io-alternatives-best-web-annotation-bug-reporting-tools',
    bugReports: 'https://www.ruttl.com/blog/how-to-write-a-visual-bug-report-examples-downloadable-template',
    recording: 'https://www.ruttl.com/blog/video-feedback-record-website',
    approvals: 'https://www.ruttl.com/support/using-ruttl',
    integrations: 'https://www.ruttl.com/features/integrations', mcp: 'https://www.ruttl.com/mcp'
};

export const competitors = {
    bugherd: {
        name: 'BugHerd', reviewed: currentReview, kind: 'board', focus: 'Visual reports → a custom task board',
        bestFor: 'Website and design feedback that needs recorded explanations and a customizable Kanban workflow.',
        facts: {
            website: fact('yes', 'Element-pinned feedback', 'Website comments and suggested text replacements.', bugherdSources.features),
            editing: fact('limited', 'Text replacement in a pinned task', 'Select text on the page and propose a replacement. The pinned task saves both the original and the replacement. On-page previews of the new text or CSS are unverified.', bugherdSources.editing),
            context: fact('yes', 'Screenshot and metadata', 'Browser, OS, resolution and element context.', bugherdSources.features),
            recording: fact('yes', 'Video with audio', 'Short screen recordings; the video guide describes a one-minute timer.', bugherdSources.video),
            replay: {
                ...fact('limited', 'Replay on Premium and above', `The snippet or extension captures activity automatically. ${bugherdReplayLimits}`, bugherdSources.replay),
                additionalSource: { label: 'Replay feature page', url: bugherdSources.replayFeature }
            },
            diagnostics: fact('limited', 'Console logs on Premium and above', 'BugHerd documents console logs for Premium and higher plans. Network request capture remains unverified.', bugherdSources.pricing),
            assets: {
                ...fact('yes', 'Files, Figma and design versions', 'PDFs, images and Figma designs support versions on all plans. A separate beta lets selected organizations publish interactive HTML prototypes through MCP, collect pinned feedback and retain earlier versions.', bugherdSources.versions),
                additionalSource: { label: 'Interactive HTML prototype beta', url: bugherdSources.prototypes }
            },
            research: unverified(bugherdSources.features),
            workflow: fact('yes', 'Custom Kanban columns', 'Assignment, priority and due dates on a project board.', bugherdSources.board),
            confirmation: unverified(bugherdSources.board),
            approval: fact('unknown', 'Version approval unverified', 'BugHerd documents design versions and the feedback tied to each one. Approval decisions per version are unverified.', bugherdSources.versions),
            mcp: fact('yes', 'Project and task tools', 'Read project and task context, update tasks and add comments. MCP is included on all plans and trials.', bugherdSources.mcp),
            checks: unverified(bugherdSources.features)
        },
        setup: 'Install the site script, browser extension or WordPress plugin. With extension-only setup, reviewers also need the extension. Shared-link feedback asks for a name and email on first submission and creates a guest account.',
        pricing: 'Paid plans bundle member seats with unlimited clients and projects. Replay and console logs start at Premium. Integration access varies by plan.',
        access: {
            label: 'Free trial', detail: 'The trial lasts seven days. Standard includes unlimited clients and projects. Premium includes 25 members.',
            source: { label: 'BugHerd trial FAQ', url: 'https://bugherd.com/' }
        },
        monthlyPlan: `Standard costs ${bugherdStandardMonthly} a month for five members. Premium costs ${bugherdPremiumMonthly} a month and includes session replay.`,
        pricingUrl: bugherdSources.pricing,
        integrations: 'Slack, Trello and GitHub on Standard. Jira, Asana, Linear, ClickUp and Monday.com are listed as Premium integrations.',
        integrationUrl: bugherdSources.pricing,
        sources: [
            { label: 'Features and capture', url: bugherdSources.features }, { label: 'Video recording', url: bugherdSources.video },
            { label: 'Kanban workflow', url: bugherdSources.board }, { label: 'Plans, files and integrations', url: bugherdSources.pricing },
            { label: 'Client access and setup', url: bugherdSources.setup }, { label: 'BugHerd MCP', url: bugherdSources.mcp },
            { label: 'Text replacement suggestions', url: bugherdSources.editing, reviewed: editingReview },
            { label: 'Design versions', url: bugherdSources.versions },
            { label: 'Design version release and plan availability', url: bugherdSources.versionRelease },
            { label: 'Prototype beta and version history', url: bugherdSources.prototypes },
            { label: 'Replay capture, retention and scope', url: bugherdSources.replay, reviewed: overviewReview },
            { label: 'Replay feature page', url: bugherdSources.replayFeature, reviewed: overviewReview },
            { label: 'Replay and console logs release', url: bugherdSources.replayRelease }
        ]
    },
    'marker-io': {
        name: 'Marker.io', reviewed: currentReview, kind: 'diagnostics', focus: 'Bug report → reproduction evidence',
        bestFor: 'Developer bug reports that need session replay, console and network evidence, or a wider choice of issue trackers.',
        facts: {
            website: fact('yes', 'Visual website reports', 'Annotated screenshots with an embedded widget or extension.', markerSources.pricing),
            editing: fact('unknown', 'On-page edits not verified', 'Marker.io documents annotating a captured screenshot to explain design or copy feedback. On-page text and CSS previews are unverified.', markerSources.annotation),
            context: fact('yes', 'Screenshot and metadata', 'Browser, OS, viewport and page URL.', markerSources.pricing),
            recording: fact('no', 'No built-in screen recording', 'Reporters can attach video from a separate recorder.', markerSources.recording),
            replay: fact('limited', 'Selected paid plans', 'Up to 2.5 minutes before submission; canvas, WebGL and Shadow DOM have limitations. Team, Business and eligible Agency plans include replay.', markerSources.replay),
            diagnostics: fact('limited', 'Selected paid plans', 'Console logs and network requests. Full diagnostics stay in Marker.io and are linked from the ticket.', markerSources.handoff),
            assets: unverified(markerSources.pricing),
            research: unverified(markerSources.pricing),
            workflow: fact('yes', 'Issue-tracker handoff', 'Route reports into a connected task tool. Integration availability depends on the plan.', markerSources.integrations),
            confirmation: fact('limited', 'Issue review status', 'Waiting for Approval can hand an issue to a client or QA reviewer. A recorded decision from a named reviewer is unverified.', markerSources.statuses),
            approval: fact('unknown', 'Version approval unverified', 'Marker.io documents a review status for individual issues. Approval decisions per file version are unverified.', markerSources.statuses),
            mcp: {
                ...fact('yes', 'Issue and monitoring tools', 'All customers can use MCP to read issue reports and evidence, update status or assignees and add comments. Monitoring tools depend on project access.', markerSources.mcp),
                additionalSource: { label: 'MCP availability', url: markerSources.mcpPlans }
            },
            checks: {
                ...fact('limited', 'Scheduled monitoring', 'Marker.io checks monitored pages for accessibility issues, content errors and broken links. Dedicated SEO and GEO checks are listed as coming soon.', markerSources.checks),
                additionalSource: { label: 'Pricing table and FAQ', url: markerSources.pricing }
            }
        },
        setup: 'Embed the widget with the JavaScript snippet or WordPress plugin for account-free guest reporting. The desktop extension requires each reporter to install it, sign in and have project access. Check the capture route on private or authenticated pages.',
        pricing: 'Paid plans. Session replay, console/network diagnostics and Jira are included in Team, Business and eligible Agency plans. Reporting and internal team access have different roles.',
        monthlyPlan: `Starter costs $59 a month for three team members. Team costs ${markerTeamMonthly} a month for 15 and includes session replay, console logs and network requests.`,
        access: { label: 'Free trial', detail: 'The trial lasts 15 days. Clients can report through the widget without a paid seat. Only members can watch replays.' },
        pricingUrl: markerSources.pricing,
        integrations: 'Includes Jira, GitHub, GitLab, Linear, Azure DevOps, Asana, Trello, ClickUp, Notion and Slack. Some marketplace entries are coming soon; verify your destination and plan.',
        integrationUrl: markerSources.integrations,
        sources: [
            { label: 'Current plans, capture, MCP and monitoring', url: markerSources.pricing, reviewed: markerReview },
            { label: 'Session replay and capture limits', url: markerSources.replay },
            { label: 'Video attachments and recording alternatives', url: markerSources.recording },
            { label: 'Browser extension requirements', url: markerSources.extension },
            { label: 'Widget and reporter roles', url: markerSources.widget },
            { label: 'Integration marketplace', url: markerSources.integrations },
            { label: 'What stays linked in Marker.io', url: markerSources.handoff, reviewed: markerReview },
            { label: 'Screenshot annotations for website design feedback', url: markerSources.annotation, reviewed: editingReview },
            { label: 'Issue review statuses', url: markerSources.statuses },
            { label: 'MCP issue and monitoring tools', url: markerSources.mcp },
            { label: 'MCP availability', url: markerSources.mcpPlans },
            { label: 'Content quality and broken-link checks', url: markerSources.checks, reviewed: markerReview }
        ]
    },
    usersnap: {
        name: 'Usersnap', reviewed: currentReview, kind: 'discovery', focus: 'Feedback → product discovery',
        bestFor: 'A product feedback program combining visual bug reports, video, satisfaction surveys and public request voting.',
        facts: {
            website: fact('yes', 'Annotated website feedback', 'Widget and browser extension capture routes.', usersnapSources.features),
            editing: fact('unknown', 'On-page edits not verified', 'Usersnap documents highlight, pen, arrow, comment and hide tools on a captured screenshot. On-page text and CSS previews are unverified.', usersnapSources.annotation),
            context: fact('yes', 'Screenshot and metadata', 'Annotation tools, browser context and attachments.', usersnapSources.features),
            recording: fact('limited', 'Video and optional audio', 'Up to three minutes. Not supported in mobile web browsers or desktop Safari; permission and a secure context are required.', usersnapSources.recording),
            replay: unverified(usersnapSources.features),
            diagnostics: {
                ...fact('limited', 'Widget console and network capture', 'The pricing table lists console capture on every tier. Help calls the widget recorder gated and directs customers to support. It records JavaScript errors and XHR or Fetch requests. Mobile and extension capture are excluded, and early errors may be missed.', usersnapSources.diagnostics),
                additionalSource: { label: 'Current plan matrix', url: usersnapSources.pricing }
            },
            assets: unverified(usersnapSources.features),
            research: fact('yes', 'Surveys and voting boards', 'NPS, CSAT, polls, targeting and public requests. Boards and roadmaps depend on the plan.', usersnapSources.features),
            workflow: fact('yes', 'Feedback and opportunities', 'Organize feedback evidence and connect it to opportunities and external tools.', usersnapSources.integrations),
            confirmation: unverified(usersnapSources.features),
            approval: unverified(usersnapSources.features),
            mcp: fact('yes', 'Feedback and opportunities', 'Read evidence and create opportunities; company access must be enabled. Raw feedback editing and deletion are unavailable through MCP.', usersnapSources.mcp),
            checks: unverified(usersnapSources.features)
        },
        setup: 'Install a feedback widget or use a browser extension. Screen recording and native screenshot modes need browser permission and have browser-specific restrictions. Native mobile SDKs are a separate offering.',
        pricing: 'Paid plans with project, channel and seat entitlements. Public boards vary by plan. Console capture is listed across tiers, and the widget recorder guide directs customers to support about access.',
        access: { label: 'Free trial', detail: 'After the trial, budget for dashboard seats. People who respond through a widget or survey do not need a seat.' },
        monthlyPlan: 'Starter costs €49 a month for two dashboard seats and two projects.',
        pricingUrl: usersnapSources.pricing,
        integrations: 'Includes Jira, Slack, Zendesk and Salesforce. Opportunity status sync is documented for Jira, Azure DevOps and Asana; do not assume every integration syncs all feedback both ways.',
        integrationUrl: usersnapSources.integrations,
        sources: [
            { label: 'Visual feedback, surveys and voting', url: usersnapSources.features },
            { label: 'Recording support and restrictions', url: usersnapSources.recording },
            { label: 'Console and network recorder', url: usersnapSources.diagnostics },
            { label: 'Usersnap integrations', url: usersnapSources.integrations }, { label: 'Usersnap MCP', url: usersnapSources.mcp },
            { label: 'Plans and entitlements', url: usersnapSources.pricing },
            { label: 'Feedback with a screenshot', url: usersnapSources.annotation, reviewed: editingReview }
        ]
    },
    pastel: {
        name: 'Pastel', reviewed: currentReview, kind: 'proofing', focus: 'Website or asset → version approval',
        bestFor: 'Reviewing live sites, uploaded HTML prototypes, PDFs, images, videos and marketing emails, with approval per version.',
        facts: {
            website: fact('yes', 'Live website canvas', 'A proxy overlays comments on the live site. Website changes appear in the canvas.', pastelSources.website),
            editing: fact('limited', 'Text previews in a website canvas', 'Suggest replacement text, switch between Before and After on the canvas and copy the edited text. CSS previews are unverified.', pastelSources.editing),
            context: fact('yes', 'Screenshot and device details', 'Website comments retain browser and viewport context.', pastelSources.faq),
            recording: fact('unknown', 'Recording not verified', 'Uploaded-video proofing is supported, but it is a different capability from recording a bug reproduction.', pastelSources.faq),
            replay: unverified(pastelSources.faq),
            diagnostics: unverified(pastelSources.faq),
            assets: {
                ...fact('yes', 'Multi-format canvases', 'Pin comments on PDFs and images, or review videos and marketing emails. Create an email canvas by sending a test email to a unique address or uploading an EML file. An agent can upload an HTML prototype as a single file, folder or ZIP with its CSS, JavaScript and images. Reviewers use the same canvas link across revisions.', pastelSources.html),
                additionalSource: { label: 'Email canvas setup', url: pastelSources.faq }
            },
            research: unverified(pastelSources.faq),
            workflow: fact('yes', 'Canvas organization', 'Assignments, labels, deadlines, folders and pausing comments.', pastelSources.pricing),
            confirmation: fact('unknown', 'Per-thread verification unverified', 'Pastel documents comment status updates. A named reviewer’s check of a specific fix is unverified.', pastelSources.mcp),
            approval: fact('yes', 'Asset-version approval', 'Approve or request changes per canvas version on any plan, including Free. Each new version requires a fresh decision.', pastelSources.approvals),
            mcp: fact('yes', 'Canvas and comment tools', 'A connected agent can upload an HTML revision, read comments, reply and update their status within the user’s permissions.', pastelSources.mcp),
            checks: unverified(pastelSources.faq)
        },
        setup: 'Paste a website URL or upload an asset and share a canvas link. Reviewers need no software installation or account. Private-site guidance uses Browse mode to sign in; test your particular authentication setup.',
        pricing: 'Team includes project-management integrations and webhook export. Reviewers, comments and views are unlimited across plans.',
        access: { label: 'Free', detail: 'Invite unlimited guest reviewers. To review a second site on Free, archive the active canvas first.' },
        monthlyPlan: 'Free covers one user and one canvas. Pro costs $35 a month for two users and three canvases.',
        pricingUrl: pastelSources.pricing,
        integrations: 'Team includes project-management integrations and webhooks. Listed destinations include Trello, Asana, Jira, ClickUp, Monday and Zapier.',
        integrationUrl: pastelSources.pricing,
        sources: [
            { label: 'Editing text in a canvas', url: pastelSources.editing, reviewed: editingReview },
            { label: 'Formats, reviewers and context', url: pastelSources.faq }, { label: 'Live websites and private-site access', url: pastelSources.website },
            { label: 'PDF and image review', url: pastelSources.files }, { label: 'Version approvals', url: pastelSources.approvals },
            { label: 'HTML uploads and prototype revisions', url: pastelSources.html }, { label: 'MCP tools and permissions', url: pastelSources.mcp },
            { label: 'Plans and integrations', url: pastelSources.pricing }
        ]
    },
    userback: {
        name: 'Userback', reviewed: currentReview, kind: 'diagnostics', focus: 'In-app feedback → evidence and triage',
        bestFor: 'Product teams combining visual bug reports with replay, diagnostics, surveys and an agent-assisted feedback inbox.',
        facts: {
            website: fact('yes', 'Widget and extension reports', 'Collect screenshot annotations from a site widget or browser extension.', userbackSources.features),
            editing: fact('unknown', 'On-page edits not verified', 'Userback documents annotating screenshots with boxes, arrows, text and pinned comments. On-page text and CSS previews are unverified.', userbackSources.annotation),
            context: fact('yes', 'Visual and technical context', 'Screenshots and browser context accompany reports. Technical diagnostics have separate plan and capture requirements.', userbackSources.features),
            recording: fact('yes', 'Video feedback', 'Users can record a bug explanation. Video recording is separate from a reconstructed session replay.', userbackSources.recording),
            replay: fact('limited', 'Feedback and full-session replay', 'Feedback replay needs the installed widget and replay enabled. Full-session recording is a separate offering; iframes, audio, video and canvas are not replayed.', userbackSources.replay),
            diagnostics: fact('limited', 'Console and network evidence', 'Business lists developer tools and feedback replay. The replay view includes console logs and network requests.', userbackSources.pricing),
            assets: unverified(userbackSources.features),
            research: fact('limited', 'Surveys and feature portal', 'Surveys start at Business. The Feature Portal, including voting, is a paid Team add-on and is included on Business and higher plans.', userbackSources.pricing),
            workflow: fact('yes', 'Custom feedback workflows', 'Configure statuses, automation and privacy per site. Userback distinguishes site settings from feedback collection settings.', userbackSources.workflow),
            confirmation: unverified(userbackSources.features),
            approval: unverified(userbackSources.features),
            mcp: fact('limited', 'OAuth and feedback tools', 'Read feedback and logs, comment, assign and update workflow through approved tool calls. OAuth follows existing workspace permissions; plan availability is covered below.', userbackSources.mcp),
            checks: unverified(userbackSources.features)
        },
        setup: 'Install a widget for in-app collection and feedback replay, or use the browser extension for visual reports. Replay requires site code and its own settings; an extension report alone does not establish replay coverage.',
        pricing: 'MCP starts at Team, where the Feature Portal is a paid add-on. Business includes the portal, diagnostics, feedback replay, surveys and project-management integrations. Extra seats and full-session replay have separate terms.',
        access: { label: 'Free', detail: 'Team removes the time limit on feedback access. Business adds feedback replay at $119 a month for 25 sites and 15 seats.' },
        monthlyPlan: 'Free covers two sites and two seats with seven days of feedback history. Team costs $49 a month for five sites and five seats.',
        pricingUrl: userbackSources.pricing,
        integrations: 'Project-management and customer-support integrations have different entitlements. The pricing page names two-way sync for Jira and ClickUp; do not assume every destination or attachment syncs both ways.',
        integrationUrl: userbackSources.integrations,
        sources: [
            { label: 'Visual collection and product feedback', url: userbackSources.features },
            { label: 'Video feedback', url: userbackSources.recording },
            { label: 'Replay setup, privacy and limitations', url: userbackSources.replay },
            { label: 'Workflow, automation and privacy', url: userbackSources.workflow },
            { label: 'Browser extension', url: userbackSources.setup },
            { label: 'Integrations', url: userbackSources.integrations },
            { label: 'MCP permissions and available tools', url: userbackSources.mcp },
            { label: 'Current plans and entitlements', url: userbackSources.pricing },
            { label: 'Screenshot annotation tools', url: userbackSources.annotation, reviewed: editingReview }
        ]
    },
    ruttl: {
        name: 'ruttl', reviewed: currentReview, kind: 'board', focus: 'Visual change → an assigned task',
        bestFor: 'Agency reviews that demonstrate CSS or copy changes in website projects, collect guest comments and include PDF or image feedback.',
        facts: {
            website: fact('yes', 'Pixel-pinned live-page comments', 'Create a website project from its URL and share a guest-commenting link without reviewer sign-up.', ruttlSources.comments),
            editing: {
                ...fact('yes', 'CSS and text in website projects', 'Demonstrate CSS and text changes on the page in a website project. The web application FAQ says edit mode is unavailable in web app projects.', ruttlSources.editing),
                additionalSource: { label: 'Web application FAQ', url: ruttlSources.webApps }
            },
            context: fact('limited', 'Screenshot and bug-report metadata', 'ruttl documents screenshots and automatic browser, operating system and screen-size capture for visual bug reports.', ruttlSources.bugReports),
            recording: fact('limited', 'Video comments', 'Record the screen in a website project and save it as a comment. Current browser, audio and recording-length limits remain unverified.', ruttlSources.recording),
            replay: unverified(ruttlSources.features),
            diagnostics: unverified(ruttlSources.features),
            assets: fact('yes', 'Image and PDF review', 'Position feedback on images and PDFs, assign tasks and tag collaborators. Format and storage entitlements depend on the plan.', ruttlSources.features),
            research: unverified(ruttlSources.features),
            workflow: fact('yes', 'Custom Kanban lists', 'Assign work, set priorities and deadlines, and organize comments in custom lists.', ruttlSources.comments),
            confirmation: unverified(ruttlSources.comments),
            approval: fact('limited', 'Page and image approval', 'ruttl documents approval for website pages and images. Decisions tied to a specific file version are unverified.', ruttlSources.approvals),
            mcp: fact('yes', 'Agent access to feedback', 'The MCP page documents reading and resolving feedback, with one-click client setup and tokens for other clients. Human approval remains a separate decision.', ruttlSources.mcp),
            checks: fact('unknown', 'Checks announced', 'Accessibility and SEO entries on the product page are marked coming soon. Current availability is not verified.', ruttlSources.features)
        },
        setup: 'Use a URL-based website project and a shareable guest link. Web-application review separately documents a script before the closing body tag. Test login-protected pages and the chosen mode; neither route guarantees every authentication or iframe setup works.',
        pricing: 'Cards and the detailed table differ on some free user/guest allowances, so confirm the applicable limits before choosing. Projects, pages, storage and integration access vary by plan.',
        access: { label: 'Free', detail: 'Basic allows five pages. Check user and guest limits before inviting clients. The pricing card and table disagree.' },
        monthlyPlan: 'Free covers one project. Pro costs $18 per user per month and includes unlimited projects.',
        pricingUrl: ruttlSources.pricing,
        integrations: 'The catalog includes Jira, Trello, Asana, Slack, ClickUp and Zapier. Verify the destination, plan and actual sync behavior; a catalog listing does not establish two-way thread or attachment synchronization.',
        integrationUrl: ruttlSources.integrations,
        sources: [
            { label: 'Live comments, guests and task organization', url: ruttlSources.comments },
            { label: 'Website project CSS and text demonstrations', url: ruttlSources.editing, reviewed: editingReview },
            { label: 'Web application edit mode FAQ', url: ruttlSources.webApps, reviewed: editingReview },
            { label: 'Images, PDFs, video and announced checks', url: ruttlSources.features },
            { label: 'Screenshots and technical details in bug reports', url: ruttlSources.bugReports },
            { label: 'Website project screen recording', url: ruttlSources.recording },
            { label: 'Page and image approvals', url: ruttlSources.approvals },
            { label: 'Integration catalog', url: ruttlSources.integrations },
            { label: 'MCP setup and feedback actions', url: ruttlSources.mcp },
            { label: 'Current pricing and allowance caveats', url: ruttlSources.pricing }
        ]
    }
} satisfies Record<string, Product>;

export type CompetitorSlug = keyof typeof competitors;

export const matrixPrompts: Partial<Record<CompetitorSlug, string>> = {
    'marker-io': 'Considering BugHerd or another alternative?',
    pastel: 'Need more options for client reviews?',
    ruttl: 'Looking at other ruttl alternatives?'
};

const usersnapSurvey = {
    title: 'Verify the menu fix in uier',
    heading: 'Can diners find the allergy filter?',
    reviewed: { date: '2026-12-28', label: '28 December 2026' },
    situation: 'The opening hours cover the allergy filter on a phone. How many diners struggle to find it? Can a reviewer use it after the fix?',
    review: 'Pin the overlap at 375 pixels wide. With fix verification enabled, ask a reviewer to check the published menu at that width. The reviewer chooses Confirm fix if the filter is visible and opens, or Still needs work if it fails either check.',
    alternative: 'If your plan includes conditional surveys, ask “Did you find the allergy filter?” Show “Where did you look?” only to diners who answer “No”. Compare the share of “No” responses before and after the change.',
    vendorSource: { label: 'Usersnap conditional surveys', url: 'https://help.usersnap.com/docs/survey' },
    uierSource: { label: 'uier fix verification', url: KnownPages.FixVerification }
};

export const pastelSites = {
    title: 'Keep both sites open in uier',
    reviewed: { date: '2026-12-27', label: '27 December 2026' },
    situation: 'A restaurant wants feedback on its menu and booking pages. A hotel needs a review of its own site the same week.',
    review: 'Create a project for each website and invite each client to their own project. Both reviews can stay open while you check the new menu and the hotel’s room rates.',
    alternative: 'One canvas covers both restaurant pages. On Free, archive that canvas before opening one for the hotel. Restore it later or use Pro to keep both active.',
    guests: 'Pastel Free includes approvals. Any number of guests can comment without an account.',
    plans: pastelSources.pricing,
    faq: pastelSources.faq,
    garden: 'The screenshot shows a reviewer asking for a “Drag to rotate” hint above the garden. The reply and checks are proposals.'
};

const userbackReport = {
    title: 'Recheck the same report in uier',
    heading: 'Can you reopen a report a month later?',
    reviewed: { date: '2026-12-28', label: '28 December 2026' },
    situation: 'On May 3, a restaurant tells your agency that changing the collection time empties the basket. At the June 3 review, you need the original steps and screenshot.',
    review: 'Feedback in customer projects stays until deleted. Open the original thread, change the collection time and check that the items stay in the basket.',
    alternative: 'Userback Free lets you collect unlimited reports but locks each one after seven days. To read the May report in June, upgrade to Team or another paid plan.',
    vendorSource: { label: 'Userback plans and feedback access', url: userbackSources.pricing },
    uierSource: { label: 'uier feedback retention', url: KnownPages.Security }
};

// These examples have their own source checks, independent of monthly pricing.
export const reviewCases: Partial<Record<CompetitorSlug, typeof usersnapSurvey | typeof userbackReport>> = {
    usersnap: usersnapSurvey,
    userback: userbackReport
};

export const ruttlSite = {
    title: 'Review all six pages in uier',
    reviewed: { date: '2026-12-28', label: '28 December 2026' },
    situation: 'Your client runs a restaurant. They want to check Home, Menu, Booking, Events, About and Contact before launch. Can they review all six pages for free?',
    review: 'Yes. Add the website to one project and invite the client. They can pin comments on all six pages. Open a thread in the project inbox to return to the page that needs work.',
    alternative: 'Basic covers one project with five pages. Adding Contact as the sixth page takes this review over the free limit. Pro covers all six for $18 per user per month.',
    website: ruttlSources.comments,
    webApp: ruttlSources.webApps
};

export const siteChoices: Partial<Record<CompetitorSlug, typeof pastelSites | typeof ruttlSite>> = {
    pastel: pastelSites,
    ruttl: ruttlSite
};

export const ruttlBooking = {
    title: 'A client wants to show a layout change',
    situation: 'On the Booking page, “Reserve a table” wraps on a phone. The client wants to try “Book now” with more space on each side. The team also needs feedback on a separate PDF menu.',
    alternative: 'In a ruttl website project, demonstrate the shorter label and padding on the button. Assign the task to a developer. Collect PDF comments in a separate file review.',
    review: 'Select the button and choose Suggest a change. Preview “Book now” and the side padding at the same phone width. The developer can copy the values into the site’s code. If verification is enabled, ask the client to check the published fix. Once PDF review is enabled, upload the menu and collect feedback in the file viewer.'
};

export const pastelEmail = {
    title: 'The launch email needs a second approval',
    situation: 'A restaurant changes the discount after the client approves the first email. The team needs a decision on the revised offer.',
    alternative: 'Send a test email to the Pastel address or upload an EML file. Add the revision and ask the client to approve the new canvas version.',
    review: 'Enable email review and upload the EML file. Add the revised file as a new version, start a fresh approval round and check the named reviewers’ decisions before sending.'
};

export const sidebarDemo = {
    title: 'Who can see a private comment?',
    decision: 'Only the author and workspace admins can see a private thread. Even a change in the count could reveal it to someone else.',
    video: '/compare/sidebar-counts.mp4',
    poster: '/compare/sidebar-counts.jpg',
    captions: '/compare/sidebar-counts.vtt',
    transcript: [
        { time: '0:00', text: 'A reviewer asks to see open comment counts beside each project in the sidebar.' },
        { time: '0:05', text: 'Two members of a test project each see four open comments. One adds a fifth shared comment, “Can we add Sunday hours?” Both sidebars show five after a reload.' },
        { time: '0:13', text: 'A workspace admin chooses “Make private” on the fifth comment. Its author still sees five. The other member sees four.' },
        { time: '0:22', text: 'The API test from pull request 809 uses four shared and two private threads. The unfiltered total is six, the author sees five and the reader sees four.' },
        { time: '0:29', text: 'The admin chooses “Make public”. Both members see five again. The video ends with “Read the tests”.' }
    ],
    test: 'The API test uses different data. Four open threads are shared. Two people each wrote a private thread. The unfiltered total is six. One author sees five. A reader who wrote neither sees four.',
    browser: 'A separate browser test starts with no badge. After the first comment, the badge shows 1 and the project link has the description “1 open comment”.'
};

export const markerBooking = {
    title: 'A booking fails after the guest picks a table',
    situation: 'A guest selects the terrace and submits the form. The page shows an error with no booking reference.',
    alternative: 'On Team, with capture enabled, members can replay up to 2.5 minutes before the report. Follow the links in the task to inspect the network request and console logs in Marker.io. This helps when the failure is hard to repeat.',
    review: 'Pin the error and describe the steps and expected confirmation. If you can repeat the failure, record a second attempt with test data. Built-in capture lasts up to 60 seconds without audio and stops on full-page navigation.',
    limits: 'uier has no prior session replay, console logs or network capture. If fix verification is enabled, ask a named reviewer to try the booking again.',
    sources: [
        { label: 'Team pricing', url: markerSources.pricing },
        { label: 'Session replay', url: markerSources.replay },
        { label: 'What the task links to', url: markerSources.handoff }
    ],
    recordingGuide,
    restaurantDemo: 'https://www.youtube.com/watch?v=IA-ZXCCg48A'
};

export const reviewQuestion = 'Can two people review two sites and return next month?';
export const reviewAnswer = 'In uier, create a project for each site and invite both reviewers. Userback Free fits two sites and two seats, but you lose access to feedback after seven days.';

export const workflowChoices: { title: string; detail: string; comparisons: CompetitorSlug[] }[] = [
    {
        title: 'Replay the steps before a bug',
        detail: 'With replay enabled, Marker.io Team shows members up to 2.5 minutes before a report and links to network requests. For automatic replay with console logs, compare BugHerd Premium and Userback Business. Userback needs its widget installed and replay enabled.',
        comparisons: ['marker-io', 'bugherd']
    },
    {
        title: 'Review a live site with a client',
        detail: 'Use uier to preview a text or style change and ask a reviewer to verify the fix. In a ruttl website project, share a guest link for comments and use edit mode to show design changes.',
        comparisons: ['ruttl']
    },
    {
        title: 'Approve a file version',
        detail: 'Choose Pastel for approvals on a shared canvas, even on Free. In uier, name the reviewers and set a deadline. Both tools start a fresh review for each new version.',
        comparisons: ['pastel']
    },
    {
        title: 'Run product research',
        detail: 'For surveys alongside visual feedback, compare Usersnap and Userback Business. uier has no satisfaction surveys, public voting or roadmap.',
        comparisons: ['usersnap', 'userback']
    }
];
export const competitorSlugs = Object.keys(competitors) as CompetitorSlug[];
export const comparisonSlugs = ['website-feedback-tools', ...competitorSlugs];
export function isCompetitorSlug(value: string): value is CompetitorSlug { return Object.hasOwn(competitors, value); }

export const walkthroughs: Partial<Record<CompetitorSlug, { url: string; note: string; reviewed: Review }>> = {
    bugherd: {
        url: 'https://bugherd.com/book-a-demo',
        note: 'In the public tour we opened the sidebar’s plus button. The next step pointed us to a typo in a headline for the developer to fix.',
        reviewed: demoReview
    },
    usersnap: {
        url: 'https://usersnap.com/interactive-demo',
        note: 'In the public tour we stepped from setting up widgets and surveys to connecting feedback channels to a project.',
        reviewed: demoReview
    }
};

export const pairMetadata = {
    bugherd: {
        title: 'Free BugHerd alternative for website reviews',
        description: 'Compare BugHerd and uier for client edits, task boards and fix verification. See which plan covers replay and where to keep task deadlines.'
    },
    'marker-io': {
        title: 'Free Marker.io alternative for website feedback',
        searchTitle: { absolute: 'Marker.io vs uier — pricing, bug reports and session replay' },
        description: `uier is free for pinned feedback and fix verification. Marker.io Team includes session replay and network logs for ${markerTeamMonthly}/month billed monthly.`
    },
    usersnap: {
        title: 'Free Usersnap alternative for visual bug reports',
        description: 'Compare Usersnap and uier for annotated screenshots and bug reports. See when to keep surveys and voting alongside website review.'
    },
    pastel: {
        title: 'Pastel (UsePastel) alternative for client website reviews',
        description: 'Review two client websites at once for free with uier. Pastel Free covers one active canvas for a whole site. Compare costs and approvals.'
    },
    userback: {
        title: 'Free Userback alternative for website feedback',
        description: 'Compare Userback and uier for visual feedback, recordings and handoff to developers. Check plan limits for feedback history, diagnostics and MCP.'
    },
    ruttl: {
        title: 'Free ruttl alternative for client website feedback',
        description: 'Reviewing six pages? Compare ruttl Basic’s five-page limit with uier’s free website feedback, on-page previews and optional fix checks.'
    }
} satisfies Record<CompetitorSlug, { title: string; description: string; searchTitle?: { absolute: string } }>;

export function comparisonMetadata(slug: string) {
    if (slug === 'website-feedback-tools') return {
        title: '7 website feedback tools compared by price and features',
        description: 'Compare seven website feedback tools by free plan limits, monthly price and automatic session replay. See which tools fit client reviews and file approvals.'
    };
    return isCompetitorSlug(slug) ? pairMetadata[slug] : undefined;
}

export const hubMetadata = {
    title: 'Website feedback tools and alternatives for teams',
    description: 'Choose a tool for client reviews, bug reporting or design approval. See where a free alternative fits and what to test before switching.'
};
