import { expect, test } from '@playwright/test';
import { brand } from '@uier/brand';
import { BufferSource, Input, MP4 } from 'mediabunny';
import { countSources } from '../src/lib/guides/privateCommentCounts';

test('report access and survey examples keep their scope and sources in HTML and Markdown', async ({ request }) => {
    for (const [slug, phrases] of Object.entries({
        userback: [
            'May 3', 'collection time empties the basket', 'June 3', 'locks each one after seven days', 'upgrade to Team',
            'Feedback in customer projects stays until deleted', 'https://userback.io/pricing/', '/security'
        ],
        usersnap: [
            'If your plan includes conditional surveys', 'Did you find the allergy filter?', 'Where did you look?',
            '375 pixels wide', 'With fix verification enabled', 'Confirm fix', 'Still needs work',
            'https://help.usersnap.com/docs/survey', '/features/fix-verification'
        ]
    })) {
        for (const accept of ['text/html', 'text/markdown']) {
            const response = await request.get(`/compare/${slug}`, { headers: { Accept: accept, 'User-Agent': 'Googlebot' } });
            expect(response.headers()['content-type']).toContain(accept);
            const body = await response.text();
            const choice = accept === 'text/html'
                ? body.match(/<section id="choose"[\s\S]*?<\/section>/)?.[0]
                : body.split('\n## uier\n')[0];
            for (const phrase of [...phrases, '28 December 2026']) expect(choice, slug).toContain(phrase);
        }
    }
});

test('unknown comparison slugs return a real 404', async ({ request }) => {
    for (const path of ['/compare/unknown', '/compare/bugherd-alternative', '/compare/pastel/unknown'])
        expect((await request.get(path)).status(), path).toBe(404);
});

test('both comparison tables document Pastel HTML uploads and the agent workflow', async ({ request }) => {
    for (const path of ['/compare/pastel', '/compare/website-feedback-tools']) {
        const response = await request.get(path, { headers: { 'User-Agent': 'Googlebot' } });
        expect(response.status(), path).toBe(200);
        const html = await response.text();
        expect(html).toContain('HTML prototype as a single file, folder or ZIP');
        expect(html).toContain('same canvas link across revisions');
        expect(html).toContain('upload an HTML revision');
        expect(html).toContain('href="https://help.usepastel.com/en/articles/17629923-get-feedback-on-html-files-upload-directly-from-your-ai-agent"');
        expect(html).toContain('href="https://help.usepastel.com/en/articles/16399713-connect-your-ai-agent-to-pastel-mcp-server"');
    }
});

test('comparison HTML links the scoped file proof and approval claims', async ({ request }) => {
    const docs = 'https://github.com/signalco-io/uier/blob/main/apps/web/docs';
    for (const path of ['/compare/pastel', '/compare/website-feedback-tools']) {
        const response = await request.get(path, { headers: { 'User-Agent': 'Googlebot' } });
        expect(response.status(), path).toBe(200);
        const html = await response.text();
        expect(html).toContain('Six format families, enabled per project');
        expect(html).toContain('Images, searchable PDFs, selected Figma frames, MP4, ProRes MOV and WebM video, uploaded EML, and interactive HTML from ZIP uploads.');
        expect(html).toContain('Guest review of HTML ZIP uploads is in preview.');
        expect(html).toContain('PDF previews are sanitized. Authorized reviewers can download the original separately.');
        expect(html).toContain('HTML runs on an isolated host. Email is upload-only. Inbound SMTP is unavailable.');
        expect(html).toContain('Reviewing a finished fix');
        expect(html).toContain('Approving a file version');
        expect(html).toContain('Required reviewers each approve or request changes on the whole file version.');
        expect(html).toContain('Set an optional deadline for the round.');
        expect(html).toContain('No task due dates.');
        expect(html).toContain(`href="${docs}/proof-api.md#format-settings-and-processing"`);
        expect(html).toContain(`href="${docs}/proof-api.md#version-approvals-and-review-record"`);
        expect(html).toContain(`href="${docs}/proof-viewer.md"`);
        expect(html).not.toContain('No file proofing');
    }
});

