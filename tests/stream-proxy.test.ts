import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { isValidStreamTarget, rewriteHlsManifest, signStreamProxyUrl, verifyStreamProxyUrl } from "../src/lib/stream-proxy";

const originalSecret = process.env.STREAM_PROXY_SECRET;
beforeEach(() => {
  process.env.STREAM_PROXY_SECRET = "test-stream-proxy-secret-with-at-least-32-characters";
});

afterEach(() => {
  if (originalSecret === undefined) delete process.env.STREAM_PROXY_SECRET;
  else process.env.STREAM_PROXY_SECRET = originalSecret;
});

describe("signed HLS proxy", () => {
  it("signs and verifies an HTTPS media URL with its required headers", () => {
    const signed = signStreamProxyUrl("https://cdn.example.test/master.m3u8", { Referer: "https://origin.example.test/" }, "manifest");
    const parsed = new URL(signed, "https://kumoritv.test");
    const verified = verifyStreamProxyUrl(parsed.searchParams);
    assert.ok(verified);
    assert.equal(verified.kind, "manifest");
    assert.equal(verified.targetUrl, "https://cdn.example.test/master.m3u8");
    assert.equal(verified.headers.Referer, "https://origin.example.test/");
  });

  it("rejects tampered, expired, and unsigned URLs", () => {
    const signed = signStreamProxyUrl("https://cdn.example.test/master.m3u8", {}, "manifest");
    const parsed = new URL(signed, "https://kumoritv.test");
    parsed.searchParams.set("u", "aHR0cHM6Ly9hdHRhY2tlci50ZXN0Lw");
    assert.equal(verifyStreamProxyUrl(parsed.searchParams), null);
    assert.equal(verifyStreamProxyUrl(new URLSearchParams()), null);
  });

  it("carries playlist decryption keys and image-unwrapping flags in the signature", () => {
    const playlistKey = Buffer.from("flix-playlist-key").toString("base64");
    const signed = signStreamProxyUrl("https://cdn.example.test/master.m3u8", {}, "manifest", { playlistKey, unwrapImage: true });
    const verified = verifyStreamProxyUrl(new URL(signed, "https://kumoritv.test").searchParams);
    assert.ok(verified);
    assert.equal(verified.playlistKey, playlistKey);
    assert.equal(verified.unwrapImage, true);
    const params = new URL(signed, "https://kumoritv.test").searchParams;
    params.set("k", "");
    assert.equal(verifyStreamProxyUrl(params), null);
  });

  it("decrypts FlixCloud base64 XOR master manifests before rewriting", async () => {
    const plain = "#EXTM3U\n#EXTINF:6,\nsegment.ts\n";
    const key = Buffer.from("flix-playlist-key").toString("base64");
    const keyBytes = Buffer.from(key, "base64");
    const bytes = Buffer.from(plain);
    for (let index = 0; index < bytes.length; index += 1) bytes[index] ^= keyBytes[index % keyBytes.length];
    const encrypted = bytes.toString("base64");
    const rewritten = await rewriteHlsManifest(encrypted, "https://cdn.example.test/master.m3u8", {}, key);
    assert.match(rewritten, /^#EXTM3U/);
    assert.match(rewritten, /\/api\/stream-proxy\?kind=segment/);
    assert.doesNotMatch(rewritten, /segment\.ts/);
  });

  it("blocks insecure and private literal targets", () => {
    for (const target of [
      "http://cdn.example.test/master.m3u8",
      "https://127.0.0.1/master.m3u8",
      "https://10.0.0.2/master.m3u8",
      "https://192.168.1.2/master.m3u8",
      "https://[::1]/master.m3u8",
      "https://localhost/master.m3u8",
    ]) assert.equal(isValidStreamTarget(target), false, target);
    assert.equal(isValidStreamTarget("https://cdn.example.test/master.m3u8"), true);
  });

  it("rewrites child playlists, segments, encryption keys and init maps", async () => {
    const manifest = [
      "#EXTM3U",
      "#EXT-X-KEY:METHOD=AES-128,URI=\"keys/key.bin\"",
      "#EXT-X-MAP:URI=\"init.mp4\"",
      "#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID=\"audio\",URI=\"audio/en.m3u8\"",
      "#EXT-X-STREAM-INF:BANDWIDTH=900000",
      "video/720p/index.m3u8",
      "#EXTINF:6.0,",
      "segments/0001.ts?token=abc",
    ].join("\n");
    const rewritten = await rewriteHlsManifest(manifest, "https://cdn.example.test/root/master.m3u8", { Referer: "https://origin.example.test/" });
    const lines = rewritten.split("\n");
    assert.match(lines[1], /URI="\/api\/stream-proxy\?kind=segment/);
    assert.match(lines[2], /URI="\/api\/stream-proxy\?kind=segment/);
    assert.match(lines[3], /URI="\/api\/stream-proxy\?kind=manifest/);
    assert.match(lines[5], /^\/api\/stream-proxy\?kind=manifest/);
    assert.match(lines[7], /^\/api\/stream-proxy\?kind=segment/);
    assert.doesNotMatch(rewritten, /cdn\.example\.test/);
  });

  it("rejects non-HLS manifest bodies", async () => {
    await assert.rejects(() => rewriteHlsManifest("<html>not a playlist</html>", "https://cdn.example.test/master.m3u8", {}));
  });
});
