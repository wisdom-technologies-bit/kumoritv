import { NextResponse } from "next/server";
import { fetchJsonWithTimeout } from "@/lib/fetch-json-timeout";

const ANILIST_ENDPOINT = "https://graphql.anilist.co";
const query = `
query KumoriHome($season: MediaSeason, $year: Int) {
  trending: Page(page: 1, perPage: 12) {
    media(sort: TRENDING_DESC, type: ANIME, isAdult: false) {
      id idMal title { romaji english native } description(asHtml: false)
      coverImage { extraLarge large color } bannerImage
      averageScore episodes format status seasonYear genres
      nextAiringEpisode { episode airingAt }
    }
  }
  popular: Page(page: 1, perPage: 12) {
    media(sort: POPULARITY_DESC, type: ANIME, isAdult: false) {
      id idMal title { romaji english native } description(asHtml: false)
      coverImage { extraLarge large color } averageScore episodes format status seasonYear genres
    }
  }
  seasonal: Page(page: 1, perPage: 12) {
    media(sort: POPULARITY_DESC, type: ANIME, season: $season, seasonYear: $year, isAdult: false) {
      id idMal title { romaji english native } description(asHtml: false)
      coverImage { extraLarge large color } averageScore episodes format status seasonYear genres
    }
  }
}`;

function currentSeason(date: Date) {
  const month = date.getUTCMonth() + 1;
  if (month <= 3) return { season: "WINTER", year: date.getUTCFullYear() };
  if (month <= 6) return { season: "SPRING", year: date.getUTCFullYear() };
  if (month <= 9) return { season: "SUMMER", year: date.getUTCFullYear() };
  return { season: "FALL", year: date.getUTCFullYear() };
}

export async function GET() {
  try {
    const { response, data } = await fetchJsonWithTimeout(ANILIST_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query, variables: currentSeason(new Date()) }),
      next: { revalidate: 900 }
    }, 10_000);
    if (!response.ok || !data || typeof data !== "object" || !("data" in data)) {
      return NextResponse.json({ error: "Anime catalogue is temporarily unavailable." }, { status: 502 });
    }
    return NextResponse.json(data.data, {
      headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600" }
    });
  } catch {
    return NextResponse.json({ error: "Could not reach the anime catalogue." }, { status: 502 });
  }
}