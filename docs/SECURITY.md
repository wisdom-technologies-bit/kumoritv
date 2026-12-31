# Security operations

## Server-side secrets

- Keep `DATABASE_URL`, OAuth client secrets, email provider keys, and anime-provider API keys in the deployment platform's encrypted environment-variable settings.
- Never prefix a secret with `NEXT_PUBLIC_`: Next.js exposes those variables to browser bundles.
- Keep `.env` and `.env.*` out of version control. The repository ignores these files and explicitly permits only `.env.example`.
- `.env.example` contains variable names and safe placeholders only. Do not put production credentials in it, source files, logs, issue reports, or screenshots.
- Read provider credentials only in server-side modules and route handlers. Do not return them from API responses or include them in client component props.

## Browser protections

The Next.js configuration sets baseline security headers, including a Content Security Policy, clickjacking protection, MIME sniffing protection, a restrictive referrer policy, and a Permissions Policy. HSTS is enabled in production. Review the policy when adding a new third-party script, image, font, connection, or media host; allow only the required origin and resource type.

## Incident response

If a credential is committed or exposed, revoke and rotate it at the provider immediately, update the deployment environment, and inspect repository history and deployment logs. Removing a value from the latest commit alone does not invalidate an exposed credential.


## CSRF and request-origin checks

- Cookie-authenticated API mutations validate the request `Origin` against the request's own origin.
- If `Origin` is omitted, the request must carry `Sec-Fetch-Site: same-origin`; missing or cross-site metadata is rejected.
- Mutating API handlers must call `isSameOriginMutation` before performing side effects. Keep the Auth.js callback route exempt because it implements the OAuth protocol's own state and callback validation.
- Do not use permissive wildcard CORS for authenticated endpoints. If a trusted cross-origin client is introduced, use an explicit origin allowlist and a separate token-based authentication design.
- Verify the protection in deployment behind the configured reverse proxy, since forwarded host/protocol handling must preserve the public request origin.

## Signed media proxy

- Set `STREAM_PROXY_SECRET` to a cryptographically random value of at least 32 characters in the deployment environment. Do not reuse `AUTH_SECRET` or commit the value.
- Anivexa HLS manifests are served through `/api/stream-proxy`; the proxy signs upstream URLs and required request headers with a four-hour expiry. Nested playlists, media segments, and HLS key/map URIs are rewritten to signed same-origin URLs.
- The proxy accepts only signed HTTPS targets, rejects local/private literal IP targets, forwards valid byte-range requests, and never returns upstream credentials to the browser. Rotate the secret if signed URLs are suspected to be exposed; existing playback URLs will expire after four hours.
