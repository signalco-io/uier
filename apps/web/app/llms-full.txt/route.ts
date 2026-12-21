import { instructions } from '@/src/lib/markdown/instructions';
import { renderPage } from '@/src/lib/markdown/document';
import { fullGuidePages } from '@/src/lib/markdown/pages';
import { landingMarkdown } from '@/src/lib/siteMarkdown';

export async function GET() {
    const sections = [instructions, landingMarkdown, ...(await fullGuidePages()).map(renderPage)];
    return new Response(sections.join('\n---\n\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
