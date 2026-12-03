import { act, createElement, type ComponentType } from "react";
import { createRoot } from "react-dom/client";
import { vi } from "vitest";

const isClamp = (el: Element) => /\bline-clamp-\d\b/.test(el.className);

/** A clamped box clips when its text runs past `chars` characters; happy-dom lays nothing out, so this stands in for measuring. */
export function clipLongText(chars = 200) {
  vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockImplementation(function (this: HTMLElement) {
    return isClamp(this) && (this.textContent ?? "").length > chars ? 1000 : 20;
  });
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(function (this: HTMLElement) {
    return isClamp(this) ? 120 : 20;
  });
}

/** Mounts a component in a live root so layout effects run; call the returned function to unmount. */
export function mount<P extends object>(component: ComponentType<P>, props: P): { host: HTMLDivElement; unmount: () => void } {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(createElement(component, props)));
  return {
    host,
    unmount: () => {
      act(() => root.unmount());
      host.remove();
    },
  };
}

export const toggleLabels = (host: HTMLElement) =>
  [...host.querySelectorAll("button")].map((b) => b.textContent ?? "").filter((t) => t.startsWith("Show"));