test('comparison caveats and official evidence are present in crawler HTML', async ({ request }) => {
    const response = await request.get('/compare/website-feedback-tools', { headers: { 'User-Agent': 'Googlebot' } });
    expect(response.status()).toBe(200);
    const html = await response.text();
    for (const text of ['Not supported', 'Not verified', 'Selected paid plans', 'desktop Safari', 'Asset-version approval', 'Written by uier.'])
        expect(html).toContain(text);
    for (const domain of ['bugherd.com', 'marker.io', 'usersnap.com', 'usepastel.com', 'userback.io', 'www.ruttl.com'])
        expect(html).toContain(`href="https://${domain}/`);
    expect(/<time\b[^>]*datetime="2026-12-10"/i.test(html)).toBe(true);
    expect(/<time\b[^>]*datetime="2026-11-19"/i.test(html)).toBe(true);
    expect(html).toContain('href="/features/pinned-comments#preview-a-change"');
    expect(html).toContain('edit mode is unavailable in web app projects');
    expect(html).not.toContain('No live site editing');
    expect(html).toContain('Custom statuses and labels');
    expect(html).toContain('use the project-scoped REST API for a custom integration');
    expect(html).toContain('href="/developers/api"');
    expect(html).not.toContain('no custom statuses');
    expect(html).not.toContain('1,000 recent threads');
});

test('new alternatives publish their own evidence and canonical HTML', async ({ request }) => {
    for (const [slug, name, evidence] of [
        ['userback', 'Userback', 'https://docs.userback.io/docs/userback-mcp'],
        ['ruttl', 'ruttl', 'https://www.ruttl.com/mcp']
    ]) {
        const response = await request.get(`/compare/${slug}?source=audit`, { headers: { 'User-Agent': 'Googlebot' } });
        expect(response.status()).toBe(200);
        const html = await response.text();
        expect(html).toContain(`uier vs ${name}`);
        expect(html).toContain(`rel="canonical" href="https://uier.io/compare/${slug}"`);
        expect(html).toContain(`href="${evidence}"`);
        expect(html).toContain('A fictional example, not a customer result.');
        expect(html).toContain('href="/guides/mcp"');
        expect(/<time\b[^>]*datetime="2026-12-10"/i.test(html)).toBe(true);
    }
});

test('refreshed competitor claims retain their availability limits in the pair and matrix', async ({ request }) => {
    const matrix = await (await request.get('/compare/website-feedback-tools')).text();
    const claims = {
        bugherd: ['BugHerd keeps replays for 30 days.', 'up to 20 seconds per replay', 'up to 40 seconds before a report', 'https://bugherd.com/feature/session-replay', 'https://support.bugherd.com/en/articles/18485901-session-replay', 'Console logs on Premium and above', 'Network request capture remains unverified.', 'A separate beta lets selected organizations publish interactive HTML prototypes through MCP'],
        'marker-io': ['No built-in screen recording', 'All customers can use MCP', 'content errors and broken links', 'Dedicated SEO and GEO checks are listed as coming soon'],
        usersnap: ['The pricing table lists console capture on every tier.', 'Help calls the widget recorder gated'],
        pastel: ['sending a test email to a unique address or uploading an EML file', 'per canvas version on any plan, including Free'],
        userback: ['The Feature Portal, including voting, is a paid Team add-on'],
        ruttl: ['automatic browser, operating system and screen-size capture for visual bug reports']
    };
    for (const [slug, phrases] of Object.entries(claims)) {
        const response = await request.get(`/compare/${slug}`);
        expect(response.status(), slug).toBe(200);
        const html = await response.text();
        for (const phrase of phrases) {
            expect(html, slug).toContain(phrase);
            expect(matrix, slug).toContain(phrase);
        }
    }
});

test('the overview distinguishes ongoing access from trials in crawlable HTML and Markdown', async ({ request }) => {
    const path = '/compare/website-feedback-tools';
    const html = (await (await request.get(path, { headers: { 'User-Agent': 'Googlebot' } })).text())
        .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '');
    const markdown = await (await request.get(path, { headers: { Accept: 'text/markdown' } })).text();
    const pricing = html.match(/<section id="pricing"[\s\S]*?<\/section>/)?.[0] ?? '';
    const rows = [...pricing.matchAll(/<dt\b[\s\S]*?<\/dd>/g)].map(row => row[0].replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim());
    expect(rows).toHaveLength(7);
    for (const [name, access, limit] of [
        ['uier', 'Free', 'Feedback in customer projects stays until deleted'],
        ['BugHerd', 'Free trial', 'trial lasts seven days'],
        ['Marker.io', 'Free trial', 'trial lasts 15 days'],
        ['Usersnap', 'Free trial', 'widget or survey do not need a seat'],
        ['Pastel', 'Free', 'archive the active canvas first'],
        ['Userback', 'Free', 'feedback replay at $119 a month'],
        ['ruttl', 'Free', 'Basic allows five pages']
    ] as const) {
        const row = rows.find(text => text.startsWith(name + ' '));
        expect(row, name).toContain(`${name} ${access} `);
        if (access === 'Free') expect(row, name).not.toContain('Free trial');
        expect(row, name).toContain(limit);
        expect(markdown, name).toContain(limit);
    }
    for (const text of ['Can two people review two sites and return next month?', 'up to 2.5 minutes before a report', 'Userback needs its widget installed', '27 December 2026']) {
        expect(html).toContain(text);
        expect(markdown).toContain(text);
    }
    expect(pricing).toContain('href="/security"');
    expect(markdown).toContain('https://uier.io/security');
    for (const slug of ['marker-io', 'bugherd', 'pastel', 'ruttl', 'usersnap', 'userback'])
        expect(markdown).toContain(`https://uier.io/compare/${slug}`);
});

