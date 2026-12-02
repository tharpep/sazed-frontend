import { describe, expect, it } from "vitest";

import { blobToBase64, fitWithin, needsJpeg } from "./images";

describe("fitWithin", () => {
  it("caps the long edge at 2048 and keeps the shape", () => {
    expect(fitWithin(4032, 3024)).toEqual({ width: 2048, height: 1536 });
    expect(fitWithin(1170, 2532)).toEqual({ width: 946, height: 2048 });
  });

  it("never makes a small image bigger", () => {
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });

  it("keeps a sliver at least one pixel wide", () => {
    expect(fitWithin(10000, 2)).toEqual({ width: 2048, height: 1 });
  });
});

describe("needsJpeg", () => {
  it("keeps a WebP", () => {
    expect(needsJpeg(new Blob(["x"], { type: "image/webp" }))).toBe(false);
  });

  it("falls back when the browser hands back something else or nothing", () => {
    expect(needsJpeg(new Blob(["x"], { type: "image/png" }))).toBe(true);
    expect(needsJpeg(null)).toBe(true);
  });
});

describe("blobToBase64", () => {
  it("encodes the bytes without a data-URL prefix", async () => {
    expect(await blobToBase64(new Blob(["hello"]))).toBe("aGVsbG8=");
  });
});
