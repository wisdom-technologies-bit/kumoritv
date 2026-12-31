import { NextResponse } from "next/server";
import { isValidStreamTarget, signStreamProxyUrl } from "@/lib/stream-proxy";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

const ANILIST_QUERY = `query($id:Int){Media(id:$id,type:ANIME,isAdult:false){id idMal}}`;
const REQUEST_TIMEOUT_MS = 12000;
const allowedQualities = new Set(["best", "1080p", "720p", "480p", "360p"]);
const allowedProviders = new Set([
  "mkissa", "reanime", "anikoto", "animegg", "anineko", "anidbapp", "anihq", "pahenime", "animesalt", "anipm", "animeheaven", "mmani", "2dhive",
  "animenosub", "anizone", "anibd", "senshi", "kaa", "animedunya",
  "kickassanime", "animeonsen", "aniwaves", "ani.pm",
]);

type StreamEntry = {
  url?: unknown;
  type?: unknown;
  server?: unknown;
  headers?: unknown;
  referer?: unknown;
  subtitles?: unknown;
  isActive?: unknown;
  priority?: unknown;
  intro?: unknown;
  outro?: unknown;
  playlist_key?: unknown;
  playlistKey?: unknown;
  key?: unknown;
};

function validStreamUrl(value: unknown): value is string {
  return typeof value === "string" && value.length <= 4096 && isValidStreamTarget(value);
}

async function fetchJson(url: string, init: RequestInit = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal, cache: "no-store", redirect: "follow" });
    const data: unknown = await response.json().catch(() => null);
    return { response, data };
  } finally {
    clearTimeout(timeout);
  }
}

function safeHeaders(entry: StreamEntry) {
  const headers: Record<string, string> = {};
  if (entry.headers && typeof entry.headers === "object" && !Array.isArray(entry.headers)) {
    for (const [key, value] of Object.entries(entry.headers)) {
      if (/^[a-zA-Z0-9-]{1,64}$/.test(key) && typeof value === "string" && value.length <= 2048 &&
        !["host", "cookie", "authorization", "connection", "content-length", "range"].includes(key.toLowerCase())) {
        headers[key] = value;
      }
    }
  }
  if (typeof entry.referer === "string" && entry.referer.length <= 2048 &&
      !Object.keys(headers).some((key) => key.toLowerCase() === "referer")) headers.Referer = entry.referer;
  return headers;
}

