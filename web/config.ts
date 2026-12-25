export const DEFAULT_BACKEND = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/$/, '') || 'https://via-finland-api-sucram14.agreeablepartridge16.chatgpt.site';

/** Preview is opt-in. An old blank local setting must not keep visitors on sample data. */
export function initialBackend(stored: string | null, search = location.search) {
  return new URLSearchParams(search).get('preview') === '1' ? '' : stored || DEFAULT_BACKEND;
}
