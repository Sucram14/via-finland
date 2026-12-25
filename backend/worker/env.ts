import { env as bindings } from 'cloudflare:workers';

export function env() {
  const config = bindings as { DIGITRANSIT_KEY?: string; ALLOWED_ORIGINS?: string; LOG_LEVEL?: string };
  return {
    DIGITRANSIT_KEY: config.DIGITRANSIT_KEY?.trim() || undefined,
    ALLOWED_ORIGINS: config.ALLOWED_ORIGINS || 'https://sucram14.github.io',
    LOG_LEVEL: config.LOG_LEVEL || 'warn',
  };
}
