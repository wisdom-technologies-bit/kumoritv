import { createHmac, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";

export type StreamProxyKind = "manifest" | "segment";

function secret() {
  const value = process.env.STREAM_PROXY_SECRET;
  if (!value || value.length < 32) throw new Error("STREAM_PROXY_SECRET must contain at least 32 characters.");
  return value;
}

function encode(value: string) {
  return Buffer.from(value, "utf8").toString("base64url");
}

function decode(value: string) {
  return Buffer.from(value, "base64url").toString("utf8");
}

function signature(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("hex");
}

export function isValidStreamTarget(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return false;
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return false;
    if (isIP(host) === 4 && (/^(0|10|127|169|192)\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host) || /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(host) || /^198\.(18|19)\./.test(host) || /^(22[4-9]|23\d|24\d|25[0-5])\./.test(host))) return false;
    if (isIP(host) === 6 && (/^(::1|fc|fd|fe8|fe9|fea|feb)/i.test(host) || /^::ffff:(10\.|127\.|192\.168\.)/i.test(host))) return false;
    return true;
  } catch {
    return false;
  }
}

export function signStreamProxyUrl(targetUrl: string, headers: Record<string, string>, kind: StreamProxyKind) {
  if (!isValidStreamTarget(targetUrl)) throw new Error("The upstream stream URL is not allowed.");
  const u = encode(targetUrl);
  const h = encode(JSON.stringify(headers));
  const e = String(Math.floor(Date.now() / 1000) + 4 * 60 * 60);
  const s = signature(`${kind}.${u}.${h}.${e}`);
  return `/api/stream-proxy?kind=${kind}&u=${u}&h=${h}&e=${e}&s=${s}`;
}

export function verifyStreamProxyUrl(params: URLSearchParams) {
  try {
    const kind = params.get("kind");
    const u = params.get("u") ?? "";
    const h = params.get("h") ?? "";
    const e = params.get("e") ?? "";
    const s = params.get("s") ?? "";
    if ((kind !== "manifest" && kind !== "segment") || !u || !h || !e || !s) return null;
    const expiry = Number(e);
    if (!Number.isSafeInteger(expiry) || expiry < Math.floor(Date.now() / 1000)) return null;
    const expected = Buffer.from(signature(`${kind}.${u}.${h}.${e}`), "hex");
    const supplied = Buffer.from(s, "hex");
    if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return null;
    const targetUrl = decode(u);
    if (!isValidStreamTarget(targetUrl)) return null;
    const parsed = JSON.parse(decode(h)) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const headers: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "string" && /^[a-zA-Z0-9-]{1,64}$/.test(key) && !["host", "cookie", "authorization", "connection", "content-length", "range"].includes(key.toLowerCase())) {
        headers[key] = value.slice(0, 2048);
      }
    }
    return { kind, targetUrl, headers } as { kind: StreamProxyKind; targetUrl: string; headers: Record<string, string> };
  } catch {
    return null;
  }
}

export async function rewriteHlsManifest(body: string, manifestUrl: string, headers: Record<string, string>) {
  if (!body.trimStart().startsWith("#EXTM3U")) throw new Error("Invalid HLS manifest.");
  if (body.length > 2_000_000) throw new Error("HLS manifest is too large.");
  const base = new URL(manifestUrl);
  const resolve = (raw: string) => new URL(raw, base).toString();
  const lines = body.split(/\r?\n/);
  const output: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) { output.push(line); continue; }
    if (trimmed.startsWith("#EXT-X-") && /URI="/i.test(trimmed)) {
      output.push(await rewriteUriAttribute(line, base, headers));
      continue;
    }
    if (trimmed.startsWith("#")) { output.push(line); continue; }
    const absolute = resolve(trimmed);
    const nested = /\.m3u8(?:$|[?#])/i.test(absolute);
    output.push(signStreamProxyUrl(absolute, headers, nested ? "manifest" : "segment"));
  }
  return output.join("\n");
}

async function rewriteUriAttribute(line: string, base: URL, headers: Record<string, string>) {
  const match = line.match(/URI="([^"]+)"/i);
  if (!match || (!/^https:\/\//i.test(match[1]) && /^[a-z][a-z0-9+.-]*:/i.test(match[1]))) return line;
  const absolute = new URL(match[1], base).toString();
  const nested = /\.m3u8(?:$|[?#])/i.test(absolute);
  const signed = signStreamProxyUrl(absolute, headers, nested ? "manifest" : "segment");
  return line.replace(match[0], `URI="${signed}"`);
}
