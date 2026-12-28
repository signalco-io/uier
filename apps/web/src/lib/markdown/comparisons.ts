import {
    bugherdCheckout,
    comparisonMetadata, competitorSlugs, competitors, dimensions, hubMetadata, markerBooking, matrixPrompts, overviewReview,
    pastelEmail, pastelSites, pricingReview, ruttlBooking, ruttlSite, siteChoices,
    reviewAnswer, reviewCases, reviewQuestion, sidebarDemo, uier, workflowChoices, type CompetitorSlug, type Product
} from '../../components/marketing/comparisons/content';
import { KnownPageLinks, KnownPages } from '../../knownPages';
import { countSources } from '../guides/privateCommentCounts';
import { link, type DocumentPage } from './document';

function productDetails(product: Product, overview = false, review = overview ? overviewReview : pricingReview) {
    const { label, detail, source } = product.access;
    const limits = overview ? ` ${detail}${source ? ' ' + link(source.label, source.url) + '.' : ''}` : '';
    const planDetails = !overview && product === competitors.ruttl ? detail : product.pricing;
    const facts = dimensions.map(({ id, name }) => {
        const fact = product.facts[id];
        const label = fact.source ? link(fact.label, fact.source) : fact.label;
        const extra = fact.additionalSource;
        return `- **${name}.** ${label}. ${fact.detail}${extra ? ' ' + link(extra.label, extra.url) : ''}`;
    });
    return `## ${product.name}

${product.bestFor}

${product.setup}

${overview ? '**' + label + '** · ' : ''}${link('Monthly pricing', product.pricingUrl)} checked on ${review.label}. ${product.monthlyPlan}${limits} ${planDetails}

${link('Integrations', product.integrationUrl)}. ${product.integrations}

${facts.join('\n')}

### Sources checked on ${product.reviewed.label} unless dated separately

${product.sources.map(source => `- ${link(source.label, source.url)}${source.reviewed ? ' (' + source.reviewed.label + ')' : ''}`).join('\n')}`;
}

function checkoutReport() {
    const { title, situation, reviewed, questions, recording, review, recordingGuide } = bugherdCheckout;
    return `## ${title}

${situation}

${questions.map(question => `### ${question.title}

${question.plan}

${question.evidence}

${question.sources.map(source => link(source.label, source.url)).join(' · ')}`).join('\n\n')}

${recording}

${review} A project admin can enable ${link('fix verification', KnownPages.FixVerification)} so a named reviewer can check the deployed change.

We checked monthly plans, capture guides and ${link('uier recording limits', recordingGuide)} on ${reviewed.label}.`;
}

function reviewExample(slug: CompetitorSlug) {
    const example = reviewCases[slug];
    if (!example) return [];
    const { heading, situation, review, alternative, vendorSource, uierSource, reviewed } = example;
    return [`## ${heading}

${situation}

**In uier.** ${review}

**In ${competitors[slug].name}.** ${alternative}

We checked ${link(vendorSource.label, vendorSource.url)} and ${link(uierSource.label, uierSource.url)} on ${reviewed.label}.`];
}

function pastelExamples() {
    return `## Reviewing two client websites

${pastelSites.situation}

**In uier.** ${pastelSites.review}

**In Pastel.** ${pastelSites.alternative}

${pastelSites.guests} We checked ${link('Pastel plans', pastelSites.plans)} and the ${link('Pastel FAQ', pastelSites.faq)} on ${pastelSites.reviewed.label}.

${link('See the Gredice website review', KnownPages.GrediceReviewGuide)}. ${pastelSites.garden}

## ${pastelEmail.title}

A fictional example based on published capabilities. ${pastelEmail.situation}

**In Pastel.** ${pastelEmail.alternative}

**In uier.** ${pastelEmail.review}`;
}

