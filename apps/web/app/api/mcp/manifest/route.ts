import { appBaseUrl } from '@/src/lib/app/request';
import { discoveryPreflight, discoveryResponse, mcpManifest } from '@/src/lib/mcp/serverCard';

export async function GET(request: Request) {
    return discoveryResponse(request, mcpManifest(new URL(await appBaseUrl()).origin), 'application/json');
}

export const OPTIONS = discoveryPreflight;
