-- 002_user_query_indexes.sql
-- Apply after the base schema and 001_account_preferences.sql.

CREATE INDEX IF NOT EXISTS accounts_user_idx ON accounts("userId");
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions("userId");
CREATE INDEX IF NOT EXISTS watchlist_user_created_idx ON watchlist("userId", created_at DESC);
CREATE INDEX IF NOT EXISTS watchlist_user_status_created_idx ON watchlist("userId", status, created_at DESC);
