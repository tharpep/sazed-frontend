// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { SavedLink } from "@/api/notes";
import { ListView } from "./ListView";

const URL = "https://www.shop.example/bag";
const TEXT = `Shopping\n- [ ] ${URL}\n- [ ] milk`;
const link: SavedLink = { url: URL, state: "ok", title: "Backpack", line: null, picture: null, has_words: false };

describe("ListView", () => {
  let root: Root;
  let host: HTMLElement;
  const onText = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    act(() => root.render(<ListView text={TEXT} links={[link]} disabled={false} onText={onText} />));
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    onText.mockReset();
    vi.unstubAllGlobals();
  });

  it("names a link by its page and opens it from the title without ticking it", () => {
    const title = host.querySelector("a")!;
    expect(title.textContent).toBe("Backpackshop.example ↗");
    expect(title.href).toBe(URL);
    title.addEventListener("click", (e) => e.preventDefault());
    act(() => title.click());
    expect(onText).not.toHaveBeenCalled();
  });

  it("ticks a link from its box and keeps the address in the text", () => {
    act(() => host.querySelector('[aria-label="Backpack"]')!.closest("label")!.click());
    expect(onText).toHaveBeenCalledExactlyOnceWith(`Shopping\n- [x] ${URL}\n- [ ] milk`);
  });

  it("ticks an ordinary item from its words", () => {
    const words = [...host.querySelectorAll("label span")].find((span) => span.textContent === "milk") as HTMLElement;
    act(() => words.click());
    expect(onText).toHaveBeenCalledExactlyOnceWith(`Shopping\n- [ ] ${URL}\n- [x] milk`);
  });
});
