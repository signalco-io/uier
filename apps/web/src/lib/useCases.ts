import { KnownPages } from '@/src/knownPages';

// Acquisition pages describe a distinct review situation. Product details stay with the linked
// feature pages; titles, descriptions and social cards share these entries.
export const useCases = {
    stagingFeedback: {
        title: 'Website feedback for staging and production',
        description: 'Collect comments on a staging site, keep preview feedback separate and check the same page after release.',
        path: KnownPages.StagingFeedback,
        section: 'Use cases'
    },
    copyReview: {
        title: 'Website copy review and editing suggestions',
        description: 'Review website copy with a client. Preview a rewrite on the live page, check the facts and line breaks, then copy the agreed wording into your CMS.',
        path: KnownPages.WebsiteCopyReview,
        section: 'Use cases'
    },
    clientFeedback: {
        title: 'Client website feedback',
        description: 'Collect client feedback on a live website, discuss each finding and give the next change an owner.',
        path: KnownPages.ClientFeedback,
        section: 'Use cases'
    },
    bugReporting: {
        title: 'Visual website bug reporting',
        description: 'Report a website bug with the page, expected result, reproduction steps and the evidence you choose to send.',
        path: KnownPages.BugReporting,
        section: 'Use cases'
    },
    userAcceptanceTesting: {
        title: 'User acceptance testing checklist for websites',
        description: 'Use an interactive UAT checklist to plan a manual website acceptance review, record findings and hand off untested journeys.',
        path: KnownPages.UserAcceptanceTesting,
        section: 'Use cases'
    }
} as const;
