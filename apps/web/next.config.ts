import type { NextConfig } from 'next';
import { withBotId } from 'botid/next/config';
import { createSecureHeaders } from 'next-secure-headers';
import { botIdHeaders } from './src/lib/botIdProxy';
import { combineSecureHeaders, permissionsPolicy } from './src/lib/secureHeaders';

// Only this host can skip proxy.ts. CI builds without the runtime storage environment,
// so the public CSP needs the same exact Blob origin as the deployed screenshot service.
const publicHost = { type: 'host', value: 'uier\\.io' } as const;
const publicBlob = 'https://uierimages95586b273e.blob.core.windows.net';
const publicHeaders = [
    ...createSecureHeaders(combineSecureHeaders(['uier.io'], false, false, [{
        connectSrc: ['wss://uier.io', publicBlob], imgSrc: [publicBlob], mediaSrc: [publicBlob]
    }])),
    { key: 'Permissions-Policy', value: permissionsPolicy },
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' }
];

// `pnpm dev` serves the toolbar's watch build on the port after this app's (PORT, default 4004;
// packages/toolbar `dev:serve`), so several checkouts can each run their own pair.
const toolbarDevOrigin = `http://localhost:${Number(process.env.PORT || 4004) + 1}`;

const proofProcessorAssets = [
    './node_modules/pdfjs-dist/{cmaps,standard_fonts,wasm}/**/*',
    './node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs',
    './node_modules/geist/dist/fonts/geist-sans/Geist-Regular.ttf',
    './node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
    '../../node_modules/.pnpm/tesseract.js-core@*/node_modules/tesseract.js-core/*.wasm',
    './node_modules/tesseract.js/src/**/*'
];

