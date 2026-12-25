'use strict';
// Netlify "modern" function glue (Request/Response). Modern functions get Netlify Blobs with strong consistency, which the single-use links need.
exports.toEvent = async (req) => ({ httpMethod: req.method, headers: Object.fromEntries(req.headers.entries()), queryStringParameters: Object.fromEntries(new URL(req.url).searchParams),
  body: req.method === 'GET' || req.method === 'HEAD' ? '' : await req.text() });
exports.toResponse = (r) => new Response(r.body, { status: r.statusCode, headers: r.headers });
