export const tlsCheckerUrl = 'https://ismywebsitepostquantum.vercel.app/';

/** Only hostnames that can represent a public site on the checker's fixed HTTPS port. */
export function tlsCheckDomain({ protocol, hostname, port }: Pick<URL, 'protocol' | 'hostname' | 'port'>): string | undefined {
    if ((protocol !== 'https:' && protocol !== 'http:') || port) return undefined;
    const domain = hostname.replace(/\.$/, '');
    const labels = domain.split('.');
    const topLevelDomain = labels.at(-1) ?? '';
    if (domain.length > 253 || labels.length < 2 || !/^[a-z]/i.test(topLevelDomain) ||
        !labels.every(label => /^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/i.test(label)) ||
        /\.(?:arpa|example|home|internal|invalid|lan|local|localhost|onion|test)$/i.test(domain)) return undefined;
    return domain;
}
