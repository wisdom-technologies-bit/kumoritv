export type TimedJsonResponse = {
  response: Response;
  data: unknown;
};

/**
 * Fetch and consume a JSON response within one deadline. The timer remains
 * active while the response body is being read, not just until headers arrive.
 */
export async function fetchJsonWithTimeout(
  input: string | URL,
  init: RequestInit & { next?: { revalidate?: number | false; tags?: string[] } } = {},
  timeoutMs = 10_000
): Promise<TimedJsonResponse> {
  if (!Number.isFinite(timeoutMs) || timeoutMs < 1 || timeoutMs > 120_000) {
    throw new Error("Invalid upstream timeout.");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const externalSignal = init.signal;
  const abortFromCaller = () => controller.abort();

  if (externalSignal?.aborted) controller.abort();
  else externalSignal?.addEventListener("abort", abortFromCaller, { once: true });

  try {
    const response = await fetch(input, { ...init, signal: controller.signal });
    const data: unknown = await response.json().catch(() => null);
    return { response, data };
  } finally {
    clearTimeout(timeout);
    externalSignal?.removeEventListener("abort", abortFromCaller);
  }
}

const RETRYABLE_STATUSES = new Set([408, 429, 500, 502, 503, 504]);

/**
 * Bounded retry for read-only upstream requests. Callers must not use this
 * helper for mutations or other non-idempotent operations.
 */
export async function fetchJsonWithRetry(
  input: string | URL,
  init: RequestInit & { next?: { revalidate?: number | false; tags?: string[] } } = {},
  timeoutMs = 10_000,
  maxAttempts = 2
): Promise<TimedJsonResponse> {
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 3) {
    throw new Error("Invalid upstream retry count.");
  }

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    if (init.signal?.aborted) throw new Error("Upstream request aborted.");
    try {
      const result = await fetchJsonWithTimeout(input, init, timeoutMs);
      if (!RETRYABLE_STATUSES.has(result.response.status) || attempt === maxAttempts) {
        return result;
      }
      lastError = new Error(`Transient upstream status ${result.response.status}`);
    } catch (error) {
      if (init.signal?.aborted || attempt === maxAttempts) throw error;
      lastError = error;
    }

    // Short deterministic backoff; keep the total retry window bounded.
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, 200 * attempt);
      const signal = init.signal;
      const abort = () => {
        clearTimeout(timer);
        reject(new Error("Upstream request aborted."));
      };
      if (signal?.aborted) abort();
      else signal?.addEventListener("abort", abort, { once: true });
    });
  }
  throw lastError instanceof Error ? lastError : new Error("Upstream request failed.");
}
