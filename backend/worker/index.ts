import { env } from './env';
import { defaultProvider, providerFor } from '@/providers';
import { foliVehicles } from '@/providers/foli/vehicles';
import { helsinkiLocalToISO } from '@/domain/time';
import { AppError } from '@/server/errors';
import { BikesQuery, GeocodeQuery, LegQuery, PlanBody, PointQuery, StopParams, VehiclesQuery } from '@/server/schemas';
import { z } from 'zod';

const BODY_LIMIT = 32768;
const hits = new Map<string, { count: number; until: number }>();
let salt: string | undefined;

function json(body: unknown, status: number, headers: Headers): Response {
  headers.set('Content-Type', 'application/json; charset=utf-8');
  return new Response(JSON.stringify(body), { status, headers });
}

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new AppError('BAD_REQUEST', result.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; '));
  return result.data;
}

async function boundedBody(request: Request) {
  if (Number(request.headers.get('content-length')) > BODY_LIMIT) throw new AppError('BAD_REQUEST', 'The request is too large.');
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) throw new AppError('BAD_REQUEST', 'Send JSON with Content-Type: application/json.');
  const reader = request.body?.getReader();
  if (!reader) throw new AppError('BAD_REQUEST', 'A JSON body is required.');
  const decoder = new TextDecoder();
  let bytes = 0, text = '';
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    bytes += chunk.value.byteLength;
    if (bytes > BODY_LIMIT) { await reader.cancel(); throw new AppError('BAD_REQUEST', 'The request is too large.'); }
    text += decoder.decode(chunk.value, { stream: true });
  }
  text += decoder.decode();
  try { return JSON.parse(text); } catch { throw new AppError('BAD_REQUEST', 'Body must be valid JSON.'); }
}

async function enforceRateLimit(request: Request, bucket: string, limit: number, headers: Headers) {
  salt ??= crypto.randomUUID();
  // The trusted edge supplies this header. Forwarded browser IP headers are ignored.
  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ip));
  const key = bucket + ':' + Array.from(new Uint8Array(digest).slice(0, 12), b => b.toString(16).padStart(2, '0')).join('');
  const now = Date.now();
  if (hits.size > 2000) for (const [k, v] of hits) if (v.until <= now) hits.delete(k);
  const previous = hits.get(key);
  const item = previous && previous.until > now ? previous : { count: 0, until: now + 60000 };
  if (item.count >= limit) { headers.set('Retry-After', String(Math.ceil((item.until - now) / 1000))); throw new AppError('RATE_LIMITED', 'Too many requests. Wait a minute and try again.'); }
  item.count++; hits.set(key, item);
}

