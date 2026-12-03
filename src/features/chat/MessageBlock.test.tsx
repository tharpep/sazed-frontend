// @vitest-environment happy-dom
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { MessageBlock } from "./MessageBlock";

describe("MessageBlock", () => {
  it("shows a user message without the clock line Sazed stored in front of it", () => {
    const html = renderToStaticMarkup(
      <MessageBlock message={{ role: "user", content: "[Thursday, December 03, 2026 06:19 AM UTC]\nwhat's on my board?" }} index={0} />
    );
    expect(html).toContain("what&#x27;s on my board?");
    expect(html).not.toContain("December 03");
  });
});
