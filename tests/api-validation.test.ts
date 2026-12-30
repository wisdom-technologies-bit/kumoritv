import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  boundedInteger,
  boundedNumber,
  boundedString,
  enumValue,
  isJsonObject,
  positiveSafeInteger,
  safePlainText,
} from "../src/lib/api-validation";

describe("API validation helpers", () => {
  it("accepts only plain JSON objects, not arrays or null", () => {
    assert.equal(isJsonObject({ value: 1 }), true);
    assert.equal(isJsonObject([]), false);
    assert.equal(isJsonObject(null), false);
    assert.equal(isJsonObject("object"), false);
  });

  it("accepts positive safe integer IDs and rejects unsafe values", () => {
    assert.equal(positiveSafeInteger(42), 42);
    assert.equal(positiveSafeInteger("42"), 42);
    assert.equal(positiveSafeInteger(0), null);
    assert.equal(positiveSafeInteger(-1), null);
    assert.equal(positiveSafeInteger(""), null);
    assert.equal(positiveSafeInteger(Number.MAX_SAFE_INTEGER + 1), null);
    assert.equal(positiveSafeInteger("1.5"), null);
  });

  it("enforces inclusive integer and numeric bounds", () => {
    assert.equal(boundedInteger(1, 1, 10), 1);
    assert.equal(boundedInteger(10, 1, 10), 10);
    assert.equal(boundedInteger(1.5, 1, 10), null);
    assert.equal(boundedInteger(11, 1, 10), null);
    assert.equal(boundedNumber(0.5, 0, 1), 0.5);
    assert.equal(boundedNumber(Number.NaN, 0, 1), null);
    assert.equal(boundedNumber(Number.POSITIVE_INFINITY, 0, 1), null);
    assert.equal(boundedNumber(-0.1, 0, 1), null);
  });

  it("accepts only allowlisted enum values", () => {
    const allowed = ["sub", "dub"] as const;
    assert.equal(enumValue("sub", allowed), "sub");
    assert.equal(enumValue("SUB", allowed), null);
    assert.equal(enumValue("other", allowed), null);
    assert.equal(enumValue(null, allowed), null);
  });

  it("normalizes and bounds user-provided strings", () => {
    assert.equal(boundedString("  hello\\n   world  ", 1, 20), "hello world");
    assert.equal(boundedString("x", 2, 10), null);
    assert.equal(boundedString("toolong", 1, 3), null);
    assert.equal(boundedString(42, 1, 3), null);
    assert.equal(boundedString("  ", 1, 10), null);
  });

  it("sanitizes provider text and omits empty or non-string values", () => {
    assert.equal(safePlainText(" Episode\\n  One ", 30), "Episode One");
    assert.equal(safePlainText("abcdef", 3), "abc");
    assert.equal(safePlainText("  ", 10), undefined);
    assert.equal(safePlainText({ text: "x" }, 10), undefined);
  });
});
