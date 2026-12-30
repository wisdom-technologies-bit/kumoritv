import type { Pool } from "@neondatabase/serverless";

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

/**
 * Distributed fixed-window limiter backed by Neon. Unlike an in-memory map,
 * counters are shared across serverless instances and deployment regions.
 */
export async function consumeRateLimit(
  pool: Pool,
  key: string,
  limit: number,
  windowMs: number
): Promise<RateLimitResult> {
  const result = await pool.query<{ request_count: number; window_started_at: Date | string }>(
    `INSERT INTO api_rate_limits (key, window_started_at, request_count)
     VALUES ($1, NOW(), 1)
     ON CONFLICT (key) DO UPDATE SET
       window_started_at = CASE
         WHEN api_rate_limits.window_started_at <= NOW() - ($3::double precision * INTERVAL '1 millisecond')
         THEN NOW() ELSE api_rate_limits.window_started_at END,
       request_count = CASE
         WHEN api_rate_limits.window_started_at <= NOW() - ($3::double precision * INTERVAL '1 millisecond')
         THEN 1 ELSE api_rate_limits.request_count + 1 END
     RETURNING request_count, window_started_at`,
    [key, limit, windowMs]
  );
  const row = result.rows[0];
  if (!row) throw new Error("Rate limiter did not return a counter.");
  const startedAt = new Date(row.window_started_at).getTime();
  const retryAfterSeconds = Math.max(1, Math.ceil((startedAt + windowMs - Date.now()) / 1000));
  return {
    allowed: row.request_count <= limit,
    remaining: Math.max(0, limit - row.request_count),
    retryAfterSeconds
  };
}
