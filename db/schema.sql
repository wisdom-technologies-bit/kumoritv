-- KumoriTV authentication schema for @auth/neon-adapter.
-- Run this once against your Neon database before enabling database-backed auth.
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name TEXT,
  email TEXT UNIQUE,
  "emailVerified" TIMESTAMPTZ,
  image TEXT
);
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "userId" TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  provider TEXT NOT NULL,
  "providerAccountId" TEXT NOT NULL,
  refresh_token TEXT,
  access_token TEXT,
  expires_at BIGINT,
  token_type TEXT,
  scope TEXT,
  id_token TEXT,
  session_state TEXT,
  UNIQUE(provider, "providerAccountId")
);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "sessionToken" TEXT NOT NULL UNIQUE,
  "userId" TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS verification_token (
  identifier TEXT NOT NULL,
  token TEXT NOT NULL,
  expires TIMESTAMPTZ NOT NULL,
  PRIMARY KEY(identifier, token)
);
CREATE TABLE IF NOT EXISTS watchlist (
  id BIGSERIAL PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  "anilistId" INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'PLANNING',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE("userId", "anilistId")
);
CREATE TABLE IF NOT EXISTS watch_progress (
  id BIGSERIAL PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  "anilistId" INTEGER NOT NULL,
  episode INTEGER NOT NULL DEFAULT 1,
  progress_seconds INTEGER NOT NULL DEFAULT 0,
  progress_updated_at BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE("userId", "anilistId")
);
CREATE TABLE IF NOT EXISTS user_preferences (
  "userId" TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  preferred_audio TEXT NOT NULL DEFAULT 'sub',
  preferred_quality TEXT NOT NULL DEFAULT 'auto',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE watch_progress ADD COLUMN IF NOT EXISTS progress_updated_at BIGINT NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS watch_progress_user_updated_idx ON watch_progress("userId", updated_at DESC);

-- User-managed anime favourites (separate from watchlist status).
CREATE TABLE IF NOT EXISTS favorite_anime (
  id BIGSERIAL PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  "anilistId" INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE("userId", "anilistId")
);
CREATE INDEX IF NOT EXISTS favorite_anime_user_created_idx ON favorite_anime("userId", created_at DESC);

-- One private 1–10 personal score per user and anime.
CREATE TABLE IF NOT EXISTS anime_ratings (
  id BIGSERIAL PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  "anilistId" INTEGER NOT NULL,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 10),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE("userId", "anilistId")
);
CREATE INDEX IF NOT EXISTS anime_ratings_user_updated_idx ON anime_ratings("userId", updated_at DESC);
-- User-selected genres used to personalize discovery recommendations.
ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS preferred_genres TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- Account-selected colour theme: dark, light, or system.
ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS preferred_theme TEXT NOT NULL DEFAULT 'system';

-- Account-level playback defaults.
ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS preferred_playback_speed NUMERIC(3,2) NOT NULL DEFAULT 1;
ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS autoplay_next BOOLEAN NOT NULL DEFAULT TRUE;

-- Optional email notification preferences; security notices remain mandatory.
ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS email_episode_updates BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS email_product_updates BOOLEAN NOT NULL DEFAULT FALSE;

-- Subtitle appearance follows the signed-in account across devices.
ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS subtitle_size TEXT NOT NULL DEFAULT 'medium';
ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS subtitle_background TEXT NOT NULL DEFAULT 'dark';

-- Guard account preference values at the database boundary as well as in the UI.
-- NOT VALID keeps existing installations upgrade-safe while enforcing new writes.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_preferences_audio_check') THEN
    ALTER TABLE user_preferences ADD CONSTRAINT user_preferences_audio_check
      CHECK (preferred_audio IN ('sub', 'dub')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_preferences_quality_check') THEN
    ALTER TABLE user_preferences ADD CONSTRAINT user_preferences_quality_check
      CHECK (preferred_quality IN ('auto', '1080p', '720p', '480p', '360p')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_preferences_theme_check') THEN
    ALTER TABLE user_preferences ADD CONSTRAINT user_preferences_theme_check
      CHECK (preferred_theme IN ('dark', 'light', 'system')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_preferences_speed_check') THEN
    ALTER TABLE user_preferences ADD CONSTRAINT user_preferences_speed_check
      CHECK (preferred_playback_speed IN (0.5, 0.75, 1, 1.25, 1.5, 1.75, 2)) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_preferences_subtitle_size_check') THEN
    ALTER TABLE user_preferences ADD CONSTRAINT user_preferences_subtitle_size_check
      CHECK (subtitle_size IN ('small', 'medium', 'large')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_preferences_subtitle_background_check') THEN
    ALTER TABLE user_preferences ADD CONSTRAINT user_preferences_subtitle_background_check
      CHECK (subtitle_background IN ('dark', 'clear')) NOT VALID;
  END IF;
END $$;

-- Query indexes for authentication lookups and user-scoped library pages.
CREATE INDEX IF NOT EXISTS accounts_user_idx ON accounts("userId");
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions("userId");
CREATE INDEX IF NOT EXISTS watchlist_user_created_idx ON watchlist("userId", created_at DESC);
CREATE INDEX IF NOT EXISTS watchlist_user_status_created_idx ON watchlist("userId", status, created_at DESC);

-- Shared fixed-window counters for API rate limiting.
CREATE TABLE IF NOT EXISTS api_rate_limits (
  key TEXT PRIMARY KEY,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  request_count INTEGER NOT NULL DEFAULT 0 CHECK (request_count >= 0)
);
CREATE INDEX IF NOT EXISTS api_rate_limits_window_idx ON api_rate_limits(window_started_at);
