import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { GET } from "../src/app/api/anime/[id]/stream/route";

const originalFetch = globalThis.fetch;
const originalEnv = {
  ANI_API_URL: process.env.ANI_API_URL,
  ANI_API_KEY: process.env.ANI_API_KEY,
  ANIVEXA_API_URL: process.env.ANIVEXA_API_URL,
  STREAM_PROXY_SECRET: process.env.STREAM_PROXY_SECRET,
};
function restore(name: keyof typeof originalEnv) {
  const value = originalEnv[name];
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}
afterEach(() => {
  globalThis.fetch = originalFetch;
  (Object.keys(originalEnv) as Array<keyof typeof originalEnv>).forEach(restore);
});
function request(id = "1", query = "episode=1") {
  return new Request("https://kumoritv.test/api/anime/" + id + "/stream?" + query);
}
const context = (id: string) => ({ params: Promise.resolve({ id }) });
const anilistResponse = (idMal: number | null = 123) => new Response(
  JSON.stringify({ data: { Media: { id: 1, idMal } } }),
  { status: 200, headers: { "content-type": "application/json" } },
);

describe("anime stream proxy API", () => {
  it("rejects invalid IDs and stream parameters before upstream requests", async () => {
    let calls = 0;
    globalThis.fetch = (async () => { calls += 1; throw new Error("Unexpected upstream request"); }) as typeof fetch;
    assert.equal((await GET(request("nope"), context("nope"))).status, 400);
    assert.equal((await GET(request("1", "episode=0"), context("1"))).status, 400);
    assert.equal((await GET(request("1", "episode=1&audio=jp"), context("1"))).status, 400);
    assert.equal((await GET(request("1", "episode=1&quality=4k"), context("1"))).status, 400);
    assert.equal(calls, 0);
  });

  it("returns a safe gateway error when neither provider is configured", async () => {
    delete process.env.ANI_API_URL;
    delete process.env.ANI_API_KEY;
    delete process.env.ANIVEXA_API_URL;
    const response = await GET(request(), context("1"));
    assert.equal(response.status, 502);
    assert.match((await response.json()).error, /Neither ani-api nor Anivexa/);
  });

  it("resolves MAL mapping and forwards the key, audio and quality to ani-api", async () => {
    process.env.ANI_API_URL = "https://ani-api.example.test/";
    process.env.ANI_API_KEY = "test-secret";
    process.env.STREAM_PROXY_SECRET = "test-stream-proxy-secret-with-at-least-32-characters";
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
      }), { status: 200 });
    }) as typeof fetch;
    const response = await GET(request("1", "episode=7&audio=dub&quality=720p"), context("1"));
    assert.equal(response.status, 200);
    const payload = await response.json() as { master_url: string; proxied_master_url: string; provider: string; quality_selected: string };
    assert.equal(payload.master_url, payload.proxied_master_url);
    assert.match(payload.proxied_master_url, /^\/api\/stream-proxy\?kind=manifest/);
    assert.equal(payload.provider, "test-provider");
    assert.equal(payload.quality_selected, "720p");
    assert.equal(calls.length, 2);
    assert.deepEqual(JSON.parse(String(calls[0].init?.body)).variables, { id: 1 });
    assert.equal(calls[1].url, "https://ani-api.example.test/v1/streams/mal/456/episode/7?audio=dub&quality=720p");
    assert.equal(new Headers(calls[1].init?.headers).get("X-API-Key"), "test-secret");
    assert.equal(calls[1].init?.cache, "no-store");
    assert.equal(response.headers.get("cache-control"), "private, no-store");
  });

  it("keeps ani-api playback available while the local proxy secret is not configured", async () => {
    process.env.ANI_API_URL = "https://ani-api.example.test";
    process.env.ANI_API_KEY = "test-secret";
    delete process.env.STREAM_PROXY_SECRET;
    globalThis.fetch = (async (input) => String(input) === "https://graphql.anilist.co"
      ? anilistResponse()
      : new Response(JSON.stringify({
          master_url: "https://origin.example.test/master.m3u8",
          proxied_master_url: "https://ani-api.example.test/proxy/master.m3u8",
        }), { status: 200 })) as typeof fetch;
    const response = await GET(request(), context("1"));
    const stream = await response.json() as { proxied_master_url: string };
    assert.equal(response.status, 200);
    assert.equal(stream.proxied_master_url, "https://ani-api.example.test/proxy/master.m3u8");
  });

  it("falls back to Anivexa and signs the HLS playlist for same-origin proxying", async () => {
    delete process.env.ANI_API_URL;
    delete process.env.ANI_API_KEY;
    process.env.ANIVEXA_API_URL = "https://anivexa.example.test";
    process.env.STREAM_PROXY_SECRET = "test-stream-proxy-secret-with-at-least-32-characters";
    const calls: string[] = [];
    globalThis.fetch = (async (input) => {
      const url = String(input);
      calls.push(url);
      if (url.endsWith("/episodes/1")) return new Response(JSON.stringify({
        reanime: { episodes: { sub: [{ number: 1, id: "watch/reanime/1/sub/reanime-1" }] } },
      }), { status: 200 });
      if (url.endsWith("/watch/reanime/1/sub/reanime-1")) return new Response(JSON.stringify({
        streams: [{ url: "https://media.example.test/master.m3u8", type: "hls", isActive: true, headers: { Referer: "https://anivexa.example.test/" }, subtitles: [{ url: "https://media.example.test/english.vtt", label: "English", srclang: "en", default: true }] }],
      }), { status: 200 });
      throw new Error("Unexpected URL: " + url);
    }) as typeof fetch;
    const response = await GET(request("1", "episode=1&audio=sub&quality=720p"), context("1"));
    const stream = await response.json() as { master_url: string; proxied_master_url: string; provider: string; subtitles: Array<{url:string;label:string;srclang:string;default:boolean}> };
    assert.equal(response.status, 200);
    assert.equal(stream.provider, "rean ime".replace(" ", ""));
    assert.equal(stream.master_url, stream.proxied_master_url);
    assert.match(stream.proxied_master_url, /^\/api\/stream-proxy\?kind=manifest/);
    assert.equal(stream.subtitles[0].label, "English");
    assert.equal(stream.subtitles[0].srclang, "en");
    assert.equal(stream.subtitles[0].default, true);
    assert.match(stream.subtitles[0].url, /^\/api\/stream-proxy\?kind=segment/);
    assert.deepEqual(calls, [
      "https://anivexa.example.test/episodes/1",
      "https://anivexa.example.test/watch/reanime/1/sub/reanime-1",
    ]);
  });

  it("falls through to Anivexa when ani-api fails", async () => {
    process.env.ANI_API_URL = "https://ani-api.example.test";
    process.env.ANI_API_KEY = "test-secret";
    process.env.ANIVEXA_API_URL = "https://anivexa.example.test";
    process.env.STREAM_PROXY_SECRET = "test-stream-proxy-secret-with-at-least-32-characters";
    globalThis.fetch = (async (input) => {
      const url = String(input);
      if (url === "https://graphql.anilist.co") return anilistResponse();
      if (url.includes("ani-api.example.test")) return new Response("upstream down", { status: 503 });
      if (url.endsWith("/episodes/1")) return new Response(JSON.stringify({
        reanime: { episodes: { sub: [{ number: 1, id: "watch/reanime/1/sub/reanime-1" }] } },
      }), { status: 200 });
      return new Response(JSON.stringify({ streams: [{ url: "https://media.example.test/master.m3u8", type: "hls" }] }), { status: 200 });
    }) as typeof fetch;
    const response = await GET(request(), context("1"));
    const stream = await response.json() as { provider: string; proxied_master_url: string };
    assert.equal(response.status, 200);
    assert.equal(stream.provider, "rean ime".replace(" ", ""));
    assert.match(stream.proxied_master_url, /^\/api\/stream-proxy\?kind=manifest/);
  });
});
