import { describe, expect, it } from "vitest";

import { attachmentUrl } from "./notes";

describe("attachmentUrl", () => {
  it("asks for the full image without a width", () => {
    expect(attachmentUrl("/attachments/2026-12/abc12345-1.webp")).toMatch(
      /\/vault\/attachment\?path=attachments%2F2026-12%2Fabc12345-1\.webp$/,
    );
  });

  it("adds the card width when one is given", () => {
    expect(attachmentUrl("attachments/2026-12/abc12345-1.jpg", 180)).toMatch(
      /\?path=attachments%2F2026-12%2Fabc12345-1\.jpg&w=180$/,
    );
  });
});
