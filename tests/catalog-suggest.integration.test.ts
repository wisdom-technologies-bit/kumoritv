import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { GET } from "../src/app/api/catalog/suggest/route";
import { readJsonObject } from "../src/lib/api-validation";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("catalog suggestion API", () => {
  it("returns an empty list for too-short queries without calling AniList", async () => {
    let called = false;
    globalThis.fetch = (async () => {
      called = true;
      throw new Error("Unexpected upstream request");
    }) as typeof fetch;

    const response = await GET(new NextRequest("https://kumoritv.test/api/catalog/suggest?q=a"));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { items: [] });
    assert.equal(called, false);
  });

  it("normalizes the search query and maps AniList results", async () => {
    let sentBody: { variables?: { search?: string } } | undefined;
    globalThis.fetch = (async (_input, init) => {
      sentBody = JSON.parse(String(init?.body));
      return new Response(JSON.stringify({
        data: {
          Page: {
            media: [{
              id: 21,
              title: { romaji: "Kumori", english: "Kumori TV" },
              coverImage: { medium: "https://images.test/kumori.jpg" },
              format: "TV",
              seasonYear: 2026,
            }],
          },
        },
      }), { status: 200, headers: { "content-type": "application/json" } });
    }) as typeof fetch;

    const response = await GET(new NextRequest("https://kumoritv.test/api/catalog/suggest?q=%20Kumori%20%20TV%20"));
    assert.equal(response.status, 200);
    assert.equal(sentBody?.variables?.search, "Kumori TV");
    assert.deepEqual(await response.json(), {
      items: [{
        id: 21,
        title: "Kumori TV",
        romaji: "Kumori",
        image: "https://images.test/kumori.jpg",
        format: "TV",
        year: 2026,
      }],
    });
  });

  it("returns a safe gateway error when AniList fails", async () => {
    globalThis.fetch = (async () => new Response("upstream secret", { status: 503 })) as typeof fetch;
    const response = await GET(new NextRequest("https://kumoritv.test/api/catalog/suggest?q=Kumori"));
    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), { items: [] });
  });
});

describe("JSON request parsing", () => {
  it("accepts JSON objects and rejects arrays, primitives and malformed bodies", async () => {
    assert.deepEqual(await readJsonObject(new Request("https://kumoritv.test", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ episode: 3 }),
    })), { episode: 3 });

    for (const body of ["[]", "null", "42", "{bad json"]) {
      assert.equal(await readJsonObject(new Request("https://kumoritv.test", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
      })), null);
    }
  });
});
