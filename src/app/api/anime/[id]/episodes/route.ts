import { NextResponse } from "next/server";
import { anivexa } from "@/lib/services";

const allowedProviders = new Set([
  "mkissa", "reanime", "anikoto", "animegg", "animenosub",
  "anizone", "aniwaves", "senshi", "kickassanime", "animedunya",
  "animeonsen", "ani.pm"
]);

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) {
    return NextResponse.json({ error: "Invalid AniList ID." }, { status: 400 });
  }

  const url = new URL(request.url);
  const requested = url.searchParams.getAll("provider");
  const providers = requested.length
    ? requested.filter((provider) => allowedProviders.has(provider.toLowerCase()))
    : undefined;

  if (requested.length && (!providers?.length || providers.length !== requested.length)) {
    return NextResponse.json({ error: "One or more providers are not supported." }, { status: 400 });
  }

  try {
    const data = await anivexa.episodes(Number(id), providers);
    return NextResponse.json(data, {
      headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300" }
    });
  } catch {
    return NextResponse.json({ error: "Episode sources are temporarily unavailable." }, { status: 502 });
  }
}