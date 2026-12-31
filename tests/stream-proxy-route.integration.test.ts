import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { GET } from "../src/app/api/stream-proxy/route";
import { signStreamProxyUrl } from "../src/lib/stream-proxy";

const originalFetch = globalThis.fetch;
const originalSecret = process.env.STREAM_PROXY_SECRET;
const secret = "test-stream-proxy-secret-with-at-least-32-characters";
afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalSecret === undefined) delete process.env.STREAM_PROXY_SECRET;
  else process.env.STREAM_PROXY_SECRET = originalSecret;
});

describe("HLS proxy route", () => {
  it("rewrites HLS playlist child resources into signed same-origin proxy URLs", async () => {
    process.env.STREAM_PROXY_SECRET = secret;
    globalThis.fetch = (async () => new Response(
      "#EXTM3U\n#EXTINF:6,\nsegment-1.ts\n",
      { status: 200, headers: { "content-type": "application/vnd.apple.mpegurl" } },
    )) as typeof fetch;
    const signed = await signStreamProxyUrl("https://cdn.example.test/master.m3u8", { Referer: "https://origin.example.test/" }, "manifest");
    const response = await GET(new NextRequest("https://kumoritv.test" + signed));
    const body = await response.text();
    assert.equal(response.status, 200);
    assert.match(body, /^#EXTM3U/);
    assert.match(body, /\/api\/stream-proxy\?kind=segment/);
    assert.doesNotMatch(body, /cdn\.example\.test/);
  });

  it("decrypts and rewrites an encrypted FlixCloud master manifest", async () => {
    process.env.STREAM_PROXY_SECRET = secret;
    const plain = "#EXTM3U\n#EXTINF:6,\nsegment.ts\n";
    const playlistKey = Buffer.from("flix-playlist-key").toString("base64");
    const key = Buffer.from(playlistKey, "base64");
    const bytes = Buffer.from(plain);
    for (let index = 0; index < bytes.length; index += 1) bytes[index] ^= key[index % key.length];
    const encrypted = bytes.toString("base64");
    globalThis.fetch = (async () => new Response(encrypted, { status: 200, headers: { "content-type": "application/octet-stream" } })) as typeof fetch;
    const signed = await signStreamProxyUrl("https://cdn.example.test/master.m3u8", {}, "manifest", { playlistKey });
    const response = await GET(new NextRequest("https://kumoritv.test" + signed));
    const body = await response.text();
    assert.equal(response.status, 200);
    assert.match(body, /^#EXTM3U/);
    assert.match(body, /\/api\/stream-proxy\?kind=segment/);
  });

  it("forwards byte ranges and streams partial media responses", async () => {
    process.env.STREAM_PROXY_SECRET = secret;
    let forwardedRange = "";
    globalThis.fetch = (async (_input, init) => {
      forwardedRange = new Headers(init?.headers).get("range") ?? "";
      return new Response(new Uint8Array([1, 2, 3]), {
        status: 206,
        headers: {
          "content-type": "video/mp2t",
          "content-range": "bytes 0-2/10",
          "accept-ranges": "bytes",
          "content-length": "3",
        },
      });
    }) as typeof fetch;
    const signed = await signStreamProxyUrl("https://cdn.example.test/segment.ts", {}, "segment");
    const request = new NextRequest("https://kumoritv.test" + signed, { headers: { Range: "bytes=0-2" } });
    const response = await GET(request);
    assert.equal(response.status, 206);
    assert.equal(forwardedRange, "bytes=0-2");
    assert.equal(response.headers.get("content-range"), "bytes 0-2/10");
    assert.equal(response.headers.get("accept-ranges"), "bytes");
    assert.deepEqual(Array.from(new Uint8Array(await response.arrayBuffer())), [1, 2, 3]);
  });

  it("unwraps image-wrapped FlixCloud segments into MPEG-TS bytes", async () => {
    process.env.STREAM_PROXY_SECRET = secret;
    const key = [157, 42, 241, 71, 179, 142, 92, 112, 166, 25, 228, 59, 216, 98, 15, 197];
    const media = [0x47, 0x01, 0x02, 0x03];
    const wrapped = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      ...media.map((byte, index) => byte ^ key[index % key.length]),
    ]);
    globalThis.fetch = (async () => new Response(wrapped, { status: 200, headers: { "content-type": "image/png" } })) as typeof fetch;
    const signed = await signStreamProxyUrl("https://cdn.example.test/segment.png", {}, "segment", { unwrapImage: true });
    const response = await GET(new NextRequest("https://kumoritv.test" + signed));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "video/mp2t");
    assert.deepEqual(Array.from(new Uint8Array(await response.arrayBuffer())), media);
  });

  it("rejects unsigned proxy requests without making upstream calls", async () => {
    process.env.STREAM_PROXY_SECRET = secret;
    let calls = 0;
    globalThis.fetch = (async () => { calls += 1; throw new Error("Unexpected request"); }) as typeof fetch;
    const response = await GET(new NextRequest("https://kumoritv.test/api/stream-proxy?kind=segment"));
    assert.equal(response.status, 403);
    assert.equal(calls, 0);
  });

  it("blocks redirects to private network addresses", async () => {
    process.env.STREAM_PROXY_SECRET = secret;
    globalThis.fetch = (async () => new Response(null, {
      status: 302,
      headers: { location: "https://127.0.0.1/admin" },
    })) as typeof fetch;
    const signed = await signStreamProxyUrl("https://cdn.example.test/segment.ts", {}, "segment");
    const response = await GET(new NextRequest("https://kumoritv.test" + signed));
    assert.equal(response.status, 502);
  });
});