function ruttlExamples() {
    return `## Reviewing six pages with a client

${ruttlSite.situation}

**In uier.** ${ruttlSite.review}

**In ruttl.** ${ruttlSite.alternative}

Start a ${link('ruttl website review', ruttlSite.website)} with a URL and share a guest link. For a ${link('web app review', ruttlSite.webApp)}, install the script.

## ${ruttlBooking.title}

A fictional example based on published capabilities. ${ruttlBooking.situation}

**In ruttl.** ${ruttlBooking.alternative}

**In uier.** ${ruttlBooking.review}

${link('Preview a change', KnownPages.PinnedComments + '#preview-a-change')} · ${link('Verify a fix', KnownPages.FixVerification)}`;
}

function markerExamples() {
    return `## ${sidebarDemo.title}

A reviewer ${link('asked for open comment counts beside each project', KnownPages.Ai + '#sidebar-feedback-example')}. ${sidebarDemo.decision} In ${link('pull request 809', countSources.changes)}, we made the sidebar count only the open threads each person can read. See ${link('how we tested the sidebar change', KnownPages.PrivateCommentCountsGuide)}.

${link('Watch the 35-second test project demo (MP4, no audio)', sidebarDemo.video)} · ${link('English captions', sidebarDemo.captions)}

### Video transcript

${sidebarDemo.transcript.map(cue => `- ${cue.time} — ${cue.text}`).join('\n')}

### Read the tests

${sidebarDemo.test} ${link('API test', countSources.fixture)}

${sidebarDemo.browser} ${link('Browser test', countSources.browser)}

## ${markerBooking.title}

A fictional example based on published capabilities. ${markerBooking.situation}

**In Marker.io.** ${markerBooking.alternative} ${markerBooking.sources.map(source => link(source.label, source.url)).join(' · ')}

**In uier.** ${markerBooking.review} ${markerBooking.limits} ${link('Screen recording limits', markerBooking.recordingGuide)}

In a separate ${link('33-second restaurant demo on YouTube', markerBooking.restaurantDemo)}, a reviewer checks that the booking button moved above the opening hours.`;
}

const scope = 'uier compares documented capabilities. These are source reviews. An unverified feature may still be available.';
const overview = 'website-feedback-tools';
const alternatives = competitorSlugs.map(slug => competitors[slug]);
export const comparisonPages: DocumentPage[] = [
    {
        path: KnownPages.Compare,
        ...hubMetadata,
        body: () => `${link('Compare all seven tools', KnownPageLinks.comparison(overview))}

${uier.name} — ${uier.bestFor}

${competitorSlugs.map(slug => `- ${link(competitors[slug].name, KnownPageLinks.comparison(slug))} — ${competitors[slug].bestFor}`).join('\n')}`
    },
    {
        path: KnownPageLinks.comparison(overview),
        ...comparisonMetadata(overview)!,
        body: () => [scope,
            ...workflowChoices.map(choice => {
                const links = choice.comparisons.map(slug => link(`uier vs ${competitors[slug].name}`, KnownPageLinks.comparison(slug)));
                return `## ${choice.title}\n\n${choice.detail}\n\n${links.join(' · ')}`;
            }),
            `## ${reviewQuestion}\n\n${reviewAnswer}`,
            productDetails(uier, true),
            `Before self-hosting, check ${link('uier’s licenses and local sandbox limits', KnownPages.OpenSource)}.`,
            ...alternatives.map(product => productDetails(product, true))].join('\n\n')
    },
    ...competitorSlugs.map(slug => ({
        path: KnownPageLinks.comparison(slug),
        ...comparisonMetadata(slug)!,
        // The full guide already includes both products in the seven-tool matrix.
        coveredByOverview: true,
        body: () => [
            scope,
            ...(matrixPrompts[slug] ? [link('Compare all seven tools', KnownPageLinks.comparison(overview))] : []),
            ...(slug === 'bugherd' ? [checkoutReport()] : []),
            ...(slug === 'marker-io' ? [markerExamples()] : []),
            ...(slug === 'pastel' ? [pastelExamples()] : []),
            ...(slug === 'ruttl' ? [ruttlExamples()] : []),
            ...reviewExample(slug),
            ...[uier, competitors[slug]].map(product => productDetails(product, false, siteChoices[slug]?.reviewed ?? pricingReview))
        ].join('\n\n')
    }))
];
