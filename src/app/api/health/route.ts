import { NextResponse } from "next/server";
import { Pool } from "@neondatabase/serverless";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type CheckResult = {
  status: "ok" | "degraded" | "not_configured";
  latencyMs?: number;
  detail?: string;
};

const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL, max: 1 })
  : null;

async function timedCheck(run: () => Promise<void>): Promise<CheckResult> {
  const started = Date.now();
  try {
    await run();
    return { status: "ok", latencyMs: Date.now() - started };
  } catch {
    // Keep provider errors, credentials and response bodies out of this public endpoint.
    return { status: "degraded", latencyMs: Date.now() - started, detail: "Health probe failed." };
  }
}

async function probeHttp(url: string, init: RequestInit = {}) {
  const response = await fetch(url, {
    ...init,
    cache: "no-store",
    signal: AbortSignal.timeout(4_000),
  });
  // Any HTTP response proves network and application reachability. A 4xx can
  // simply mean the provider does not expose a public root health resource.
  if (!response) throw new Error("No upstream response.");
}

export async function GET() {
  const checks: Record<string, CheckResult> = {};

  checks.database = pool
    ? await timedCheck(async () => {
        await pool.query("SELECT 1");
      })
    : { status: "not_configured", detail: "DATABASE_URL is not configured." };

  checks.anilist = await timedCheck(async () => {
    const response = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query: "query KumoriHealth { __typename }" }),
      cache: "no-store",
      signal: AbortSignal.timeout(4_000),
    });
    if (!response.ok) throw new Error("AniList health probe failed.");
    const payload = await response.json() as { data?: { __typename?: string } };
    if (payload.data?.__typename !== "Query") throw new Error("Unexpected AniList response.");
  });

  checks.anivexa = process.env.ANIVEXA_API_URL
    ? await timedCheck(() => probeHttp(process.env.ANIVEXA_API_URL!))
    : { status: "not_configured", detail: "ANIVEXA_API_URL is not configured." };

  // ani-cli's deployment-specific HTTP contract has no confirmed health path.
  // Only probe it when an explicit, operator-configured URL is supplied.
  checks.streamProxy = process.env.STREAM_PROXY_SECRET && process.env.STREAM_PROXY_SECRET.length >= 32
    ? { status: "ok" }
    : { status: "degraded", detail: "STREAM_PROXY_SECRET must be configured with at least 32 characters." };

  checks.aniApi = process.env.ANI_API_HEALTH_URL
    ? await timedCheck(() => probeHttp(process.env.ANI_API_HEALTH_URL!))
    : { status: "not_configured", detail: "Optional ANI_API_HEALTH_URL is not configured." };

  const required = [checks.database, checks.anilist, checks.anivexa, checks.streamProxy];
  const healthy = required.every((check) => check.status === "ok");
  const body = {
    status: healthy ? "ok" : "degraded",
    service: "kumoritv",
    timestamp: new Date().toISOString(),
    checks,
  };

  return NextResponse.json(body, {
    status: healthy ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
