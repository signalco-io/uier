import { KnownPages } from '../knownPages';
import { mcpGuide } from './guides/mcp';

export const guides = {
    feedbackToPr: {
        title: 'Turn website feedback into a pull request with Codex',
        description: 'Read a pinned comment through MCP, reproduce the bug in your repository and link the tested change to the original thread.',
        path: KnownPages.FeedbackToPrGuide,
        section: 'Guides'
    },
    privateCommentCounts: {
        title: 'How a sidebar count became a privacy test',
        description: 'Why does one reviewer see five open comments and another see four? Follow a pinned request through the query and browser tests in uier.',
        path: KnownPages.PrivateCommentCountsGuide,
        section: 'Guides'
    },
    aiTriage: {
        title: 'Automate website feedback triage with Claude Code',
        description: 'Group open comments by problem and use the uier MCP server to follow new feedback without changing any threads.',
        path: KnownPages.AiTriageGuide,
        section: 'Guides'
    },
    aiReview: {
        title: 'How to review an AI-generated website',
        description: 'Test a generated booking flow, catch invented copy and give a coding agent a precise regression test.',
        path: KnownPages.AiReviewGuide,
        section: 'Guides'
    },
    mcp: mcpGuide,
    clientReviews: {
        title: 'Review a website with a client',
        description: 'Collect feedback on a live site, assign the next step, and ask the reporter to verify the fix.',
        path: '/guides/client-website-reviews',
        section: 'Guides'
    },
    grediceReview: {
        title: 'Review the 3D garden on Gredice',
        searchTitle: 'Website review example for the Gredice 3D garden',
        description: 'Should a “Drag to rotate” hint appear on the preview or inside the garden? Turn one pinned comment into checks for mouse and touch.',
        path: KnownPages.GrediceReviewGuide,
        section: 'Guides'
    },
    nextJs: {
        title: 'Add website feedback to Next.js',
        description: 'Install the uier toolbar in the App Router with next/script and check it on your project’s site.',
        path: '/guides/nextjs',
        section: 'Guides'
    },
    html: {
        title: 'Add website feedback to HTML',
        description: 'Add the toolbar to a shared HTML template, check a saved comment and remove the installation when the review ends.',
        path: '/guides/html',
        section: 'Guides'
    },
    react: {
        title: 'Add website feedback to React',
        description: 'Install the toolbar once in a React site’s HTML entry, then check feedback across client-side navigation.',
        path: '/guides/react',
        section: 'Guides'
    },
    wordpress: {
        title: 'Add website feedback to WordPress',
        description: 'Place the toolbar in your WordPress site’s front-end footer and check the published pages with a review link.',
        path: '/guides/wordpress',
        section: 'Guides'
    },
    webflow: {
        title: 'Add website feedback to Webflow',
        description: 'Add the toolbar through Webflow’s Footer code, publish the site and check feedback on its configured addresses.',
        path: '/guides/webflow',
        section: 'Guides'
    },
    shopify: {
        title: 'Add website feedback to Shopify',
        description: 'Add the toolbar to an Online Store theme and review the storefront pages that use that layout.',
        path: '/guides/shopify',
        section: 'Guides'
    },
    browserExtension: {
        title: 'Set up the browser extension',
        description: 'Set up the uier extension in Chrome, Edge or Firefox and review a project site without adding the script.',
        path: '/guides/browser-extension',
        section: 'Guides'
    },
    reviewChecklist: {
        title: 'Interactive website review checklist',
        description: 'Use the interactive website review checklist to record findings, flag unchecked areas and copy a handoff for your team.',
        path: '/guides/website-review-checklist',
        section: 'Guides'
    },
    bugReport: {
        title: 'Website bug report template and generator',
        description: 'Generate a website bug report in your browser or copy a blank template with reproduction steps, expected results and evidence.',
        path: '/guides/website-bug-report-template',
        section: 'Guides'
    },
    index: {
        title: 'Guides',
        searchTitle: 'Website feedback and review guides',
        description: 'Practical guides for installing uier and reviewing a live website with your team or client.',
        path: '/guides',
        section: 'Resources'
    }
} as const;
