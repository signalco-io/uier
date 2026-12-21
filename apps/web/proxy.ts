import { extensionFrameAncestors } from './src/lib/extension/config';
import { NextResponse, type NextRequest } from 'next/server.js';
import { randomBytes } from 'node:crypto';
import { createSecureHeaders } from 'next-secure-headers';
import { combineSecureHeaders, siteExternalUrls, permissionsPolicy, siteIconContentSecurityPolicy, siteIconPath } from './src/lib/secureHeaders';
import { sessionContentSecurityPolicy } from './src/lib/review/sessionDocument';
import { botIdPath, proxyBotId } from './src/lib/botIdProxy';
import { KnownPageLinks, KnownPages } from './src/knownPages';
import { proofPreviewOrigin } from './src/lib/proofs/previewOrigin';
import { isIntegrationProvider } from './src/lib/integrations/model';
import { collectionFor } from './src/lib/markdown/pages';
import { renderPage as renderMarkdown } from './src/lib/markdown/document';
import { landingMarkdown, markdownContentType, preferredSiteMediaType } from './src/lib/siteMarkdown';

/** App pages that work signed out */
const publicAppPaths = ['/app/sign-in', '/app/invitation', '/app/connect/error'];
// OAuth routes strip transient codes and states themselves, including when the session expired.
const integrationReturns = new Set(['/app/notion/callback', '/app/github/setup', '/app/github/callback',
    '/app/linear/callback', '/app/slack/callback', '/app/azure-devops/callback']);
const markdownNotFoundHeader = 'x-uier-markdown-404';
const publicDocumentPath = /^(?!\/(?:api|_next|_vercel|\.well-known|proof-preview)(?:\/|$))/;
const negotiatedHeaders = { 'Vary': 'Accept', 'Cache-Control': 'no-store' };

/**
 * Signed-out visitors of an app page go to sign in, and come back to the same page afterwards
 * (`?next=`), e.g. from a link to a comment or a review link.
 */
