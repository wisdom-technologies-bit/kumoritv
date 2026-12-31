# KumoriTV

A cinematic anime discovery platform with a custom glassmorphism design system.

## Stack
- Next.js App Router + TypeScript
- Auth.js v5: Google, Discord, AniList OAuth and email magic links
- Neon PostgreSQL via the Auth.js Neon adapter
- AniList GraphQL for anime metadata and discovery
- Anivexa API service adapter for episode mapping and provider playback metadata

## Local setup
1. Use Node.js 22 LTS (20.9+ minimum).
2. Copy `.env.example` to `.env.local` and fill in the required credentials.
3. Run `npm install`.
4. Apply `db/schema.sql` to your Neon database.
5. Run `npm run dev`.

## Enzonic Deploy
1. Open Enzonic Deploy and connect the GitHub repository `wisdom-technologies-bit/kumoritv` using the Enzonic GitHub App.
2. Select `main` as the production branch. Enzonic detects Next.js automatically.
3. Use the default install/build settings: `npm install` and `npm run build`. The start command is `npm run start` if server mode is requested.
4. Add the production environment variables listed below in Enzonic's encrypted Production environment. Add preview values separately if preview deployments should support OAuth.
5. Deploy and check `/api/health`. Configure `kumoritv.top` as the project's custom domain and follow the DNS records Enzonic displays.
6. Set `AUTH_URL` and `NEXT_PUBLIC_APP_URL` to `https://kumoritv.top` for production.

Enzonic Deploy builds GitHub commits, creates preview deployments, supports environment variables per environment, and allows production rollback. No secrets belong in Git.

## Required production environment variables
- `AUTH_SECRET`: generate a long random secret.
- `AUTH_URL=https://kumoritv.top`
- `NEXT_PUBLIC_APP_URL=https://kumoritv.top`
- `DATABASE_URL`: Neon pooled connection string (keep server-side only).
- `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`
- `AUTH_DISCORD_ID`, `AUTH_DISCORD_SECRET`
- `AUTH_ANILIST_ID`, `AUTH_ANILIST_SECRET`
- `AUTH_RESEND_KEY`, `AUTH_EMAIL_FROM`

Optional service configuration:
- `ANIVEXA_API_URL=https://anivexa.otakunaija.name.ng`
- `ANI_API_URL=https://ani-api.kumoritv.top`
- `ANI_API_KEY`: private key for ani-api (server-side only).

Do not set `ADULT_API_URL` in the general application environment; adult content is deliberately excluded from the general catalogue and navigation.

## Authentication callback URLs
Register these callbacks with the respective providers:
- Google: `https://kumoritv.top/api/auth/callback/google`
- Discord: `https://kumoritv.top/api/auth/callback/discord`
- AniList: `https://kumoritv.top/api/auth/callback/anilist`

Email magic links use the Auth.js Resend provider. Configure a verified sender domain and use a sender such as `KumoriTV <login@kumoritv.top>` for `AUTH_EMAIL_FROM`.

## Neon schema
Run `db/schema.sql` once against the Neon database before enabling database-backed sessions. The schema creates Auth.js adapter tables plus watchlist, watch-progress and user-preference tables.

Use the pooled Neon connection string for the serverless app. Never expose `DATABASE_URL` through a `NEXT_PUBLIC_` variable.

## API integrations
- AniList GraphQL supplies the main public catalogue; adult titles are excluded from queries.
- `src/lib/services.ts` wraps the Anivexa mapping, episode and watch service endpoints.
- `GET /api/watch-progress?anilistId=...`, `POST /api/watch-progress`, and `DELETE /api/watch-progress?anilistId=...` provide authenticated, per-user Neon watch-progress sync. The player keeps browser-local progress as an offline/unauthenticated fallback and syncs when a signed-in session and database are available.
- The server-side stream route resolves AniList `idMal` through `GET /v1/streams/mal/{malId}/episode/{episode}?audio=sub|dub&quality=best`. It validates AniList/episode IDs and audio, applies a 12-second timeout to AniList and ani-api requests, maps upstream errors to safe client responses, and only returns HTTPS HLS playlist URLs. `ANI_API_KEY` is sent only from the server in the `X-API-Key` header. Anivexa provides episode discovery.
- Adult content services are not exposed in the general catalogue or navigation. Any future adult area must be separately gated and limited to lawful, authorized material.

## Production release readiness

