const ANIVEXA = process.env.ANIVEXA_API_URL;
const ANI_API = process.env.ANI_API_URL;

function serviceUrl(base: string | undefined, path: string) {
  if (!base) throw new Error("Anime service URL is not configured");
  return `${base.replace(/\/$/, "")}/${path.replace(/^\//, "")}`;
}

async function serviceFetch<T>(url: string): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { accept: "application/json" },
      next: { revalidate: 120 },
    });
    if (!response.ok) throw new Error(`Anime provider returned ${response.status}`);
    return await response.json() as T;
  } finally {
    clearTimeout(timeout);
  }
}

export const anivexa = {
  map: (anilistId: number) =>
    serviceFetch<unknown>(serviceUrl(ANIVEXA, `map/${anilistId}`)),
  episodes: (anilistId: number, providers?: string[]) => {
    const providerPath = providers?.length ? providers.join("/") + "/" : "";
    return serviceFetch<unknown>(serviceUrl(ANIVEXA, `episodes/${providerPath}${anilistId}`));
  },
  watch: (provider: string, anilistId: number, audio: "sub" | "dub", episode: string) =>
    serviceFetch<unknown>(serviceUrl(ANIVEXA, `watch/${encodeURIComponent(provider)}/${anilistId}/${audio}/${encodeURIComponent(provider)}-${encodeURIComponent(episode)}`))
};

// The deployed ani-cli HTTP contract is intentionally not assumed here.
// Add routes after confirming its actual response schema and health endpoint.
export const aniApiBaseUrl = ANI_API;
