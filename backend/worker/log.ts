// Operational events only: no addresses, coordinates, upstream bodies or secret values.
export function log(level: string, event: string, fields: Record<string, unknown> = {}) {
  if (level !== 'warn' && level !== 'error') return;
  const safe = Object.fromEntries(['name', 'status', 'ms', 'attempt', 'requestId', 'code'].filter(k => typeof fields[k] === 'number' || typeof fields[k] === 'string').map(k => [k, fields[k]]));
  console.warn(JSON.stringify({ level, event, ...safe }));
}
