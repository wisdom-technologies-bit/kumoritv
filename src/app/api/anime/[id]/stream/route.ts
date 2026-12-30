import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const ANILIST_QUERY = `query($id:Int){Media(id:$id,type:ANIME,isAdult:false){id idMal}}`;
const REQUEST_TIMEOUT_MS = 12000;

type AniApiStream = {
  master_url?: unknown;
  proxied_master_url?: unknown;
  provider?: unknown;
  quality_selected?: unknown;
  [key: string]: unknown;
};

function validStreamUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 4096) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

function errorMessage(data: unknown, fallback: string) {
  if (!data || typeof data !== "object") return fallback;
  const record = data as Record<string, unknown>;
  for (const key of ["detail", "error", "message"]) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim().slice(0, 220);
  }
  return fallback;
}

async function fetchJson(url: string, init: RequestInit, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal, cache: "no-store" });
    const data: unknown = await response.json().catch(() => null);
    return { response, data };
  } finally {
    clearTimeout(timeout);
  }
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(Number(id)) || Number(id) < 1) {
    return NextResponse.json({ error: "Invalid AniList ID." }, { status: 400 });
  }

  const requestUrl = new URL(request.url);
  const episodeValue = requestUrl.searchParams.get("episode");
  const episode = Number(episodeValue);
  const audioValue = requestUrl.searchParams.get("audio") ?? "sub";
  const qualityValue = requestUrl.searchParams.get("quality") ?? "best";
  const allowedQualities = new Set(["best", "1080p", "720p", "480p", "360p"]);
  if (!episodeValue || !/^\d+$/.test(episodeValue) || !Number.isSafeInteger(episode) || episode < 1 || episode > 5000) {
    return NextResponse.json({ error: "A valid episode number is required." }, { status: 400 });
  }
  if (audioValue !== "sub" && audioValue !== "dub") {
    return NextResponse.json({ error: "Audio must be either sub or dub." }, { status: 400 });
  }
  if (!allowedQualities.has(qualityValue)) {
    return NextResponse.json({ error: "Unsupported video quality." }, { status: 400 });
  }

  const base = process.env.ANI_API_URL?.replace(/\/$/, "");
  const key = process.env.ANI_API_KEY;
  if (!base || !key) {
    return NextResponse.json({ error: "Stream service is not configured." }, { status: 503 });
  }

  let apiBase: URL;
  try {
    apiBase = new URL(base);
    if (apiBase.protocol !== "https:" && apiBase.hostname !== "localhost") throw new Error("Invalid service URL");
  } catch {
    return NextResponse.json({ error: "Stream service configuration is invalid." }, { status: 503 });
  }

  try {
    const identity = await fetchJson("https://graphql.anilist.co", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query: ANILIST_QUERY, variables: { id: Number(id) } }),
    });
    if (!identity.response.ok) {
      return NextResponse.json({ error: "Could not look up this anime's MAL mapping." }, { status: 502 });
    }

    const media = (identity.data as { data?: { Media?: { idMal?: number | null } } } | null)?.data?.Media;
    const malId = media?.idMal;
    if (!Number.isSafeInteger(malId) || !malId || malId < 1) {
      return NextResponse.json({ error: "This title has no MAL mapping for stream lookup." }, { status: 404 });
    }

    const target = new URL(`/v1/streams/mal/${malId}/episode/${episode}`, apiBase);
    target.searchParams.set("audio", audioValue);
    target.searchParams.set("quality", qualityValue);

    const result = await fetchJson(target.toString(), {
      headers: { "X-API-Key": key, accept: "application/json" },
    });
    if (!result.response.ok) {
      const upstreamStatus = result.response.status;
      const expired = upstreamStatus === 401 || upstreamStatus === 403 || upstreamStatus === 410;
      const status = upstreamStatus === 404 ? 404 : expired ? 410 : upstreamStatus === 429 ? 429 : 502;
      const message = expired
        ? "The stream link has expired or is no longer accessible. Refresh the stream to get a new link."
        : status === 404
          ? "No stream was found for this episode."
          : status === 429
            ? "The stream provider is receiving too many requests. Please wait and try again."
            : "The stream provider is temporarily unavailable.";
      return NextResponse.json(
        { error: message },
        { status, headers: { "Cache-Control": "private, no-store" } },
      );
    }

    if (!result.data || typeof result.data !== "object" || Array.isArray(result.data)) {
      return NextResponse.json({ error: "The stream provider returned an invalid response." }, { status: 502 });
    }

    const stream = result.data as AniApiStream;
    const masterUrl = validStreamUrl(stream.master_url) ? stream.master_url : undefined;
    const proxiedMasterUrl = validStreamUrl(stream.proxied_master_url) ? stream.proxied_master_url : undefined;
    if (!masterUrl && !proxiedMasterUrl) {
      return NextResponse.json({ error: "No secure HLS playlist was returned for this episode." }, { status: 502 });
    }

    return NextResponse.json({
      ...(masterUrl ? { master_url: masterUrl } : {}),
      ...(proxiedMasterUrl ? { proxied_master_url: proxiedMasterUrl } : {}),
      provider: typeof stream.provider === "string" ? stream.provider.slice(0, 80) : "ani-api",
      quality_selected: typeof stream.quality_selected === "string" ? stream.quality_selected.slice(0, 40) : "best",
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "AbortError";
    return NextResponse.json(
      { error: timedOut ? "Stream lookup timed out. Please try again." : "Could not resolve a stream right now." },
      { status: 502, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
