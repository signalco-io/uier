import { markdownContentType, notFoundMarkdown } from '@/src/lib/siteMarkdown';

export function GET() {
    return new Response(notFoundMarkdown, {
        status: 404,
        headers: {
            'Content-Type': markdownContentType,
            'Vary': 'Accept',
            'Cache-Control': 'no-store'
        }
    });
}
