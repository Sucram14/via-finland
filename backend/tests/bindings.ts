export const env: Record<string, string> = {};
export function setTestConfig(config: Record<string, string>) {
  for (const key of Object.keys(env)) delete env[key];
  Object.assign(env, config);
}
