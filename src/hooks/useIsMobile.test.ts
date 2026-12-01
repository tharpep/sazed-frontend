import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { PHONE_QUERY } from "./useIsMobile";

const CSS = readFileSync(path.resolve(__dirname, "../styles/globals.css"), "utf8").replace(/\s+/g, " ");

function variant(name: string): string {
  const start = CSS.indexOf(`@custom-variant ${name} {`);
  expect(start, `@custom-variant ${name} is missing`).toBeGreaterThanOrEqual(0);
  return CSS.slice(start, CSS.indexOf("@slot", start));
}

describe("phone query", () => {
  const [narrow, landscape] = PHONE_QUERY.split(", ");

  it("has a narrow part and a short-touch-landscape part", () => {
    expect(narrow).toBe("(max-width: 639px)");
    expect(landscape).toContain("(pointer: coarse)");
  });

  it("is the query behind the phone variant", () => {
    expect(variant("phone")).toContain(`@media ${PHONE_QUERY} {`);
  });

  it("has desk as its complement: from 640px and not a short touch landscape", () => {
    const desk = variant("desk");
    expect(desk).toContain("@media (min-width: 640px) {");
    expect(desk).toContain(`@media not all and ${landscape} {`);
  });
});