See [`docs/PRODUCTION_READINESS.md`](docs/PRODUCTION_READINESS.md) for the required pre-launch configuration, deployment checks, live smoke tests, rollback guidance, and release evidence. A pushed commit does not establish that production secrets, database migrations, upstream streaming services, or the deployed runtime are ready.

## Health and CI
- `GET /api/health` returns a lightweight JSON health response.
- GitHub Actions runs type-check, lint and production build on pushes to `main` and pull requests.
- Check Enzonic build/runtime logs for deployment-specific failures.

## Security
Never commit `.env.local`, provider secrets, tokens or database connection strings. Keep OAuth client secrets and Neon credentials in Enzonic's encrypted environment settings.


## Google OAuth setup

1. In Google Cloud Console, create or select a project and configure the OAuth consent screen.
2. Create an OAuth client ID with application type **Web application**.
3. Add the production authorized redirect URI exactly as `https://kumoritv.top/api/auth/callback/google`. For local development, add `http://localhost:3000/api/auth/callback/google`.
4. Set `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` in Enzonic's encrypted environment settings and in `.env.local` for local development.
5. Publish the consent screen, or add the account being tested as a test user while the app remains in testing mode.
6. Redeploy after changing production environment variables. Test both new and existing accounts.

The `/login` page invokes Auth.js server-side using provider ID `google` and redirects successful sign-ins to `/`. Auth.js manages the OAuth flow and session creation. Keep the client secret server-side; never use a `NEXT_PUBLIC_` variable for it.


## Discord OAuth setup

1. Create an application in the Discord Developer Portal and open its OAuth2 settings.
2. Add `https://kumoritv.top/api/auth/callback/discord` as a redirect URI. For local development, also add `http://localhost:3000/api/auth/callback/discord`.
3. Copy the application's Client ID to `AUTH_DISCORD_ID` and Client Secret to `AUTH_DISCORD_SECRET` in Enzonic's encrypted environment settings (and `.env.local` locally).
4. Redeploy after changing production variables, then test the Continue with Discord flow with both a new account and an account that already exists.

The `/login` page invokes the configured Auth.js `discord` provider server-side and redirects successful sign-ins to `/`. Keep the client secret server-side and never expose it through a `NEXT_PUBLIC_` variable.

## AniList OAuth setup

1. Sign in to AniList and open its API client registration page at `https://anilist.co/settings/developer`.
2. Register an OAuth application for KumoriTV and set its redirect URI to exactly `https://kumoritv.top/api/auth/callback/anilist`. For local development, use `http://localhost:3000/api/auth/callback/anilist` in a separate local client or configure the redirect supported by your registered client.
3. Copy the client ID to `AUTH_ANILIST_ID` and the client secret to `AUTH_ANILIST_SECRET` in Enzonic's encrypted production environment and `.env.local` for local development.
4. Redeploy after updating production variables, then test the Continue with AniList flow and verify the returned AniList username/avatar on the session-backed account.

The custom Auth.js provider exchanges the authorization code at AniList's OAuth token endpoint, then queries the AniList GraphQL `Viewer` profile. Profile lookup has a timeout and validates the returned viewer before accepting it. AniList does not provide a public email through this profile query, so account identity is based on the AniList OAuth provider/account ID. Keep the client secret server-side.

## Passwordless email sign-in (Resend)

1. Create a Resend account and verify the domain used for your sender address.
2. Create an API key with permission to send email and set it as `AUTH_RESEND_KEY` in Enzonic's encrypted environment and `.env.local` locally.
3. Set `AUTH_EMAIL_FROM` to a sender on the verified domain, for example `KumoriTV <login@kumoritv.top>`.
4. Ensure the production `AUTH_URL` is `https://kumoritv.top`, then deploy and test the sign-in and registration forms with an inbox you can access.

Both `/login` and `/register` use Auth.js's Resend email provider. Email addresses are trimmed, normalized to lowercase and validated server-side before a verification link is requested. The same verified email can be used to register or sign in; the account is not considered authenticated until the link is completed. Check Resend delivery logs and Auth.js runtime logs when testing. Never commit the API key.


## Profile avatars

Signed-in users can change or remove their profile picture from `/profile`. `PATCH /api/profile/avatar` accepts a multipart `avatar` file and `DELETE /api/profile/avatar` clears it. The endpoint accepts JPEG, PNG, WebP and GIF files up to 256 KB, verifies file signatures, and stores the image as a data URL in the Auth.js `users.image` column. Avatar data is private to the authenticated account; no third-party image-hosting credentials are required. Large uploads are intentionally rejected to keep database rows bounded.
