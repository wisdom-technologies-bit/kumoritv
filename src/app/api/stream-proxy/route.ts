import { NextRequest, NextResponse } from "next/server";
import { isValidStreamTarget, rewriteHlsManifest, verifyStreamProxyUrl } from "@/lib/stream-proxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;


const FLIX_SEGMENT_XOR_KEY = Uint8Array.from([
  157, 42, 241, 71, 179, 142, 92, 112,
  166, 25, 228, 59, 216, 98, 15, 197,
]);

async function unwrapImageSegment(response: Response) {
  const body = Buffer.from(await response.arrayBuffer());
  const isWebp = body.length > 12 && body[0] === 0x52 && body[1] === 0x49 &&
    body[2] === 0x46 && body[3] === 0x46 && body[8] === 0x57 &&
    body[9] === 0x45 && body[10] === 0x42 && body[11] === 0x50;
  const isPng = body.length > 8 && body[0] === 0x89 && body[1] === 0x50 &&
    body[2] === 0x4e && body[3] === 0x47 && body[4] === 0x0d &&
    body[5] === 0x0a && body[6] === 0x1a && body[7] === 0x0a;
  const offset = isWebp ? 12 : isPng ? 8 : 0;
  if (!offset) {
    if (body[0] === 0x47) return new Response(body, {
      status: response.status,
      headers: { "Content-Type": "video/mp2t", "Cache-Control": "private, no-store" },
    });
    return NextResponse.json({ error: "The wrapped media segment format was not recognized." }, { status: 502 });
  }
  const output = Buffer.from(body.subarray(offset));
  if (output.length > 0 && output[0] !== 0x47) {
    for (let index = 0; index < output.length; index += 1) output[index] ^= FLIX_SEGMENT_XOR_KEY[index % FLIX_SEGMENT_XOR_KEY.length];
  }
  return new Response(output, {
    status: 200,
    headers: { "Content-Type": "video/mp2t", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}

function responseHeaders(upstream: Response) {
  const headers = new Headers();
  for (const name of ["content-type", "content-length", "content-range", "accept-ranges", "last-modified", "etag"]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set("Cache-Control", "private, no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  return headers;
}

export async function GET(request: NextRequest) {
  const signed = verifyStreamProxyUrl(request.nextUrl.searchParams);
  if (!signed) return NextResponse.json({ error: "Invalid or expired stream URL." }, { status: 403 });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const headers = new Headers(signed.headers);
    const range = request.headers.get("range");
    if (range && /^bytes=\d*-\d*(,\d*-\d*)*$/.test(range)) headers.set("Range", range);
    if (!headers.has("user-agent")) headers.set("User-Agent", "Mozilla/5.0");
    let target = signed.targetUrl;
    let upstream: Response | undefined;
    for (let redirects = 0; redirects <= 3; redirects += 1) {
      upstream = await fetch(target, { headers, signal: controller.signal, cache: "no-store", redirect: "manual" });
      if (![301, 302, 303, 307, 308].includes(upstream.status)) break;
      const location = upstream.headers.get("location");
      await upstream.body?.cancel().catch(() => {});
      if (!location || redirects === 3) return NextResponse.json({ error: "The upstream media redirect was invalid." }, { status: 502 });
      target = new URL(location, target).toString();
      if (!isValidStreamTarget(target)) return NextResponse.json({ error: "The upstream media redirect was blocked." }, { status: 502 });
    }
    if (!upstream) return NextResponse.json({ error: "The upstream media server did not respond." }, { status: 502 });
    if (!upstream.ok && upstream.status !== 206) {
      await upstream.body?.cancel().catch(() => {});
      return NextResponse.json({ error: "The upstream media server rejected the request." }, { status: upstream.status === 404 ? 404 : 502 });
    }

    if (signed.kind === "manifest") {
      const contentType = upstream.headers.get("content-type") ?? "";
      const body = await upstream.text();
      const looksLikeManifest = body.trimStart().startsWith("#EXTM3U") || /mpegurl/i.test(contentType) || Boolean(signed.playlistKey);
      if (!looksLikeManifest) return NextResponse.json({ error: "The upstream did not return an HLS manifest." }, { status: 502 });
      const rewritten = await rewriteHlsManifest(body, target, signed.headers, signed.playlistKey);
      return new Response(rewritten, { status: 200, headers: { "Content-Type": "application/vnd.apple.mpegurl", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
    }

    if (signed.unwrapImage) return unwrapImageSegment(upstream);
    return new Response(upstream.body, { status: upstream.status, headers: responseHeaders(upstream) });
  } catch (error) {
    const timeoutError = error instanceof Error && error.name === "AbortError";
    return NextResponse.json({ error: timeoutError ? "The media server timed out." : "Could not proxy the media request." }, { status: 502 });
  } finally {
    clearTimeout(timeout);
  }
}
