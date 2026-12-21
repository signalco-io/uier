import { brand } from '@uier/brand';

export type DocumentPage = { path: string; title: string; description: string; body: () => string; coveredByOverview?: boolean };

export const link = (label: string, href: string) => `[${label}](${new URL(href, brand.url).href})`;
export const code = (language: string, text: string) => `\`\`\`${language}\n${text}\n\`\`\``;

export function renderPage(page: DocumentPage) {
    return `# ${page.title}\n\n${page.description}\n\n${page.body()}\n\n${link('View on uier', page.path)}\n`;
}
