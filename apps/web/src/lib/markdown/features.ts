import { KnownPages } from '../../knownPages';
import { link, type DocumentPage } from './document';

export const features: DocumentPage[] = [
    {
        path: KnownPages.PinnedComments,
        title: 'Pinned comments',
        description: 'Pin feedback to an element, an area or a few words on a live website.',
        body: () => `Open the toolbar, point to an element, drag across an area or select text. Write the comment and post it. The numbered pin follows its target as the page changes size. Open it to read the thread.

## Try a comment without posting

Guest comments in the ${link('live exercise', KnownPages.PinnedComments + '#try-it')} are public. Select “The kitchen closes early on Sundays.” Choose Comment and ask “What time can I place my last order?” Choose Discard to close the draft without posting.

For a still image, remove sensitive details before using the ${link('local screenshot tool', KnownPages.Screenshots + '#tool')}.

## Find a pin again

If the target is inside a menu, open the menu first. When uier cannot find the spot, the author or an admin can reattach the thread. Marking it Done hides its pin.

## Preview a change

When the project allows text rewrites, choose Suggest a change on an eligible element. Compare Original and Proposed for text, colors, size, weight, padding or corner radius. Copy the exact values to implement the change in source. Drawing on the page is a separate project setting.`
    },
    {
        path: KnownPages.Screenshots,
        title: 'Website screenshots and annotation tool',
        description: 'A new comment attempts a screenshot of the spot. Project members can also inspect available browser and viewport details.',
        body: () => `Turn off Attach screenshot before posting if the page contains private information. Capture can miss content. Check the saved image, redact sensitive parts or replace the image. Guests can see screen size.

Attach an image or a short recording for additional evidence. Built-in recording needs permission and a secure context, has no audio and ends on full-page navigation. Recordings are limited to 60 seconds and 25 MiB.

## Annotate locally

Open the ${link('screenshot tool', KnownPages.Screenshots + '#tool')}, choose a PNG, JPEG or WebP and add arrows or boxes. Download a PNG at the original size. The outlines leave underlying details visible. The tool accepts up to 20 MiB, 16 megapixels and 8,192 pixels per side.`
    },
    {
        path: KnownPages.Threads,
        title: 'Threads, mentions and assignees',
        description: 'Keep replies, images and decisions with the original comment.',
        body: () => `Open a pin, the toolbar inbox or the project in the app. Reply with text, formatting or evidence. Mention a teammate to draw their attention and assign the person responsible for the next step. A thread holds up to 50 messages.

Follow the discussion for updates. Guests can choose Email me replies. Email digests omit screenshots and browser details. Comment text appears only when excerpts are enabled. Private threads stay subject to their access rules.`
    },
    {
        path: KnownPages.Inbox,
        title: 'Website feedback inbox',
        description: 'Find feedback across a site without leaving the reviewed page.',
        body: () => `Open the inbox in the toolbar. Use the location picker to choose a page, section or environment. Narrow the results by status, search or Assigned to me. The unread line marks where new discussion begins.

Open a thread to return to its spot and reply. For a wider review, open the project’s comments in the app or use My work to see assignments across projects. See ${link('feedback triage', KnownPages.FeedbackTriage)}.`
    },
    {
        path: KnownPages.Board,
        title: 'Feedback statuses and board',
        description: 'Follow feedback in a list or move it between columns on a project board.',
        body: () => `Choose Board in the project’s comments. Drag a thread or use its status control with touch or a keyboard. Project members and the comment author can change its status.

Workspace and project status names can vary. The working categories are Open, In progress, Ready to verify and Done. Ready to verify appears only when the project enables ${link('fix verification', KnownPages.FixVerification)}. Moving a thread there asks for a verification request. Archiving preserves the workflow status.`
    },
    {
        path: KnownPages.FeedbackTriage,
        title: 'Feedback triage',
        description: 'Search the project’s feedback, group related findings and give each one a next step.',
        body: () => `Filter by page, environment or owner and read the original reports. Search includes older threads you can access. Select up to 50 displayed threads for a bulk action. Check which changes succeeded before retrying any that failed.

Assign an owner, add labels or change status within your permissions. Bulk Done closes work without reviewer confirmation. Use ${link('fix verification', KnownPages.FixVerification)} when someone needs to check an individual fix.`
    },
    {
        path: KnownPages.FixVerification,
        title: 'Fix verification for website feedback',
        description: 'Ask a reviewer to check a deployed change on an individual thread.',
        body: () => `1. A workspace admin enables verification in Project settings → Review. It starts off.
2. A project member requests verification on the thread when the fix is ready to check.
3. The reviewer repeats the original steps and records the result in uier. The thread keeps who decided and when.

Ordinary Done, bulk changes, issue tracker closure and MCP status updates never count as reviewer confirmation. Disabling checks preserves the history and shows pending work as Open or In progress.`
    },
    {
        path: KnownPages.PageChecks,
        title: 'Accessibility, SEO and security checks',
        description: 'Review evidence in your browser and turn a finding into a comment on the page.',
        body: () => `Open Page checks in the toolbar, or Options on a phone. Accessibility and SEO checks start when the page loads and the browser is idle. Security and consent checks run when you open their panel or start a check.

Inspect the affected element, review the evidence and post a finding for the team. Recheck it in the thread after deploying a fix. Automated checks cover only part of a review and never change a thread’s status. Use the ${link('website review checklist', KnownPages.ReviewChecklist)} for manual checks.`
    },
    {
        path: KnownPages.Ai,
        title: 'AI for website feedback',
        description: 'Give a coding agent the discussion and reproduction context behind a specific bug.',
        body: () => `Follow the ${link('MCP setup guide', KnownPages.McpGuide)} and grant only the needed projects and operations. Read the thread, reproduce the issue in the repository and test the fix. Approve each write in the coding tool. A reviewer confirms the fix in uier.

- ${link('Triage feedback with Claude Code', KnownPages.AiTriageGuide)}
- ${link('Turn feedback into a pull request with Codex', KnownPages.FeedbackToPrGuide)}
- ${link('Follow the sidebar privacy tests', KnownPages.PrivateCommentCountsGuide)}
- ${link('Review an AI-generated website', KnownPages.AiReviewGuide)}

Rewrite suggestions are separate. Review the proposed wording before using it. Admins can save style guidance for the workspace and adjust it for each project.`
    },
    {
        path: KnownPages.BrowserExtension,
        title: 'Browser extension for website feedback',
        description: 'Review project sites in Chrome, Edge or Firefox without installing a script on the website.',
        body: () => `Install the extension for your browser, sign in and open a site configured for your project. Use the extension to start the toolbar and pin a test comment. Each reviewer using this method needs their own extension.

See ${link('browser extension setup', '/guides/browser-extension')} or ${link('install the toolbar on the site', KnownPages.Guides)}.`
    }
];
