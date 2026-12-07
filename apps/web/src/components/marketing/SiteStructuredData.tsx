import { brand } from '@uier/brand';
import { KnownPages } from '@/src/knownPages';

export const siteStructuredData = {
    '@context': 'https://schema.org',
    '@graph': [{
        '@type': 'WebSite',
        '@id': `${brand.url}/#website`,
        name: brand.name,
        url: brand.url,
        description: brand.shortDescription,
        inLanguage: 'en',
        isAccessibleForFree: true,
        sameAs: [brand.repository],
        publisher: { '@id': `${brand.parent.url}/#organization` }
    }, {
        '@type': 'Organization',
        '@id': `${brand.parent.url}/#organization`,
        name: brand.parent.name,
        url: brand.parent.url,
        description: 'signalco publishes uier, an open-source tool for collecting and managing website review feedback.',
        email: brand.contact.email,
        contactPoint: {
            '@type': 'ContactPoint',
            contactType: 'customer support',
            email: brand.contact.email,
            url: `${brand.url}${KnownPages.Contact}`
        },
        // The privacy policy identifies Croatia as the operator's location.
        address: { '@type': 'PostalAddress', addressCountry: 'HR' },
        sameAs: [brand.social.x]
    }]
};

export function SiteStructuredData() {
    return <script type="application/ld+json" dangerouslySetInnerHTML={{
        __html: JSON.stringify(siteStructuredData).replace(/</g, '\\u003c')
    }} />;
}
