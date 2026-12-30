# Database migrations

Apply migrations in filename order after the base tables in `db/schema.sql` have been created.

## Current migrations

- `001_account_preferences.sql` adds account-level discovery, theme, playback, notification and subtitle preferences, plus database constraints.
- `002_user_query_indexes.sql` adds indexes for Auth.js account/session lookups and the user-scoped watchlist list/status queries.
- `003_api_rate_limits.sql` creates shared Neon counters used by the distributed API rate limiter.

## Applying

Run each migration against the intended Neon database using the Neon SQL Editor or your normal PostgreSQL migration runner. Migrations are written to be safe to re-run where practical. Keep a record of the filename and successful application in your deployment notes; do not mark a migration applied if its SQL execution failed.

The canonical `db/schema.sql` remains the complete fresh-install schema. The numbered files are incremental upgrades for an existing installation.
