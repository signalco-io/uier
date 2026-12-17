import { brand } from '@uier/brand';
import { KnownPageLinks, KnownPages } from '../knownPages';

const html = 'text/html';
const markdown = 'text/markdown';
const qualityValue = /^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/;
// Keep separators inside quoted parameter values with their field.
const mediaRanges = /(?:[^,"]|"(?:[^"\\]|\\.)*")+/g;
const mediaParameters = /(?:[^;"]|"(?:[^"\\]|\\.)*")+/g;

/** Match each representation's most specific media range before comparing quality values. */
export function preferredSiteMediaType(accept: string | null): typeof html | typeof markdown | null {
    if (!accept?.trim()) return html;
    const ranges = (accept.match(mediaRanges) ?? []).flatMap((range, position) => {
        const [rawType, ...parameters] = range.match(mediaParameters) ?? [];
        const type = rawType?.trim().toLowerCase();
        if (type !== html && type !== markdown && type !== 'text/*' && type !== '*/*') return [];
        let quality = 1;
        let specificity = type === '*/*' ? 0 : type === 'text/*' ? 2 : 4;
        for (const parameter of parameters) {
            const [name, value] = parameter.split('=').map(part => part.trim().toLowerCase());
            if (name === 'q' && value && qualityValue.test(value)) quality = Number(value);
            else if (name === 'charset' && (value === 'utf-8' || value === '"utf-8"')) specificity += 1;
            else return [];
        }
        return [{ type, quality, specificity, position }];
    }).sort((a, b) => b.specificity - a.specificity);
    const unmatched = { quality: 0, specificity: -1, position: Infinity };
    const select = (type: typeof html | typeof markdown) =>
        ranges.find(range => range.type === type || range.type === 'text/*' || range.type === '*/*') ?? unmatched;
    const htmlMatch = select(html);
    const markdownMatch = select(markdown);
    if (markdownMatch.quality > htmlMatch.quality || (markdownMatch.quality > 0
        && markdownMatch.quality === htmlMatch.quality
        && (markdownMatch.specificity > htmlMatch.specificity
            || (markdownMatch.specificity === htmlMatch.specificity && markdownMatch.position < htmlMatch.position)))) return markdown;
    return htmlMatch.quality > 0 ? html : null;
}

export const markdownContentType = `${markdown}; charset=utf-8`;

const siteLink = (path: string) => new URL(path, brand.url).href;

export const landingMarkdown = `# ${brand.name}

${brand.tagline} ${brand.shortDescription}

## What it does

- [Pin comments](${siteLink(KnownPages.PinnedComments)}) to an element, an area, or selected text on the page.
- [Capture screenshots and context](${siteLink(KnownPages.Screenshots)}) with feedback. Omit a screenshot before posting or redact a saved one later.
- [Triage feedback](${siteLink(KnownPages.FeedbackTriage)}) in an inbox or on a board. Reply, assign work, and ask reviewers to verify fixes.
- [Check a page](${siteLink(KnownPages.PageChecks)}) for accessibility and SEO issues and turn findings into comments.
- [Review file versions](${siteLink(KnownPageLinks.comparison('website-feedback-tools'))}) with anchored feedback and named approvals. Guest review of interactive HTML prototypes is in preview.

## Get started

Try the review toolbar on the [home page](${siteLink(KnownPages.Landing)}). To review your own site, [open the app](${siteLink(KnownPages.App)}) and follow the [installation guides](${siteLink(KnownPages.Guides)}), or install the [browser extension](${siteLink(KnownPages.BrowserExtension)}).

Installation guides for [HTML](${siteLink(KnownPages.HtmlGuide)}), [Next.js](${siteLink(KnownPages.NextJsGuide)}), [React](${siteLink(KnownPages.ReactGuide)}), [WordPress](${siteLink(KnownPages.WordPressGuide)}), [Webflow](${siteLink(KnownPages.WebflowGuide)}) and [Shopify](${siteLink(KnownPages.ShopifyGuide)}).

${brand.pricing}

## Connect your tools

- [uier developer portal](${siteLink(KnownPages.DeveloperTools)}) for authentication and integration quickstarts.
- [uier MCP server](${siteLink(KnownPages.McpServer)}) for coding agents that need feedback and its page context.
- [uier REST API](${siteLink(KnownPages.DeveloperApi)}) for custom feedback integrations.
- [Agent instructions](${siteLink('/llms.txt')}) for when to use uier and which interface to call.

[Privacy policy](${siteLink(KnownPages.LegalPrivacyPolicy)})
`;

export const notFoundMarkdown = `# Page not found

The link may be old or mistyped, or the page may have moved.

- [Agent instructions](${siteLink('/llms.txt')})
- [Site map](${siteLink('/sitemap.xml')})
`;
