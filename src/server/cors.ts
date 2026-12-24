/** Explicit browser origins allowed to call the live backend; keys stay server-side. */
export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin');
  const allowed = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  if (!origin || !allowed.includes(origin)) return { Vary: 'Origin' };
  return { Vary: 'Origin', 'Access-Control-Allow-Origin': origin };
}

export function preflight(req: Request): Response {
  const headers = corsHeaders(req);
  const method = req.headers.get('access-control-request-method');
  const requestedHeaders = (req.headers.get('access-control-request-headers') || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
  if (!headers['Access-Control-Allow-Origin'] || !['GET', 'POST'].includes(method || '') || requestedHeaders.some(h => h !== 'content-type')) {
    return new Response(null, { status: 403, headers: { Vary: 'Origin', 'Cache-Control': 'no-store' } });
  }
  return new Response(null, { status: 204, headers: { ...headers, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '600', 'Cache-Control': 'no-store' } });
}
