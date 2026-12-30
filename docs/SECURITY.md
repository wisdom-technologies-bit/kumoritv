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
