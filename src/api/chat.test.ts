import { describe, expect, it } from "vitest";

import { errorDetail } from "./chat";

describe("errorDetail", () => {
  it("shows the server's detail, not the raw JSON body", () => {
    expect(errorDetail('{"detail":"This part of the conversation is closed."}', 409)).toBe("This part of the conversation is closed.");
  });

  it("falls back to the body, then the status", () => {
    expect(errorDetail("Bad gateway", 502)).toBe("Bad gateway");
    expect(errorDetail('{"detail":[{"msg":"field required"}]}', 422)).toBe('{"detail":[{"msg":"field required"}]}');
    expect(errorDetail("", 500)).toBe("HTTP 500");
  });
});
