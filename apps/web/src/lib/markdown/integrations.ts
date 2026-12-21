import { KnownPageLinks, KnownPages } from '../../knownPages';
import { integrationCatalog } from '../integrations/catalog';
import { integrationProviders, type IntegrationProviderId } from '../integrations/model';
import { integrationEvidenceUrl, integrationPublication, integrationPublicationUrl, replySyncQualification, slackFileSharingAvailability } from '../integrations/publication';
import { link, type DocumentPage } from './document';

function guide(provider: IntegrationProviderId) {
    const entry = integrationCatalog[provider];
    const record = integrationPublication[provider];
    return `## Availability on ${record.recordedLabel}

${record.installation} ${record.verification}

${replySyncQualification}${provider === 'slack' ? ' ' + slackFileSharingAvailability : ''}

${link('Verification record', integrationEvidenceUrl)} · ${link('Listing status', integrationPublicationUrl)}

## ${entry.result}

${entry.detail}

${entry.features.filter(feature => !feature.appOnly)
        .map(feature => `- **${feature.title}${feature.optional ? ' (optional)' : ''}.** ${feature.detail}`).join('\n')}

## Setup

${entry.steps.map((step, index) => `${index + 1}. ${step}`).join('\n')}

## Project settings

${entry.settings.map(setting => `- **${setting.name}${setting.required ? ' (required)' : ''}.** ${setting.detail}`).join('\n')}

## Access, limits and removal

${entry.access}

${entry.limits}

${entry.removal}`;
}

export const integrationPages: DocumentPage[] = [
    {
        path: KnownPages.Integrations,
        title: 'Website feedback integrations',
        description: 'Choose a destination for shared feedback. Check each guide for permissions, optional features and verified workflows.',
        body: () => `${integrationProviders.map(provider => {
            const entry = integrationCatalog[provider];
            return `- ${link(entry.name, KnownPageLinks.integration(provider))}. ${entry.description}`;
        }).join('\n')}

Hosted Azure DevOps delivery still needs verification. ${slackFileSharingAvailability} ${replySyncQualification}

Connect a coding tool through ${link('MCP', KnownPages.McpGuide)} or build a custom integration with the ${link('REST API', KnownPages.DeveloperApi)}.`
    },
    ...integrationProviders.map(provider => ({
        path: KnownPageLinks.integration(provider),
        title: integrationCatalog[provider].title,
        description: integrationCatalog[provider].description,
        body: () => guide(provider)
    }))
];
