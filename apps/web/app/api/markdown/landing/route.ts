import { landingMarkdown, markdownContentType } from '@/src/lib/siteMarkdown';

// A distinct prerender keeps the CDN's HTML and Markdown cache keys independent.
export function GET() {
    return new Response(landingMarkdown, {
        headers: {
            'Content-Type': markdownContentType,
            'Vary': 'Accept',
            'Cache-Control': 'no-cache',
            'Vercel-CDN-Cache-Control': 'public, s-maxage=3600'
        }
    });
}