test('the Marker.io comparison exposes the sidebar demo, transcript and tests to crawlers', async ({ request }) => {
    const path = '/compare/marker-io';
    const html = (await (await request.get(path, { headers: { 'User-Agent': 'Googlebot' } })).text())
        .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '');
    const markdown = await (await request.get(path, { headers: { Accept: 'text/markdown' } })).text();
    const example = html.match(/<section id="sidebar-example"[\s\S]*?<\/section>/)?.[0] ?? '';
    expect(html).toContain('href="#sidebar-example"');
    expect(html.indexOf(example)).toBeLessThan(html.indexOf('<section id="example"'));
    const video = example.match(/<video\b[^>]*>/)?.[0] ?? '';
    expect(video).toMatch(/\bcontrols\b/);
    expect(video).not.toMatch(/\bautoplay\b/i);
    expect(video).toContain('poster="/compare/sidebar-counts.jpg"');
    for (const asset of ['/compare/sidebar-counts.mp4', '/compare/sidebar-counts.vtt']) {
        expect(example).toContain(`src="${asset}"`);
        expect(markdown).toContain(`https://uier.io${asset}`);
    }
    for (const text of ['Video transcript', 'Make private', 'Make public', countSources.changes, countSources.fixture, countSources.browser]) {
        expect(example).toContain(text);
        expect(markdown).toContain(text);
    }
});

test('the sidebar demo serves a silent 35-second video, poster and timed captions', async ({ request }) => {
    const asset = async (extension: string, type: string) => {
        const response = await request.get(`/compare/sidebar-counts.${extension}`);
        expect(response.status(), extension).toBe(200);
        expect(response.headers()['content-type']).toContain(type);
        return response.body();
    };
    const input = new Input({ source: new BufferSource(await asset('mp4', 'video/mp4')), formats: [MP4] });
    try {
        expect(await input.getPrimaryVideoTrack()).not.toBeNull();
        expect(await input.getAudioTracks()).toHaveLength(0);
        expect(await input.computeDuration()).toBeCloseTo(35, 1);
    } finally { input.dispose(); }
    const poster = await asset('jpg', 'image/jpeg');
    expect(poster.subarray(0, 3).toString('hex')).toBe('ffd8ff');
    const captions = (await asset('vtt', 'text/vtt')).toString();
    expect(captions).toMatch(/^WEBVTT/);
    expect(captions).toMatch(/00:00\.000 --> /);
    expect(captions).toMatch(/ --> (?:00:)?00:35\.000/);
});