const nextConfig: NextConfig = {
    cacheComponents: true,
    partialPrefetching: true,
    experimental: {
        // Dedicated local/CI test artifacts only. Deployment builds never include the lock API.
        exposeTestingApiInProductionBuild: process.env.UIER_INSTANT_TEST === '1'
            && !process.env.VERCEL && !process.env.VERCEL_ENV && !process.env.UIER_DEPLOYMENT_ENV,
    },
    reactStrictMode: true,
    env: {
        // The deployment environment (production or preview), inlined at build time: the deploy
        // workflow sets UIER_DEPLOYMENT_ENV for `vercel build` (the project exposes no Vercel system
        // variables). Read it with `deploymentEnvironment()` (src/lib/app/request.ts).
        UIER_DEPLOYMENT_ENV: process.env.UIER_DEPLOYMENT_ENV || process.env.VERCEL_ENV || '',
        // Only used in `next dev`: the toolbar script tag (ToolbarScript.tsx) and the CSP (secureHeaders.ts).
        UIER_TOOLBAR_DEV_ORIGIN: toolbarDevOrigin
    },
    reactCompiler: true,
    // The MCP endpoint serves the plugin's skills from their files (src/lib/mcp/skills.ts): they are read at
    // run time, so the deployment has to carry them.
    serverExternalPackages: ['pdfjs-dist', 'tesseract.js'],
    outputFileTracingIncludes: {
        '/api/mcp': ['./dist/proof-processor/ffmpeg.gz', ...proofProcessorAssets, '../../plugins/uier/skills/**/*', './dist/mcp/thread.html'],
        '/api/proofs/**': ['./dist/proof-processor/ffmpeg.gz', ...proofProcessorAssets],
        '/api/proof-mail': proofProcessorAssets,
        '/proof-pdf/**': ['./node_modules/pdfjs-dist/{cmaps,standard_fonts,wasm}/**/*']
    },
    // @uier/brand and the UI kit ship TypeScript sources (tokens, Mark, Logo; Button, Stack, the icons);
    // Next compiles them like app code.
    transpilePackages: ['@uier/brand', '@uier/comments-query', '@uier/cms-core', '@uier/js', '@uier/ui', '@uier/ui-icons', '@uier/ui-notifications', '@uier/ui-primitives'],
    images: {
        dangerouslyAllowSVG: true,
        contentSecurityPolicy: 'default-src \'self\'; script-src \'none\'; sandbox;',
        remotePatterns: [
            {
                hostname: 'uier.io',
                pathname: '/images/**',
                protocol: 'https',
            },
            {
                hostname: 'uier.io',
                pathname: '/assets/**',
                protocol: 'https',
            }
        ]
    },
    async headers() {
        return [{
            // Response-independent defaults also cover static files and BotID rewrites.
            source: '/:path*',
            headers: createSecureHeaders({
                ...combineSecureHeaders(['uier.io'], false, false, []),
                contentSecurityPolicy: false,
                frameGuard: false
            })
        }, {
            source: '/',
            has: [publicHost],
            headers: [
                ...publicHeaders,
                { key: 'Link', value: '</llms.txt>; rel="describedby"' },
                // Vercel caches the two prerenders by destination. Downstream caches must
                // revalidate because Next controls Vary on HTML and Flight responses.
                { key: 'Cache-Control', value: 'no-cache' }
            ]
        }, {
            source: '/:file(robots\\.txt|sitemap(?:-\\d+)?\\.xml|llms(?:-full)?\\.txt|manifest\\.webmanifest|\\.well-known/(?:security\\.txt|mcp-registry-auth|(?:ai-catalog|mcp|ai-plugin|agent-card|agents|ucp)\\.json|ucp|oauth-authorization-server|oauth-protected-resource/api/mcp))',
            has: [publicHost],
            headers: publicHeaders
        }, {
            // Self-hosted Geist files used on arbitrary reviewed origins.
            source: '/toolbar-fonts/:asset*',
            headers: [
                { key: 'Access-Control-Allow-Origin', value: '*' },
                { key: 'Cache-Control', value: 'public, max-age=300, s-maxage=3600' }
            ]
        }, {
            source: '/proof-pdf/:version/:asset*',
            headers: [
                { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
                { key: 'X-Content-Type-Options', value: 'nosniff' }
            ]
        }, {
            // Unversioned toolbar bundle: short cache and cross-origin embedding.
            source: '/toolbar.js',
            headers: [
                { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
                { key: 'Cache-Control', value: 'public, max-age=300, s-maxage=3600' },
                { key: 'Access-Control-Allow-Origin', value: '*' },
            ]
        }, {
            source: '/toolbar/:hash([a-f0-9]{64}).js',
            headers: [
                { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
                { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
                { key: 'Access-Control-Allow-Origin', value: '*' },
            ]
        }, {
            source: '/toolbar/manifest.json',
            headers: [{ key: 'Cache-Control', value: 'no-store' }]
        }];
    },
    async redirects() {
        return [
            { source: '/security.txt', destination: '/.well-known/security.txt', permanent: true },
            { source: '/privacy', destination: '/legal/privacy-policy', permanent: true },
            // The workspace's pages moved into one area with tabs (/app/workspace); old links keep working
            ...['users', 'users/:id', 'teams', 'teams/:id', 'clients', 'settings'].map(path => ({
                source: `/app/${path}`,
                destination: `/app/workspace/${path}`,
                permanent: true
            }))
        ];
    },
    async rewrites() {
        // OAuth discovery for the MCP endpoint (src/lib/mcp/oauth). Only the path-specific protected
        // resource document exists: a root document would describe another resource (RFC 9728).
        const rewrites = [
            { source: '/.well-known/oauth-protected-resource/api/mcp', destination: '/api/oauth/metadata/protected-resource' },
            { source: '/.well-known/oauth-authorization-server', destination: '/api/oauth/metadata/authorization-server' },
            // Discovery of the MCP server (src/lib/mcp/serverCard.ts): the catalog points to /api/mcp/server-card.
            { source: '/.well-known/ai-catalog.json', destination: '/api/mcp/catalog' },
            { source: '/.well-known/mcp.json', destination: '/api/mcp/manifest' }
        ];
        // `next dev`: the install snippet's /toolbar.js is the toolbar's watch build (`pnpm dev`),
        // never the ignored copy an earlier `pnpm build` left in public/. Its dev loader fetches
        // ./review.js next to itself, and the review script ./audit.js (the Accessibility panel's axe-core).
        return {
            beforeFiles: [{
                source: '/',
                has: [publicHost, { type: 'header', key: 'accept', value: 'text/markdown' }],
                missing: [{ type: 'header', key: 'rsc' }, { type: 'header', key: 'next-action' }],
                destination: '/api/markdown/landing'
            }, ...process.env.NODE_ENV === 'development' ? [
                { source: '/toolbar.js', destination: `${toolbarDevOrigin}/index.js` },
                { source: '/review.js', destination: `${toolbarDevOrigin}/review.js` },
                { source: '/audit.js', destination: `${toolbarDevOrigin}/audit.js` }
            ] : []],
            afterFiles: rewrites,
            fallback: [{
                source: '/:path((?!api(?:/|$)|app(?:/|$)|proof(?:/|$)|proof-preview(?:/|$)|_next(?:/|$)|_vercel(?:/|$)|\\.well-known(?:/|$)).+)',
                has: [{ type: 'header', key: 'x-uier-markdown-404', value: '1' }],
                destination: '/api/markdown/not-found'
            }]
        };
    },
};

// BotID (comments API bot protection): proxies the BotID challenge scripts through this origin, so they are
// covered by `script-src 'self'` / `connect-src 'self'`. Vercel also routes them automatically.
// Inspected the live challenge (JavaScript) and iframe endpoint (empty HTML). These are
// same-origin scripts, workers and fetches, not app pages. Keep same-origin framing without
// allowing arbitrary inline scripts or inheriting the public page's inline-script exception.
export default withBotId(nextConfig, botIdHeaders);