const home = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>VIA Finland API</title><style>body{font:18px/1.6 system-ui;max-width:680px;margin:12vh auto;padding:24px;color:#163f31;background:#f8f9f4}h1{font-size:48px}a{color:inherit}code{font-size:15px}</style><h1>VIA Finland API</h1><p>The server for address search, public transport journeys and departures across Finland.</p><p><a href="https://sucram14.github.io/via-finland/">Open the VIA app</a> · <a href="/api/health">Check server status</a></p><p>Live routing needs the service owner’s Digitransit API subscription key. The server never returns the key to visitors and never substitutes example journeys for live results.</p><p>Data integration: © Digitransit and its transport data providers.</p></html>`;

export default {
  async fetch(request: Request): Promise<Response> {
    const config = env();
    const origin = request.headers.get('origin');
    const allowed = config.ALLOWED_ORIGINS.split(',').map(s => s.trim()).filter(Boolean);
    const ownOrigin = new URL(request.url).origin;
    const isAllowed = !origin || origin === ownOrigin || allowed.includes(origin);
    const headers = new Headers({
      'Cache-Control': 'no-store', 'Vary': 'Origin',
      'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
    });
    if (origin && isAllowed) headers.set('Access-Control-Allow-Origin', origin);
    const requestId = crypto.randomUUID().slice(0, 8);
    headers.set('X-Request-Id', requestId);
    const fail = (code: string, message: string, status: number) => json({ error: { code, message }, requestId }, status, headers);
    if (!isAllowed) return fail('ORIGIN_NOT_ALLOWED', 'This browser origin is not allowed.', 403);
    if (request.method === 'OPTIONS') {
      const method = request.headers.get('access-control-request-method') || '';
      const requested = (request.headers.get('access-control-request-headers') || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
      if (!origin || !['GET', 'POST'].includes(method) || requested.some(h => h !== 'content-type')) return fail('ORIGIN_NOT_ALLOWED', 'Preflight rejected.', 403);
      headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      headers.set('Access-Control-Allow-Headers', 'Content-Type');
      headers.set('Access-Control-Max-Age', '600');
      return new Response(null, { status: 204, headers });
    }
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, '') || '/';
    if (path === '/' && request.method === 'GET') {
      headers.set('Content-Type', 'text/html; charset=utf-8');
      return new Response(home, { headers });
    }
    if (path === '/api/health' && request.method === 'GET') {
      return json({ service: 'VIA Finland', configured: Boolean(config.DIGITRANSIT_KEY), mode: config.DIGITRANSIT_KEY ? 'live' : 'setup-required', coverage: 'Finland, according to available operator feeds', addressSearch: true, source: 'Digitransit', fetchedAt: new Date().toISOString() }, 200, headers);
    }
    const known = ['/api/geocode', '/api/plan', '/api/departures', '/api/reverse', '/api/bikes', '/api/leg', '/api/vehicles'];
    const isStop = /^\/api\/stops\/[^/]+$/.test(path);
    if (!known.includes(path) && !isStop) return fail('NOT_FOUND', 'API endpoint not found.', 404);
    if (request.method !== (path === '/api/plan' ? 'POST' : 'GET')) { headers.set('Allow', path === '/api/plan' ? 'POST, OPTIONS' : 'GET, OPTIONS'); return fail('METHOD_NOT_ALLOWED', 'This method is not supported.', 405); }
    try {
      await enforceRateLimit(request, path, path === '/api/plan' ? 30 : 120, headers);
      const query = Object.fromEntries(url.searchParams);
      let data: unknown;
      switch (path) {
        case '/api/geocode': {
          const q = parse(GeocodeQuery, query);
          data = { places: await defaultProvider.searchPlaces({ text: q.q, locale: q.lang, focus: q.lat != null && q.lon != null ? { lat: q.lat, lon: q.lon } : undefined, signal: request.signal }) };
          break;
        }
        case '/api/plan': {
          const body = parse(PlanBody, await boundedBody(request));
          const result = await providerFor(body.from, body.to).plan({ from: body.from, to: body.to, at: body.when.type === 'now' ? undefined : helsinkiLocalToISO(body.when.at), arriveBy: body.when.type === 'arrive', cursor: body.cursor, prefs: body.prefs, locale: body.lang, signal: AbortSignal.any([request.signal, AbortSignal.timeout(22000)]) });
          data = { ...result, source: result.source + ' · © Digitransit' };
          break;
        }
        case '/api/departures': {
          const q = parse(PointQuery, query);
          const result = await providerFor(q).nearbyDepartures({ lat: q.lat, lon: q.lon, radius: 600, locale: q.lang });
          data = { ...result, source: result.source + ' · © Digitransit' };
          break;
        }
        case '/api/reverse': { const q = parse(PointQuery, query); data = { place: await defaultProvider.reverse(q, q.lang) }; break; }
        case '/api/bikes': { const q = parse(BikesQuery, query); data = await providerFor(q).bikeStations({ lat: q.lat, lon: q.lon, radiusM: q.radius }); break; }
        case '/api/leg': {
          const q = parse(LegQuery, query); const leg = await defaultProvider.refreshLeg(q.id, q.router, q.lang);
          if (!leg) throw new AppError('NOT_FOUND', 'This trip is no longer in the timetable data.');
          data = { leg, fetchedAt: new Date().toISOString() }; break;
        }
        case '/api/vehicles': { const q = parse(VehiclesQuery, query); data = { vehicles: await foliVehicles(q.lines), source: 'Föli (CC BY 4.0)', fetchedAt: new Date().toISOString() }; break; }
        default: { const p = parse(StopParams, { id: decodeURIComponent(path.slice('/api/stops/'.length)) }); const q = parse(PointQuery.omit({ lat: true, lon: true }), query); data = await defaultProvider.stopDepartures(p.id, q.lang); }
      }
      return json(data, 200, headers);
    } catch (error) {
      if (error instanceof AppError) {
        const message = error.code === 'NO_KEY' ? 'Live transport data is not activated yet. The service owner must configure the Digitransit API key on the server.' : error.message;
        return fail(error.code, message, error.status);
      }
      return fail('INTERNAL', 'The transport service could not complete this request.', 500);
    }
  },
};
