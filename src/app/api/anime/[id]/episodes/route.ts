import { NextResponse } from "next/server";
import { anivexa } from "@/lib/services";
import { safePlainText } from "@/lib/api-validation";

const allowedProviders = new Set([
  "mkissa", "reanime", "anikoto", "animegg", "anineko", "anidbapp", "anihq", "pahenime", "animesalt", "anipm", "animeheaven", "mmani",
  "2dhive", "animenosub", "anizone", "anibd", "senshi", "kaa",
  "animedunya", "kickassanime", "animeonsen", "aniwaves", "ani.pm", "kaa"
]);

type Episode = { id?: string; number: number; title?: string; filler?: boolean; audio?: "sub" | "dub" };
type ProviderResult = {
  meta?: { title?: string; malId?: number };
  episodes?: { sub?: Episode[]; dub?: Episode[] };
  error?: string;
};

function normalizeEpisodes(input: unknown): Record<string, ProviderResult> {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("The episode service returned an invalid response.");
  }
  const result: Record<string, ProviderResult> = {};
  for (const [rawName, rawValue] of Object.entries(input)) {
    const name = rawName.toLowerCase();
    if (!allowedProviders.has(name) || !rawValue || typeof rawValue !== "object" || Array.isArray(rawValue)) continue;
    const value = rawValue as Record<string, unknown>;
    const rawEpisodes = value.episodes && typeof value.episodes === "object"
      ? value.episodes as Record<string, unknown>
      : {};
    const normalizeTrack = (track: unknown, audio: "sub" | "dub"): Episode[] => {
      if (!Array.isArray(track)) return [];
      return track.flatMap((item): Episode[] => {
        if (!item || typeof item !== "object") return [];
        const episode = item as Record<string, unknown>;
        const number = Number(episode.number);
        if (!Number.isFinite(number) || number < 1 || number > 5000) return [];
        return [{
          number,
          ...(safePlainText(episode.id, 200) ? { id: safePlainText(episode.id, 200) } : {}),
          ...(safePlainText(episode.title, 300) ? { title: safePlainText(episode.title, 300) } : {}),
          ...(typeof episode.filler === "boolean" ? { filler: episode.filler } : {}),
          audio,
        }];
      }).sort((a, b) => a.number - b.number);
    };
    const meta = value.meta && typeof value.meta === "object" ? value.meta as Record<string, unknown> : {};
    const errorValue = value.error;
    const errorMessage = typeof errorValue === "string"
      ? errorValue
      : errorValue && typeof errorValue === "object" && "message" in errorValue && typeof (errorValue as { message?: unknown }).message === "string"
        ? (errorValue as { message: string }).message
        : undefined;
    result[name] = {
      meta: {
        ...(safePlainText(meta.title, 200) ? { title: safePlainText(meta.title, 200) } : {}),
        ...(Number.isSafeInteger(meta.malId) ? { malId: Number(meta.malId) } : {}),
      },
      episodes: {
        sub: normalizeTrack(rawEpisodes.sub, "sub"),
        dub: normalizeTrack(rawEpisodes.dub, "dub"),
      },
      ...(safePlainText(errorMessage, 240) ? { error: safePlainText(errorMessage, 240) } : {}),
    };
  }
  return result;
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(Number(id)) || Number(id) < 1) {
    return NextResponse.json({ error: "Invalid AniList ID." }, { status: 400 });
  }

  const requested = new URL(request.url).searchParams.getAll("provider");
  const providers = requested.map((provider) => provider.toLowerCase());
  if (providers.some((provider) => !allowedProviders.has(provider))) {
    return NextResponse.json({ error: "One or more providers are not supported." }, { status: 400 });
  }

  try {
    const raw = await anivexa.episodes(Number(id), providers.length ? [...new Set(providers)] : undefined);
    const data = normalizeEpisodes(raw);
    return NextResponse.json(data, {
      headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300" },
    });
  } catch {
    return NextResponse.json({ error: "Episode sources are temporarily unavailable." }, { status: 502 });
  }
}
