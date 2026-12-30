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
