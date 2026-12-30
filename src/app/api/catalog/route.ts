import { NextResponse } from "next/server";

const ANILIST_ENDPOINT = "https://graphql.anilist.co";

const query = `
query KumoriHome {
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
    media(sort: POPULARITY_DESC, type: ANIME, season: WINTER, seasonYear: 2026, isAdult: false) {
      id idMal title { romaji english native } description(asHtml: false)
      coverImage { extraLarge large color } averageScore episodes format status seasonYear genres
    }
  }
}`;

export async function GET() {
  try {
    const response = await fetch(ANILIST_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query }),
      next: { revalidate: 900 }
    });
    if (!response.ok) {
      return NextResponse.json({ error: "Anime catalogue is temporarily unavailable." }, { status: 502 });
    }
    const result = await response.json();
    return NextResponse.json(result.data, {
      headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600" }
    });
  } catch {
    return NextResponse.json({ error: "Could not reach the anime catalogue." }, { status: 502 });
  }
}