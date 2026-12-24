import { afterEach, describe, expect, it, vi } from 'vitest';
import { corsHeaders, preflight } from '@/server/cors';
import { route } from '@/server/route';

afterEach(() => vi.unstubAllEnvs());
describe('Pages backend CORS', () => {
  const origin = 'https://sucram14.github.io';
  const req = (o = origin, method = 'POST', headers = 'content-type') => new Request('https://backend.example/api/plan', { method: 'OPTIONS', headers: { origin: o, 'access-control-request-method': method, 'access-control-request-headers': headers } });
  it('only allows an exact configured origin', () => {
    vi.stubEnv('ALLOWED_ORIGINS', origin);
    expect(corsHeaders(req())['Access-Control-Allow-Origin']).toBe(origin);
    expect(corsHeaders(req(origin + '.evil.example'))['Access-Control-Allow-Origin']).toBeUndefined();
    expect(corsHeaders(new Request('https://backend.example'))['Access-Control-Allow-Origin']).toBeUndefined();
  });
  it('denies access by default and does not allow wildcard configuration', () => {
    vi.stubEnv('ALLOWED_ORIGINS', ''); expect(preflight(req()).status).toBe(403);
    vi.stubEnv('ALLOWED_ORIGINS', '*'); expect(preflight(req()).status).toBe(403);
  });
  it('permits JSON requests without credentials', () => {
    vi.stubEnv('ALLOWED_ORIGINS', origin);
    const response = preflight(req());
    expect(response.status).toBe(204);
    expect(response.headers.get('Access-Control-Allow-Headers')).toBe('Content-Type');
    expect(response.headers.get('Access-Control-Allow-Credentials')).toBeNull();
    expect(response.headers.get('Vary')).toBe('Origin');
  });
  it('rejects unsupported methods and authorization headers', () => {
    vi.stubEnv('ALLOWED_ORIGINS', origin);
    expect(preflight(req(origin, 'DELETE')).status).toBe(403);
    expect(preflight(req(origin, 'POST', 'authorization')).status).toBe(403);
  });
  it('includes CORS on errors so the Pages app can display the actual problem', async () => {
    vi.stubEnv('ALLOWED_ORIGINS', origin);
    const handler = route({ name: 'cors-test', limit: { limit: 10, windowMs: 1000 }, cache: 'no-store' }, async () => { throw new Error('test'); });
    const response = await handler(new Request('https://backend.example/api/test', { headers: { origin } }));
    expect(response.status).toBe(500);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(origin);
  });
});
