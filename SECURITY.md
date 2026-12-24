# Security

Do not publish keys or personal journeys in issues. If a key is exposed, revoke it with the provider and rotate the server secret.

The app validates API input/upstream data, keeps credentials server-side, uses HTTPS for the Pages connection and restricts CORS to configured exact origins. The inherited rate limiter is process-local; public deployments need appropriate shared limiting and monitoring. CORS is not authorization.

Report vulnerabilities through private vulnerability reporting if enabled or an existing private maintainer channel. No support address is invented in this template.
