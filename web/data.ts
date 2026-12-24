import type { Place, Itinerary, Leg, Mode, Departure, PlanResult } from '../src/domain/types';
import { helsinkiLocalToISO } from '../src/domain/time';

export const PLACES: Place[] = [
  { name: 'Helsinki Central', label: 'Helsinki Central, Helsinki', area: 'Helsinki · Railway station', lat: 60.1719, lon: 24.9414, kind: 'station' },
  { name: 'Helsinki Airport', label: 'Helsinki Airport, Vantaa', area: 'Vantaa · Airport', lat: 60.3172, lon: 24.9653, kind: 'airport' },
  { name: 'Tampere', label: 'Tampere railway station', area: 'Tampere · Railway station', lat: 61.4986, lon: 23.7731, kind: 'station' },
  { name: 'Turku', label: 'Turku railway station', area: 'Turku · Railway station', lat: 60.4539, lon: 22.2526, kind: 'station' },
  { name: 'Turku Harbour', label: 'Turku Harbour', area: 'Turku · Ferry terminal', lat: 60.4359, lon: 22.2195, kind: 'station' },
  { name: 'Oulu', label: 'Oulu railway station', area: 'Oulu · Railway station', lat: 65.0124, lon: 25.485, kind: 'station' },
  { name: 'Rovaniemi', label: 'Rovaniemi railway station', area: 'Rovaniemi · Railway station', lat: 66.4974, lon: 25.7049, kind: 'station' },
  { name: 'Jyväskylä', label: 'Jyväskylä travel centre', area: 'Jyväskylä · Travel centre', lat: 62.2396, lon: 25.7551, kind: 'station' },
  { name: 'Kuopio', label: 'Kuopio railway station', area: 'Kuopio · Railway station', lat: 62.8978, lon: 27.6794, kind: 'station' },
  { name: 'Lahti', label: 'Lahti travel centre', area: 'Lahti · Travel centre', lat: 60.9765, lon: 25.6578, kind: 'station' },
  { name: 'Kamppi', label: 'Kamppi, Helsinki', area: 'Helsinki · Bus and metro station', lat: 60.1692, lon: 24.9325, kind: 'station' },
  { name: 'Suomenlinna', label: 'Suomenlinna, Helsinki', area: 'Helsinki · Ferry pier', lat: 60.148, lon: 24.986, kind: 'station' },
];

type Template = { a: number; b: number; alternatives: { minutes: number; mode: Mode; line: string; operator: string }[] };
const TEMPLATES: Template[] = [
  { a: 0, b: 1, alternatives: [{ minutes: 32, mode: 'RAIL', line: 'I', operator: 'HSL' }, { minutes: 39, mode: 'RAIL', line: 'P', operator: 'HSL' }, { minutes: 48, mode: 'BUS', line: '600', operator: 'HSL' }] },
  { a: 0, b: 2, alternatives: [{ minutes: 98, mode: 'RAIL', line: 'IC', operator: 'VR' }, { minutes: 125, mode: 'RAIL', line: 'R', operator: 'VR' }, { minutes: 155, mode: 'BUS', line: 'Coach', operator: 'Coach operator' }] },
  { a: 0, b: 3, alternatives: [{ minutes: 120, mode: 'RAIL', line: 'IC', operator: 'VR' }, { minutes: 145, mode: 'BUS', line: 'Coach', operator: 'Coach operator' }] },
  { a: 3, b: 4, alternatives: [{ minutes: 20, mode: 'BUS', line: '1', operator: 'Föli' }] },
  { a: 0, b: 5, alternatives: [{ minutes: 360, mode: 'RAIL', line: 'IC', operator: 'VR' }] },
  { a: 0, b: 6, alternatives: [{ minutes: 510, mode: 'RAIL', line: 'IC', operator: 'VR' }] },
  { a: 0, b: 7, alternatives: [{ minutes: 205, mode: 'RAIL', line: 'IC', operator: 'VR' }] },
  { a: 0, b: 8, alternatives: [{ minutes: 260, mode: 'RAIL', line: 'IC', operator: 'VR' }] },
  { a: 0, b: 9, alternatives: [{ minutes: 60, mode: 'RAIL', line: 'Z', operator: 'VR' }] },
  { a: 10, b: 0, alternatives: [{ minutes: 8, mode: 'SUBWAY', line: 'M1', operator: 'HSL' }, { minutes: 12, mode: 'TRAM', line: '7', operator: 'HSL' }] },
  { a: 0, b: 11, alternatives: [{ minutes: 38, mode: 'FERRY', line: 'Ferry', operator: 'HSL' }] },
];
export type When = { type: 'now' } | { type: 'depart' | 'arrive'; at: string };

