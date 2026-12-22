import { getServiceStatus } from '../../../src/lib/status/serviceStatus';
import { connection } from 'next/server.js';

let loggedRuntime = false;

// GET /api/status - the live state of uier's services, for monitors: 200 when every service is
// operational, 503 otherwise (same checks as the /status page)
export async function GET() {
    await connection();
    // Managed functions can run a different patch than the build. Keep it out of the public report.
    if (!loggedRuntime) {
        console.info('[status]', JSON.stringify({ nodeVersion: process.version }));
        loggedRuntime = true;
    }
    const report = await getServiceStatus();
    return Response.json(report, {
        status: report.state === 'operational' ? 200 : 503,
        headers: { 'Cache-Control': 'no-store' }
    });
}
