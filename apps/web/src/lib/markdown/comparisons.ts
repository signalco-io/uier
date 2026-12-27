import {
    comparisonMetadata, competitorSlugs, competitors, dimensions, hubMetadata, overviewReview, pricingReview,
    reviewAnswer, reviewQuestion, uier, workflowChoices, type Product
} from '../../components/marketing/comparisons/content';
import { KnownPageLinks, KnownPages } from '../../knownPages';
import { link, type DocumentPage } from './document';

function productDetails(product: Product, overview = false) {
    const review = overview ? overviewReview : pricingReview;
    const { label, detail, source } = product.access;
    const limits = overview ? ` ${detail}${source ? ' ' + link(source.label, source.url) + '.' : ''}` : '';
    const facts = dimensions.map(({ id, name }) => {
        const fact = product.facts[id];
        const label = fact.source ? link(fact.label, fact.source) : fact.label;
        const extra = fact.additionalSource;
        return `- **${name}.** ${label}. ${fact.detail}${extra ? ' ' + link(extra.label, extra.url) : ''}`;
    });
    return `## ${product.name}

${product.bestFor}

${product.setup}

${overview ? '**' + label + '** · ' : ''}${link('Monthly pricing', product.pricingUrl)} checked on ${review.label}. ${product.monthlyPlan}${limits} ${product.pricing}

${link('Integrations', product.integrationUrl)}. ${product.integrations}

${facts.join('\n')}

### Sources checked on ${product.reviewed.label} unless dated separately

${product.sources.map(source => `- ${link(source.label, source.url)}${source.reviewed ? ' (' + source.reviewed.label + ')' : ''}`).join('\n')}`;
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
            ...(slug === 'marker-io' ? [
                link('Compare all seven tools', KnownPageLinks.comparison(overview)),
                `A reviewer asked for open comment counts beside each project. See ${link('how we tested the sidebar change', KnownPages.PrivateCommentCountsGuide)} so each reviewer’s count includes only comments they can see.`
            ] : []),
            productDetails(uier), productDetails(competitors[slug])
        ].join('\n\n')
    }))
];