export async function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl;
    const previewOrigin = proofPreviewOrigin();
    if (previewOrigin && request.headers.get('host') === previewOrigin.host) {
        if (pathname.startsWith('/proof-preview/')) return NextResponse.next();
        return new NextResponse(null, { status: 404 });
    }
    if (pathname.startsWith('/proof-preview/')) return new NextResponse(null, { status: 404 });
    // The private design frame and its first-party approval each send their own framing policy.
    if (/^\/(?:api\/review\/[A-Za-z0-9_-]+\/staging-preview|app\/staging-preview\/[A-Za-z0-9_-]+)\/[a-f0-9]{64}$/.test(pathname)) return NextResponse.next();
    if (pathname.toLowerCase() === botIdPath || pathname.toLowerCase().startsWith(`${botIdPath}/`))
        return proxyBotId(request);
    const appPage = pathname === '/app' || pathname.startsWith('/app/');
    const proofPage = pathname.startsWith('/proof/');
    const extensionDemo = pathname === KnownPages.ExtensionDemo;
    const bridge = pathname === '/review-verification' || pathname === '/review-session' || pathname === '/extension-verification';
    const publicDocument = !appPage && !proofPage && !bridge && publicDocumentPath.test(pathname)
        && (request.method === 'GET' || request.method === 'HEAD');
    const nonce = appPage || proofPage || pathname === '/review-verification' || pathname === '/extension-verification' ? randomBytes(16).toString('base64') : undefined;
    const development = process.env.NODE_ENV === 'development';
    const preview = process.env.UIER_DEPLOYMENT_ENV === 'preview';
    const proofHtmlOrigin = proofPage ? previewOrigin?.origin : undefined;
    const proofSources = proofPage ? [{
        scriptSrc: ["'wasm-unsafe-eval'"],
        ...(proofHtmlOrigin ? { frameSrc: [proofHtmlOrigin] } : {})
    }] : [];
    const policy = createSecureHeaders({
        ...combineSecureHeaders(['uier.io'], false, development, [
            { connectSrc: [request.nextUrl.origin.replace(/^http/, 'ws')] },
            ...(pathname === KnownPages.DeveloperApi ? [] : siteExternalUrls(development, preview)), ...proofSources, ...(bridge ? [{ frameAncestors: pathname === '/extension-verification' ? extensionFrameAncestors(request.nextUrl) : ['*'] }] : [])
        ], nonce, Boolean(nonce)),
        ...(bridge ? { frameGuard: false } : {})
    });
    // A plain, unembedded reviewer fixture deliberately denies page execution and resource loads.
    const csp = extensionDemo
        ? "default-src 'none'; script-src 'none'; connect-src 'none'; frame-src 'none'; img-src 'none'; font-src 'none'; style-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
        : pathname === '/review-session'
        ? sessionContentSecurityPolicy
        : siteIconPath.test(pathname)
        ? siteIconContentSecurityPolicy
        : policy.find(header => header.key === 'Content-Security-Policy')!.value;
    const requestHeaders = new Headers(request.headers);
    requestHeaders.delete(markdownNotFoundHeader);
    // Never trust a client-supplied nonce or policy. Next extracts the nonce from the forwarded CSP.
    requestHeaders.delete('x-uier-project-link');
    if (/^\/app\/(projects|review)\//.test(pathname))
        requestHeaders.set('x-uier-project-link', pathname + request.nextUrl.search);
    requestHeaders.delete('x-nonce');
    requestHeaders.set('Content-Security-Policy', csp);
    if (nonce) requestHeaders.set('x-nonce', nonce);
    const finish = (response: NextResponse) => {
        for (const { key, value } of policy) response.headers.set(key, value);
        response.headers.set('Content-Security-Policy', csp);
        if (pathname === KnownPages.Landing) response.headers.append('Link', '</llms.txt>; rel="describedby"');
        if (bridge || nonce || extensionDemo) response.headers.set('Cache-Control', 'no-store');
        if (extensionDemo || proofPage) response.headers.set('X-Robots-Tag', 'noindex');
        if (proofPage) response.headers.set('Referrer-Policy', 'no-referrer');
        if (!bridge) {
            response.headers.set('Permissions-Policy', permissionsPolicy);
            // The installation popup must retain its WindowProxy across the customer-site redirect.
            response.headers.set('Cross-Origin-Opener-Policy', appPage ? 'same-origin-allow-popups' : 'same-origin');
        }
        return response;
    };
    const next = () => NextResponse.next({ request: { headers: requestHeaders } });
    const publicApp = publicAppPaths.some(path => pathname === path || pathname.startsWith(`${path}/`));
    if (appPage && !publicApp && !integrationReturns.has(pathname)) {
        const { cookieNames, readMigratingCookie } = await import('./src/lib/cookieNames');
        if (!readMigratingCookie(request.cookies, cookieNames.session)) {
            const signIn = new URL(KnownPages.AppSignIn, request.url);
            signIn.searchParams.set('next', pathname + request.nextUrl.search);
            return finish(NextResponse.redirect(signIn));
        }
    }
    // Next matches literal routes before decoding the slug. Preserve encoded links to known guides.
    let documentPath = pathname;
    const encodedGuide = /^\/integrations\/([^/]*%[^/]*)$/.exec(pathname);
    if (encodedGuide) {
        let provider: string;
        try { provider = decodeURIComponent(encodedGuide[1]!); }
        catch { return finish(next()); } // Next handles malformed path encoding.
        if (isIntegrationProvider(provider)) documentPath = KnownPageLinks.integration(provider);
    }
    const renderPage = () => {
        if (documentPath === pathname) return next();
        const destination = request.nextUrl.clone();
        destination.pathname = documentPath;
        return NextResponse.rewrite(destination, { request: { headers: requestHeaders } });
    };
    // RSC redirects and action outcomes belong to Next's protocol and their own DAL checks.
    // An HTTP redirect here would replace flight data without updating the client's route.
    if (request.headers.has('rsc') || request.headers.has('next-action')
        || request.headers.get('accept')?.includes('text/x-component')) return finish(renderPage());
    if (publicDocument) {
        const preferred = preferredSiteMediaType(request.headers.get('accept'));
        const landing = documentPath === KnownPages.Landing;
        const collection = collectionFor(documentPath);
        if (landing || collection) {
            if (preferred === 'text/html') {
                // Next owns Vary on HTML. Revalidate before reusing this representation.
                const response = renderPage();
                response.headers.set('Cache-Control', 'no-cache');
                return finish(response);
            }
            const page = collection && (await collection.load()).find(entry => entry.path === documentPath);
            if (landing || page) {
                const head = request.method === 'HEAD';
                if (!preferred) {
                    return finish(new NextResponse(head ? null : 'Available content types are text/html and text/markdown.\n', {
                        status: 406,
                        headers: { ...negotiatedHeaders, 'Content-Type': 'text/plain; charset=utf-8' }
                    }));
                }
                return finish(new NextResponse(head ? null : page ? renderMarkdown(page) : landingMarkdown, {
                    headers: { ...negotiatedHeaders, 'Content-Type': markdownContentType }
                }));
            }
        }
        if (preferred === 'text/markdown') {
            // The late rewrite applies only if Next cannot find a page or asset for the request.
            requestHeaders.set(markdownNotFoundHeader, '1');
        }
    }
    if (!appPage || integrationReturns.has(pathname) || (pathname !== KnownPages.AppSignIn && publicAppPaths.some(path => pathname === path || pathname.startsWith(`${path}/`))))
        return finish(renderPage());
    if (pathname.endsWith('/screenshot')) return finish(next());
    // Keep database clients and account checks out of the public request startup path.
    const { appPageAccess } = await import('./src/lib/app/pageAccess');
    const access = await appPageAccess(request);
    if (access && 'redirect' in access) return finish(NextResponse.redirect(new URL(access.redirect, request.url)));
    if (access && 'status' in access)
        return finish(NextResponse.rewrite(new URL(access.review ? '/app/review-unavailable' : '/app/unavailable', request.url), { status: 404, request: { headers: requestHeaders } }));
    return finish(next());
}

// Next statically extracts these literals. Keep the public routes in sync with next.config.ts.
export const config = {
    matcher: [
        // All other hosts, particularly the separate HTML proof origin, need the host guard.
        {
            source: '/((?!_next/static|_next/image).*)',
            missing: [{ type: 'host', value: 'uier\\.io' }]
        },
        // Only exact, public discovery paths (including common negative probes) and / can skip proxy.
        '/((?!_next/static|_next/image|(?:robots\\.txt|sitemap(?:-\\d+)?\\.xml|llms(?:-full)?\\.txt|manifest\\.webmanifest|\\.well-known/(?:security\\.txt|mcp-registry-auth|(?:ai-catalog|mcp|ai-plugin|agent-card|agents|ucp)\\.json|ucp|oauth-authorization-server|oauth-protected-resource/api/mcp))?$).*)',
        // A missing Accept, */*, or an unweighted HTML-first browser list selects HTML.
        // Only bare text/markdown uses the static rewrite. Parse everything else, including 406s.
        {
            source: '/',
            has: [{ type: 'header', key: 'accept' }],
            missing: [{
                type: 'header', key: 'accept',
                value: '(?:\\*/\\*|text/markdown|text/html(?:,\\s*[\\w.+*-]+/[\\w.+*-]+(?:;[qv]=[0-9.]+)?)*)'
            }]
        }
    ]
};
