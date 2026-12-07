function missingApiRoute() {
    return Response.json({
        error: 'not_found',
        message: 'API endpoint not found.',
        resolution: 'Find the supported paths and methods in /api/v1/openapi.json.'
    }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
}

export {
    missingApiRoute as GET,
    missingApiRoute as POST,
    missingApiRoute as PUT,
    missingApiRoute as PATCH,
    missingApiRoute as DELETE,
    missingApiRoute as OPTIONS
};
