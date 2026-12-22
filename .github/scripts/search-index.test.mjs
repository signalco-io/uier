import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { changedUrls, contentHash, datePages, stampSitemap, publicUrl, validateManifest, submit, config } from './search-index.mjs';

const revision = 'a'.repeat(40);
const manifest = entries => ({ version: 1, revision, pages: entries.map(([path, content]) => ({ url: `https://uier.io${path}`, hash: contentHash(content) })) });
const page = (text, extra = '') => `<head><title>uier</title>${extra}</head><body><main><p>${text}</p><a href="/guides">Guides</a></main></body>`;

function compareOutput(t, previous, current) {
    const dir = mkdtempSync(join(tmpdir(), 'uier-search-index-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const before = join(dir, 'before.json');
    const after = join(dir, 'after.json');
    writeFileSync(before, JSON.stringify(previous));
    writeFileSync(after, JSON.stringify(current));
    return execFileSync(process.execPath,
        [fileURLToPath(new URL('./search-index.mjs', import.meta.url)), 'compare', before, after],
        { encoding: 'utf8', stdio: 'pipe' });
}

test('semantic hashes ignore framework code, CSS, class changes and social-card build keys', () => {
    const a = page('Review a site', '<meta property="og:image" content="https://uier.io/guides/opengraph-image?abcdef123"/><style>.x{color:red}</style>');
    const b = page('Review a site', '<meta property="og:image" content="https://uier.io/guides/opengraph-image?987654fed"/><script>randomBuildId=2</script>');
    assert.equal(contentHash(a), contentHash(b.replace('<main>', '<main class="other">')));
    assert.notEqual(contentHash(a), contentHash(a.replace('Review a site', 'Review a client site')));
    assert.notEqual(contentHash(a), contentHash(a.replace('href="/guides"', 'href="/security"')));
});

test('JSON-LD and metadata changes notify search engines', () => {
    const a = page('Review', '<script type="application/ld+json">{"name":"uier"}</script>');
    assert.notEqual(contentHash(a), contentHash(a.replace('"uier"', '"signalco"')));
    assert.notEqual(contentHash(a), contentHash(a.replace('<title>uier', '<title>Guides')));
});

test('editorial changes advance only the affected dates, including a return to older copy', () => {
    const make = (path, html) => ({ url: 'https://uier.io' + path, hash: contentHash(html), editorialHash: contentHash(html, true) });
    const home = make('/', page('Welcome'));
    const guide = make('/guides', page('Step 1'));
    const history = { '/': { editorialHash: home.editorialHash, lastmod: '2025-01-10' } };
    const previous = { version: 1, revision, pages: [{ ...home, lastmod: '2025-01-10' }, { ...guide, lastmod: '2025-01-15' }] };
    const shell = make('/', page('Welcome').replace('</body>', '<footer>Revised footer</footer></body>'));
    assert.notEqual(home.hash, shell.hash);
    const edited = make('/guides', page('Step 1').replace('href="/guides"', 'href="/compare"'));
    const dates = datePages([shell, edited, make('/contact', page('Contact'))], previous, '2025-02-01', history);
    assert.deepEqual(dates.map(p => p.lastmod), ['2025-01-10', '2025-02-01', '2025-02-01']);
    const republished = datePages([home], { ...previous, pages: [make('/', page('New welcome'))] }, '2025-03-01', history);
    assert.equal(republished[0].lastmod, '2025-03-01');
    assert.notEqual(home.editorialHash, make('/', page('Welcome').replace('<title>uier', '<title>Changed')).editorialHash);
    assert.deepEqual(changedUrls(previous, { ...previous, pages: [{ ...home, lastmod: '2025-01-16' }, guide] }), []);
});

test('legacy and offline builds use history only for an exact match and never invent a date', () => {
    const legacy = manifest([['/', page('Original')]]);
    const original = { ...legacy.pages[0], editorialHash: contentHash(page('Original'), true) };
    const history = { '/': { editorialHash: original.editorialHash, lastmod: '2025-01-01' } };
    assert.equal(datePages([original], legacy, '2025-01-02', history)[0].lastmod, '2025-01-01');
    assert.equal(datePages([original], legacy, '2025-01-02', {})[0].lastmod, undefined);
    const edited = { ...original, hash: contentHash(page('Revised')), editorialHash: contentHash(page('Revised'), true) };
    assert.equal(datePages([edited], null, undefined, history)[0].lastmod, undefined);
    assert.equal(datePages([edited], legacy, '2025-01-02', history)[0].lastmod, '2025-01-02');
    assert.equal(datePages([original], null, undefined, history)[0].lastmod, '2025-01-01');
});

test('sitemap stamping is repeatable and omits live status and unknown dates', () => {
    const input = '<url><loc>https://uier.io</loc></url><url><loc>https://uier.io/status</loc></url>';
    const dates = new Map([['https://uier.io/', '2025-02-28']]);
    const output = stampSitemap(input, dates);
    assert.equal(output, input.replace('</loc>', '</loc><lastmod>2025-02-28</lastmod>'));
    assert.equal(stampSitemap(output, dates), output);
    assert.equal(stampSitemap(output, new Map()), input);
    for (const lastmod of ['2025-02-29', '9999-12-31', '2025-01-01</lastmod>', null]) {
        const before = manifest([['/', page('Existing')]]);
        before.pages[0].lastmod = lastmod;
        assert.throws(() => validateManifest(before), /Invalid search manifest page/);
        assert.throws(() => stampSitemap(input, new Map([['https://uier.io/', lastmod]])), /Invalid sitemap date/);
    }
});

test('only exact public canonical addresses can enter a manifest', () => {
    for (const value of ['https://other.example/', 'http://uier.io/', 'https://uier.io/app', 'https://uier.io/app/projects/private',
        'https://uier.io/api/comments', 'https://uier.io/notifications', 'https://uier.io/review-session', 'https://uier.io/og/sign-in',
        'https://uier.io/guides?token=secret', 'https://uier.io/#secret', 'https://user:password@uier.io/', 'https://uier.io/%61pp'])
        assert.throws(() => publicUrl(value), value);
    assert.equal(publicUrl('https://uier.io/guides/nextjs'), 'https://uier.io/guides/nextjs');
    const valid = manifest([['/', 'home']]);
    assert.throws(() => validateManifest({ ...valid, pages: [] }));
    assert.throws(() => validateManifest({ ...valid, pages: [...valid.pages, ...valid.pages] }));
    assert.throws(() => validateManifest({ ...valid, revision: 'unknown' }));
});

test('the diff includes additions, edits and removals, and excludes unchanged pages', () => {
    const before = manifest([['/', 'home'], ['/brand', 'old'], ['/security', 'removed']]);
    const after = manifest([['/', 'home'], ['/brand', 'new'], ['/guides', 'added']]);
    assert.deepEqual(changedUrls(before, after), ['https://uier.io/brand', 'https://uier.io/guides', 'https://uier.io/security']);
    assert.deepEqual(changedUrls(null, after), after.pages.map(p => p.url).sort());
});

test('unchanged deployments make no external submission', async () => {
    const current = manifest([['/', 'home']]);
    assert.deepEqual(await submit(current, current, revision, () => { throw new Error('Unexpected request'); }), { status: 'unchanged', count: 0 });
});

test('the workflow skips notification for identical public content in a new revision', t => {
    const before = manifest([['/', page('Review', '<script>oldBuild()</script>')]]);
    const current = { ...manifest([['/', page('Review', '<script>newBuild()</script>')]]), revision: 'b'.repeat(40) };
    assert.equal(compareOutput(t, before, current), 'changed=false\n');
});

test('the workflow enables notification for added, edited, removed and first-deployment public pages', t => {
    const before = manifest([['/', 'home'], ['/brand', 'brand']]);
    for (const current of [
        manifest([['/', 'home'], ['/brand', 'brand'], ['/guides', 'guide']]),
        manifest([['/', 'updated home'], ['/brand', 'brand']]),
        manifest([['/', 'home']]),
    ]) assert.equal(compareOutput(t, before, current), 'changed=true\n');
    assert.equal(compareOutput(t, null, before), 'changed=true\n');
});

test('the workflow comparison fails instead of skipping on invalid manifests', t => {
    const valid = manifest([['/', 'home']]);
    assert.throws(() => compareOutput(t, { ...valid, revision: 'invalid' }, valid));
    assert.throws(() => compareOutput(t, valid, { ...valid, pages: [] }));
});

test('submission verifies the deployed revision and public proof before sending only the diff', async () => {
    const before = manifest([['/', 'home']]);
    const current = manifest([['/', 'home'], ['/guides', 'guide']]);
    let calls = 0;
    const fetcher = async (url, options) => {
        calls++;
        if (url === config.keyLocation) return new Response(`${config.key}\n`);
        assert.equal(url, 'https://api.indexnow.org/indexnow');
        assert.equal(options.method, 'POST');
        assert.equal(options.redirect, 'error');
        assert.deepEqual(JSON.parse(options.body), { ...config, urlList: ['https://uier.io/guides'] });
        return new Response(null, { status: 202 });
    };
    assert.deepEqual(await submit(before, current, revision, fetcher), { status: 'key-validation-pending', count: 1 });
    assert.equal(calls, 2);
    await assert.rejects(submit(before, current, 'b'.repeat(40), fetcher), /another commit/);
    assert.equal(calls, 2);
    await assert.rejects(submit(before, current, revision, async () => new Response('wrong key')), /key does not match/);
    await assert.rejects(submit(before, current, revision, async url => url === config.keyLocation
        ? new Response(config.key) : new Response(null, { status: 429 })), /HTTP 429/);
});