test('each alternative publishes specific metadata, a worked example and dated monthly plan evidence', async ({ request }) => {
    const crawl = async (slug: string) => {
        const response = await request.get(`/compare/${slug}`, { headers: { 'User-Agent': 'Googlebot' } });
        expect(response.status(), slug).toBe(200);
        return (await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '');
    };
    const matrix = await crawl('website-feedback-tools');
    const descriptions = new Set<string>();
    for (const [slug, name, plan, example, url] of [
        ['bugherd', 'BugHerd', 'Standard costs $50 a month for five members', 'The booking deadline changes', 'https://bugherd.com/pricing'],
        ['marker-io', 'Marker.io', 'Starter costs $59 a month for three team members', 'A booking fails', 'https://marker.io/pricing'],
        ['usersnap', 'Usersnap', 'Starter costs €49 a month for two dashboard seats', 'Customers cannot find the menu filter', 'https://usersnap.com/pricing'],
        ['pastel', 'Pastel', 'Pro costs $35 a month for two users', 'The launch email needs a second approval', 'https://usepastel.com/plans'],
        ['userback', 'Userback', 'Team costs $49 a month for five sites', 'A checkout report', 'https://userback.io/pricing/'],
        ['ruttl', 'ruttl', 'Pro costs $18 per user per month', 'A client wants to show a layout change', 'https://www.ruttl.com/pricing']
    ] as const) {
        const html = await crawl(slug);
        const description = html.match(/<meta name="description" content="([^"]+)"/)?.[1];
        if (slug === 'marker-io') {
            expect(html).toContain('<title>Marker.io vs uier — pricing, bug reports and session replay</title>');
            expect(description).toContain('free for pinned feedback and fix verification');
            expect(description).toContain('session replay and network logs for $199/month billed monthly');
            const header = html.match(/<main\b[^>]*>[\s\S]*?<\/header>/)?.[0];
            expect(header).toContain('href="/compare/website-feedback-tools"');
            const beforeExample = html.split('<section id="example"')[0];
            expect(beforeExample).toContain('href="/guides/private-comment-counts"');
            expect(beforeExample).toContain('uier cannot replay events from before the report');
            expect(beforeExample).toContain('Team costs $199 a month for 15');
            for (const page of [html, matrix])
                expect(page).not.toContain('pricing table marks it coming soon');
        } else if (slug === 'pastel') {
            const title = 'Pastel (UsePastel) alternative for client website reviews · uier';
            expect(html).toContain(`<title>${title}</title>`);
            expect(html).toContain(`property="og:title" content="${title}"`);
            expect(description).toContain('one active canvas for a whole site');
            const choice = html.match(/<section id="choose"[\s\S]*?<\/section>/)?.[0];
            expect(choice).toMatch(/<time\b[^>]*datetime="2026-12-27"/i);
            const response = await request.get('/compare/pastel', { headers: { Accept: 'text/markdown' } });
            expect(response.headers()['content-type']).toContain('text/markdown');
            const markdown = await response.text();
            expect(markdown.match(/checked on 27 December 2026/g)).toHaveLength(2);
            for (const page of [html, markdown]) {
                expect(page).toContain(example);
                const decision = page.split(example)[0];
                for (const text of [
                    'Create a project for each website', 'One canvas covers both restaurant pages',
                    'archive that canvas before opening one for the hotel', 'Pastel Free includes approvals',
                    'The reply and checks are proposals.', '/guides/gredice-website-review',
                    '/compare/website-feedback-tools', 'https://usepastel.com/faq', url
                ]) expect(decision).toContain(text);
            }
        } else if (slug === 'ruttl') {
            const title = 'Free ruttl alternative for client website feedback · uier';
            expect(html).toContain(`<title>${title}</title>`);
            expect(html).toContain(`property="og:title" content="${title}"`);
            expect(description).toContain('ruttl Basic’s five-page limit');
            const response = await request.get('/compare/ruttl', { headers: { Accept: 'text/markdown' } });
            expect(response.headers()['content-type']).toContain('text/markdown');
            const markdown = await response.text();
            expect(markdown.match(/checked on 28 December 2026/g)).toHaveLength(2);
            for (const page of [html, markdown]) {
                expect(page).toContain(example);
                const decision = page.split(example)[0];
                for (const text of [
                    'Home, Menu, Booking, Events, About and Contact', 'pin comments on all six pages',
                    'Basic covers one project with five pages', 'Contact as the sixth page',
                    '/compare/website-feedback-tools', 'https://www.ruttl.com/features/comment-on-website',
                    'https://www.ruttl.com/features/review-web-applications'
                ]) expect(decision).toContain(text);
                for (const text of [
                    'Basic allows five pages', 'The pricing card and table disagree.', 'Book now',
                    '/features/pinned-comments#preview-a-change', '/features/fix-verification'
                ]) expect(page).toContain(text);
            }
        } else {
            expect(html).toContain(`<title>Free ${name} alternative for `);
        }
        expect(description).toContain(name);
        descriptions.add(description!);
        expect(html).toContain(example);
        expect(html).toContain('There is no built-in importer for');
        if (slug === 'usersnap' || slug === 'bugherd')
            expect(html).toContain(`Try the ${name} tour`);
        else expect(html).not.toContain('In the public tour');
        for (const page of [html, matrix]) {
            const pricing = page.match(/<section id="pricing"[\s\S]*?<\/section>/)?.[0];
            const checked = page === matrix || slug === 'pastel' ? '2026-12-27' : slug === 'ruttl' ? '2026-12-28' : '2026-12-17';
            expect(pricing?.match(/<time\b[^>]*datetime="([^"]+)"/i)?.[1]).toBe(checked);
            expect(pricing).toContain(brand.pricing);
            expect(pricing).toContain(plan);
            expect(pricing).toContain(`href="${url}"`);
        }
    }
    expect(descriptions.size).toBe(6);
});