// Deliberately limited, synthetic UX examples. These are never labelled real timetables.
export function samplePlan(from: Place, to: Place, when: When, modes: Mode[], wheelchair: boolean): PlanResult {
  const template = TEMPLATES.find(t => (PLACES[t.a]!.name === from.name && PLACES[t.b]!.name === to.name) || (PLACES[t.a]!.name === to.name && PLACES[t.b]!.name === from.name));
  const base = when.type === 'now' ? Date.now() : Date.parse(helsinkiLocalToISO(when.at));
  const itineraries: Itinerary[] = (wheelchair ? [] : template?.alternatives ?? []).filter(a => !modes.length || modes.includes(a.mode)).map((a, i) => {
    const duration = a.minutes * 60;
    const startMs = when.type === 'arrive' ? base - duration * 1000 - i * 10 * 60000 : base + (i * 12 + 6) * 60000;
    const start = new Date(startMs).toISOString();
    const end = new Date(startMs + duration * 1000).toISOString();
    const leg: Leg = { mode: a.mode, transit: true, from, to, start: { scheduled: start }, end: { scheduled: end }, duration, distance: 0, route: { shortName: a.line }, agency: { name: a.operator }, headsign: to.name, realtime: 'scheduled', steps: [], stops: [], alerts: [], fares: [], tripWheelchair: 'unknown' };
    return { key: `sample-${i}-${startMs}`, start, end, duration, walkDistance: 0, walkTime: 0, transfers: 0, legs: [leg] };
  });
  return { itineraries, issues: [], router: 'finland', source: 'Illustrative sample · not a timetable', fetchedAt: new Date().toISOString() };
}

export function sampleDepartures(place: Place): Departure[] {
  const template = TEMPLATES.find(t => PLACES[t.a]!.name === place.name || PLACES[t.b]!.name === place.name);
  if (!template) return [];
  const target = PLACES[PLACES[template.a]!.name === place.name ? template.b : template.a]!;
  return template.alternatives.map((a, i) => ({ stop: { id: 'sample', name: place.name }, line: a.line, mode: a.mode, headsign: target.name, at: Date.now() + (6 + i * 12) * 60000, scheduledAt: Date.now() + (6 + i * 12) * 60000, status: 'scheduled' }));
}

export const MODE_NAMES: Record<string, string> = { RAIL: 'Train', BUS: 'Bus', COACH: 'Coach', TRAM: 'Tram', SUBWAY: 'Metro', FERRY: 'Ferry', WALK: 'Walk', BICYCLE: 'Bike', AIRPLANE: 'Flight', TAXI: 'Taxi', OTHER: 'Transport' };
export const MODE_COLORS: Record<string, string> = { RAIL: '#196b51', BUS: '#2b68b1', COACH: '#2b68b1', TRAM: '#8a583e', SUBWAY: '#bd5124', FERRY: '#685498', WALK: '#667367', BICYCLE: '#5e7420' };

export function readStore<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem('via-pages:' + key); return raw ? JSON.parse(raw) as T : fallback; } catch { return fallback; }
}
export function writeStore(key: string, value: unknown): boolean {
  try { localStorage.setItem('via-pages:' + key, JSON.stringify(value)); return true; } catch { return false; }
}

export async function request<T>(backend: string, path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(backend.replace(/\/$/, '') + '/api/' + path, { ...init, signal: AbortSignal.any([AbortSignal.timeout(28000), ...(init?.signal ? [init.signal] : [])]) });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error?.message || `Request failed (${response.status}).`);
  return body as T;
}
