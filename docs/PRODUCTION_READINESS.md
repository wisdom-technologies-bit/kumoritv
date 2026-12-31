# Production release readiness

Use this checklist for every production release. A successful Git push is not a release approval: confirm the Enzonic deployment and run the checks against the deployed domain.

## Before enabling production traffic

- [ ] Set `AUTH_SECRET` to a unique, high-entropy production value.
- [ ] Set `AUTH_URL` and `NEXT_PUBLIC_APP_URL` to `https://kumoritv.top`.
- [ ] Set `DATABASE_URL` to the Neon pooled production connection string.
- [ ] Apply `db/schema.sql` to a new database, or apply every unapplied migration in order from `db/migrations/`. Do not re-run migrations blindly.
- [ ] Configure the required OAuth credentials and exact production callback URLs for each enabled provider.
- [ ] Configure Resend sender verification and test delivery before advertising email sign-in.
- [ ] Configure `ANI_API_URL` and `ANI_API_KEY` in encrypted server-side environment settings; verify stream-provider access.
- [ ] Configure `STREAM_PROXY_SECRET` with a unique cryptographically random value of at least 32 characters; never reuse `AUTH_SECRET`.
- [ ] Confirm `ANIVEXA_API_URL` is reachable from the deployment runtime.
- [ ] Confirm all environment variables are set for the Production environment, not only Preview.

## Deployment verification

1. Confirm the latest intended commit is deployed and the Enzonic build completed successfully.
2. Open `https://kumoritv.top/api/health`. Require HTTP 200 and `status: "ok"`; investigate every degraded required dependency. Optional ani-api health status may remain not configured unless an explicit health URL exists.
3. Check the homepage, browse/search/filter/pagination, anime detail, and `/watch/{id}` routes on mobile and desktop.
4. Test each enabled sign-in provider, sign-out, session persistence, and account-specific data isolation.
5. Test watchlist, favourites, ratings, and watch progress using a test account. Confirm one account cannot read or modify another account's records.
6. Test episode discovery and sub/dub stream resolution with a title and episode known to be available from the configured providers. Confirm ani-api preference, Anivexa fallback, same-origin HLS manifest delivery, nested playlists, subtitle/audio renditions, segment/key requests, byte-range seeking, quality selection, retry, and episode navigation.
7. Review deployment logs for runtime errors, failed upstream requests, database schema errors, and authentication callback failures.
8. Verify custom-domain HTTPS, DNS, security headers, and provider callback URLs.
9. Keep the previous known-good deployment available for rollback. If a critical check fails, roll back and investigate before retrying.

## Release evidence

Record the deployed commit SHA, Enzonic deployment URL/ID, CI run URL, health response, migration status, and the date of the manual smoke test in the release notes. Do not record secrets, tokens, or full database connection strings.

## Current known external prerequisites

- Production environment variables and OAuth/Resend provider configuration are operator-managed.
- Neon schema and migrations require execution against the intended database; repository commits do not apply SQL.
- Real stream availability depends on upstream AniList, Anivexa, and ani-api service contracts and cannot be established by a successful application build alone.
- CI and browser tests must pass on the release commit; do not mark a checklist item verified based solely on code being pushed.
