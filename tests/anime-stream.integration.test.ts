import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { GET } from "../src/app/api/anime/[id]/stream/route";

const originalFetch = globalThis.fetch;
const originalAniApiUrl = process.env.ANI_API_URL;
const originalAniApiKey = process.env.ANI_API_KEY;

function restoreEnv(name: string, value: string | undefined) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

afterEach(() => {
  globalThis.fetch = originalFetch;
  restoreEnv("ANI_API_URL", originalAniApiUrl);
  restoreEnv("ANI_API_KEY", originalAniApiKey);
});

function request(id = "1", query = "episode=1") {
  return new Request(`https://kumoritv.test/api/anime/${id}/stream?${query}`);
}

const context = (id: string) => ({ params: Promise.resolve({ id }) });
const anilistResponse = (idMal: number | null = 123) =>
  new Response(JSON.stringify({ data: { Media: { id: 1, idMal } } }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });

describe("anime stream proxy API", () => {
  it("rejects invalid anime IDs and stream parameters before making upstream requests", async () => {
    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      throw new Error("Unexpected upstream request");
    }) as typeof fetch;

    assert.equal((await GET(request("nope"), context("nope"))).status, 400);
    assert.equal((await GET(request("1", "episode=0"), context("1"))).status, 400);
    assert.equal((await GET(request("1", "episode=1&audio=jp"), context("1"))).status, 400);
    assert.equal((await GET(request("1", "episode=1&quality=4k"), context("1"))).status, 400);
    assert.equal(calls, 0);
  });

  it("requires the ani-api URL and API key", async () => {
    delete process.env.ANI_API_URL;
    delete process.env.ANI_API_KEY;
    const response = await GET(request(), context("1"));
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { error: "Stream service is not configured." });
  });

  it("resolves MAL mapping and forwards the API key, audio and quality to ani-api", async () => {
    process.env.ANI_API_URL = "https://ani-api.example.test/";
    process.env.ANI_API_KEY = "test-secret";
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    globalThis.fetch = (async (input, init) => {
      const url = String(input);
      calls.push({ url, init });
      if (url === "https://graphql.anilist.co") return anilistResponse(456);
      return new Response(JSON.stringify({
        master_url: "https://media.example.test/master.m3u8",
        proxied_master_url: "https://ani-api.example.test/proxy/master.m3u8",
        provider: "test-provider",
        quality_selected: "720p",
      }), { status: 200, headers: { "content-type": "application/json" } });
    }) as typeof fetch;

    const response = await GET(request("1", "episode=7&audio=dub&quality=720p"), context("1"));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      master_url: "https://media.example.test/master.m3u8",
      proxied_master_url: "https://ani-api.example.test/proxy/master.m3u8",
      provider: "test-provider",
      quality_selected: "720p",
    });
    assert.equal(calls.length, 2);
    assert.equal(calls[0].url, "https://graphql.anilist.co");
    assert.deepEqual(JSON.parse(String(calls[0].init?.body)).variables, { id: 1 });
    assert.equal(calls[1].url, "https://ani-api.example.test/v1/streams/mal/456/episode/7?audio=dub&quality=720p");
    const headers = new Headers(calls[1].init?.headers);
    assert.equal(headers.get("X-API-Key"), "test-secret");
    assert.equal(headers.get("accept"), "application/json");
    assert.equal(calls[1].init?.cache, "no-store");
    assert.equal(response.headers.get("cache-control"), "private, no-store");
  });

  it("prefers a proxied playlist when the player selects its source", async () => {
    process.env.ANI_API_URL = "https://ani-api.example.test";
    process.env.ANI_API_KEY = "test-secret";
    globalThis.fetch = (async (input) => String(input) === "https://graphql.anilist.co"
      ? anilistResponse()
      : new Response(JSON.stringify({
          master_url: "https://origin.example.test/master.m3u8",
          proxied_master_url: "https://ani-api.example.test/proxy/master.m3u8",
        }), { status: 200 })) as typeof fetch;

    const response = await GET(request(), context("1"));
    const stream = await response.json() as { master_url: string; proxied_master_url: string };
    assert.equal(response.status, 200);
    assert.equal(stream.proxied_master_url, "https://ani-api.example.test/proxy/master.m3u8");
  });

  it("rejects insecure playlist URLs and malformed upstream payloads", async () => {
    process.env.ANI_API_URL = "https://ani-api.example.test";
    process.env.ANI_API_KEY = "test-secret";
    for (const payload of [
      { master_url: "http://media.example.test/master.m3u8" },
      { master_url: "javascript:alert(1)" },
      [],
      null,
    ]) {
      let call = 0;
      globalThis.fetch = (async () => {
        call += 1;
        return call === 1 ? anilistResponse() : new Response(JSON.stringify(payload), { status: 200 });
      }) as typeof fetch;
      const response = await GET(request(), context("1"));
      assert.equal(response.status, 502);
    }
  });

  it("maps missing MAL IDs and upstream provider failures to safe responses", async () => {
    process.env.ANI_API_URL = "https://ani-api.example.test";
    process.env.ANI_API_KEY = "test-secret";
    globalThis.fetch = (async () => anilistResponse(null)) as typeof fetch;
    assert.equal((await GET(request(), context("1"))).status, 404);

    globalThis.fetch = (async (input) => String(input) === "https://graphql.anilist.co"
      ? anilistResponse()
      : new Response(JSON.stringify({ secret: "not for clients" }), { status: 403 })) as typeof fetch;
    const expired = await GET(request(), context("1"));
    assert.equal(expired.status, 410);
    assert.match((await expired.json()).error, /expired/i);

    globalThis.fetch = (async (input) => String(input) === "https://graphql.anilist.co"
      ? anilistResponse()
      : new Response("upstream failure", { status: 429 })) as typeof fetch;
    assert.equal((await GET(request(), context("1"))).status, 429);
  });
});
