# KumoriTV

A cinematic anime discovery platform with a custom glassmorphism design system.

## Stack
- Next.js App Router + TypeScript
- Auth.js v5: Google, Discord, AniList OAuth and email magic links
- Neon PostgreSQL via the Auth.js Neon adapter
- AniList GraphQL for anime metadata and discovery
- Anivexa API service adapter for episode mapping and provider playback metadata

## Local setup
1. Use Node.js 20.9 or newer.
2. Copy `.env.example` to `.env.local` and fill in the required credentials.
3. Run `npm install`.
4. Apply `db/schema.sql` to your Neon database.
5. Run `npm run dev`.

## Authentication callback URLs
Register these callbacks with the respective providers:
- Google: `https://kumoritv.top/api/auth/callback/google`
- Discord: `https://kumoritv.top/api/auth/callback/discord`
- AniList: `https://kumoritv.top/api/auth/callback/anilist`

Email magic links use the Auth.js Resend provider. Configure `AUTH_RESEND_KEY` and a verified `AUTH_EMAIL_FROM` sender. Set a strong `AUTH_SECRET`.

## Environment variables
See `.env.example`. Never commit real credentials, tokens or database connection strings. Use deployment environment settings for production secrets.

## API integrations
- AniList GraphQL supplies the main public catalogue; adult titles are excluded from queries.
- `src/lib/services.ts` wraps Anivexa's documented `/map/:anilistId`, `/episodes/:anilistId` and `/watch/:provider/:anilistId/sub|dub/:provider-:ep` routes.
- The deployed ani-cli service contract needs a verified response schema before it is wired into application routes.
- The adult API is not exposed in the general catalogue or navigation. Any future adult area must be separately gated and must only surface lawful, authorized material.

## Neon schema
The SQL in `db/schema.sql` creates Auth.js adapter tables plus watchlist, watch-progress and user-preference tables. Apply it once to the Neon database before enabling database-backed sessions.

## Deployment
Deploy the Next.js app to your chosen Node-compatible host, configure the production environment variables, then point `kumoritv.top` to that deployment. Set `NEXT_PUBLIC_APP_URL` and `AUTH_URL` to the canonical HTTPS origin.