async function resolveAnivexa(anilistId: number, episode: number, audio: "sub" | "dub", quality: string) {
  if (!process.env.STREAM_PROXY_SECRET || process.env.STREAM_PROXY_SECRET.length < 32) {
    throw new Error("The signed stream proxy is not configured.");
  }
  const base = process.env.ANIVEXA_API_URL?.replace(/\/$/, "");
  if (!base) throw new Error("Anivexa is not configured.");
  const catalog = await fetchJson(`${base}/episodes/${anilistId}`);
  if (!catalog.response.ok || !catalog.data || typeof catalog.data !== "object" || Array.isArray(catalog.data)) {
    throw new Error("Anivexa episode lookup failed.");
  }

  const candidates: Array<{ provider: string; id: string }> = [];
  for (const [provider, raw] of Object.entries(catalog.data)) {
    if (!allowedProviders.has(provider.toLowerCase()) || !raw || typeof raw !== "object") continue;
    const episodes = (raw as { episodes?: Record<string, unknown> }).episodes;
    const list = episodes?.[audio];
    if (!Array.isArray(list)) continue;
    const match = list.find((item) => item && typeof item === "object" &&
      Number((item as { number?: unknown }).number) === episode &&
      typeof (item as { id?: unknown }).id === "string");
    if (!match) continue;
    const id = (match as { id: string }).id;
    if (!/^watch\/[a-zA-Z0-9._/-]+$/.test(id) || id.includes("..")) continue;
    candidates.push({ provider: provider.toLowerCase(), id });
  }

  const resolvedCandidates = await Promise.all(candidates.map(async (candidate) => {
    try {
      const watch = await fetchJson(base + "/" + candidate.id, {}, 7000);
      if (!watch.response.ok || !watch.data || typeof watch.data !== "object" || Array.isArray(watch.data)) return null;
      const watchPayload = watch.data as { streams?: unknown; playlist_key?: unknown; playlistKey?: unknown; key?: unknown };
      const streams = watchPayload.streams;
      if (!Array.isArray(streams)) return null;
      const entries = streams.filter((item): item is StreamEntry => {
        if (!item || typeof item !== "object") return false;
        const entry = item as StreamEntry;
        if (!validStreamUrl(entry.url)) return false;
        const type = typeof entry.type === "string" ? entry.type.toLowerCase() : "";
        return !["embed", "dash", "mpd", "mkv"].includes(type) && !/\.mkv(?:$|[?#])/i.test(entry.url);
      });
      if (!entries.length) return null;
      const withSubtitles = entries.filter((entry) => Array.isArray(entry.subtitles) &&
        entry.subtitles.some((subtitle) => subtitle && typeof subtitle === "object" &&
          validStreamUrl((subtitle as Record<string, unknown>).url) &&
          /\.vtt(?:$|[?#])/i.test((subtitle as Record<string, unknown>).url as string)));
      const preferredEntries = withSubtitles.length > 0 ? withSubtitles : entries;
      preferredEntries.sort((a, b) => Number(b.isActive === true) - Number(a.isActive === true) ||
        (Number(b.priority) || 0) - (Number(a.priority) || 0));
      const streamWinner = preferredEntries[0];
      const upstreamUrl = streamWinner.url as string;
      const headers = safeHeaders(streamWinner);
      const kind = streamWinner.type === "mp4" || /\.(mp4|webm)(?:$|[?#])/i.test(upstreamUrl) ? "segment" : "manifest";
      const playlistKeyValue = streamWinner.playlist_key ?? streamWinner.playlistKey ?? streamWinner.key ??
        watchPayload.playlist_key ?? watchPayload.playlistKey ?? watchPayload.key;
      const playlistKey = typeof playlistKeyValue === "string" && playlistKeyValue.length <= 2048 ? playlistKeyValue : undefined;
      const proxiedUrl = signStreamProxyUrl(upstreamUrl, headers, kind, { playlistKey });
      const subtitles = Array.isArray(streamWinner.subtitles)
        ? (await Promise.all(streamWinner.subtitles.map(async (raw) => {
            if (!raw || typeof raw !== "object") return [];
            const track = raw as Record<string, unknown>;
            if (!validStreamUrl(track.url) || !/\.vtt(?:$|[?#])/i.test(track.url)) return [];
            const label = typeof track.label === "string" ? track.label.slice(0, 100) : "Subtitles";
            const srclang = typeof track.srclang === "string" ? track.srclang.slice(0, 20) : undefined;
            return [{
              url: signStreamProxyUrl(track.url, headers, "segment"),
              label,
              ...(srclang ? { srclang } : {}),
              default: track.default === true,
            }];
          }))).flat()
        : [];
      return {
        master_url: proxiedUrl,
        proxied_master_url: proxiedUrl,
        type: kind === "segment" ? "mp4" : "hls",
        subtitles,
        provider: candidate.provider,
        quality_selected: quality,
      };
    } catch {
      return null;
    }
  }));
  const resolved = resolvedCandidates.find((candidate) => candidate !== null);
  if (resolved) return resolved;
  throw new Error("No Anivexa provider returned a playable stream.");
}

async function resolveAniApi(anilistId: number, episode: number, audio: string, quality: string) {
  const base = process.env.ANI_API_URL?.replace(/\/$/, "");
  const key = process.env.ANI_API_KEY;
  if (!base || !key) throw new Error("ani-api is not configured.");
  const apiBase = new URL(base);
  if (apiBase.protocol !== "https:" && apiBase.hostname !== "localhost") throw new Error("ani-api URL must use HTTPS.");
  const identity = await fetchJson("https://graphql.anilist.co", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ query: ANILIST_QUERY, variables: { id: anilistId } }),
  });
  if (!identity.response.ok) throw new Error("AniList MAL mapping lookup failed.");
  const malId = (identity.data as { data?: { Media?: { idMal?: number | null } } } | null)?.data?.Media?.idMal;
  if (!Number.isSafeInteger(malId) || !malId || malId < 1) throw new Error("No MAL mapping.");
  const target = new URL(`/v1/streams/mal/${malId}/episode/${episode}`, apiBase);
  target.searchParams.set("audio", audio);
  target.searchParams.set("quality", quality);
  const result = await fetchJson(target.toString(), { headers: { "X-API-Key": key, accept: "application/json" } });
  if (!result.response.ok) throw new Error(`ani-api returned ${result.response.status}`);
  if (!result.data || typeof result.data !== "object" || Array.isArray(result.data)) throw new Error("Invalid ani-api payload.");
  const stream = result.data as { master_url?: unknown; proxied_master_url?: unknown; provider?: unknown; quality_selected?: unknown };
  const master = validStreamUrl(stream.master_url) ? stream.master_url : undefined;
  const proxied = validStreamUrl(stream.proxied_master_url) ? stream.proxied_master_url : undefined;
  if (!master && !proxied) throw new Error("ani-api returned no secure HLS playlist.");
  const upstreamPlaylist = proxied ?? master;
  if (!upstreamPlaylist) throw new Error("ani-api returned no usable playlist.");
  const proxySecretReady = Boolean(process.env.STREAM_PROXY_SECRET && process.env.STREAM_PROXY_SECRET.length >= 32);
  const sameOriginPlaylist = proxySecretReady
    ? signStreamProxyUrl(upstreamPlaylist, {}, "manifest")
    : upstreamPlaylist;
  return {
    master_url: sameOriginPlaylist,
    proxied_master_url: sameOriginPlaylist,
    type: "hls",
    provider: typeof stream.provider === "string" ? stream.provider.slice(0, 80) : "ani-api",
    quality_selected: typeof stream.quality_selected === "string" ? stream.quality_selected.slice(0, 40) : quality,
  };
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(Number(id)) || Number(id) < 1) {
    return NextResponse.json({ error: "Invalid AniList ID." }, { status: 400 });
  }
  const url = new URL(request.url);
  const episodeValue = url.searchParams.get("episode");
  const episode = Number(episodeValue);
  const audio = url.searchParams.get("audio") ?? "sub";
  const quality = url.searchParams.get("quality") ?? "best";
  if (!episodeValue || !/^\d+$/.test(episodeValue) || !Number.isSafeInteger(episode) || episode < 1 || episode > 5000) {
    return NextResponse.json({ error: "A valid episode number is required." }, { status: 400 });
  }
  if (audio !== "sub" && audio !== "dub") return NextResponse.json({ error: "Audio must be either sub or dub." }, { status: 400 });
  if (!allowedQualities.has(quality)) return NextResponse.json({ error: "Unsupported video quality." }, { status: 400 });

  try {
    try {
      const stream = await resolveAniApi(Number(id), episode, audio, quality);
      return NextResponse.json(stream, { headers: { "Cache-Control": "private, no-store" } });
    } catch {
      const fallback = await resolveAnivexa(Number(id), episode, audio, quality);
      return NextResponse.json(fallback, { headers: { "Cache-Control": "private, no-store" } });
    }
  } catch {
    return NextResponse.json(
      { error: "Neither ani-api nor Anivexa could resolve a playable stream. Refresh or try another episode." },
      { status: 502, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
