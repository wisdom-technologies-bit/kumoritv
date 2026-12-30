-- 001_account_preferences.sql
-- Apply after the base tables in db/schema.sql exist.
-- Safe to re-run: every column and constraint is guarded/idempotent.

ALTER TABLE user_preferences
  ADD COLUMN IF NOT EXISTS preferred_genres TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS preferred_theme TEXT NOT NULL DEFAULT 'system',
  ADD COLUMN IF NOT EXISTS preferred_playback_speed NUMERIC(3,2) NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS autoplay_next BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS email_episode_updates BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS email_product_updates BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS subtitle_size TEXT NOT NULL DEFAULT 'medium',
  ADD COLUMN IF NOT EXISTS subtitle_background TEXT NOT NULL DEFAULT 'dark';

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
