import { act } from "react";

import { viewDef } from "@/nav/hubs";
import { useNavStore } from "@/store/navStore";

import { advance, commonAncestor, host, mount, one, rowOf } from "./liveHarness";

export async function mountNow() {
  useNavStore.setState((s) => ({ hub: "work", view: { ...s.view, work: "now" }, panel: null }));
  const Page = viewDef("work", "now").component;
  await mount(<Page />);
}

export const clean = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();

export const buttons = (within: ParentNode = host) => [
  ...within.querySelectorAll<HTMLElement>('button, [role="button"]'),
];

export function button(match: string | RegExp, within: ParentNode = host): HTMLElement {
  const found = buttons(within).filter((b) => {
    const said = clean(b);
    return typeof match === "string" ? said === match : match.test(said);
  });
  if (found.length !== 1) {
    const all = buttons(within).map(clean).join(" | ");
    throw new Error(`expected one button ${String(match)}, found ${found.length} in [${all}]`);
  }
  return found[0];
}

export const partBox = (name: string) => button(new RegExp(name));

export const frame = (title: string, titles: string[]) => rowOf(title, titles);

export const squares = (within: Element) =>
  [...within.querySelectorAll(".bg-warn")].filter((el) => el.getAttribute("role") !== "img").length;

export const numbersIn = (box: Element, name: string) => [
  ...new Set(
    clean(box)
      .replace(name, " ")
      .replace(/\d+ plans?/g, " ")
      .match(/\d+/g) ?? [],
  ),
];

const COUNTED = /^\d+ (to merge|by hand|to say|plans? to read|ready to merge|plans? to approve)$/;

export const counted = () => buttons().map(clean).filter((said) => COUNTED.test(said));

export async function tap(el: HTMLElement) {
  await act(async () => {
    el.focus();
    el.click();
  });
  await advance(500);
}

export const panel = () =>
  [...document.body.querySelectorAll<HTMLElement>('[data-slot="detail-panel"]')].find(
    (el) => !el.hasAttribute("data-closed") && !el.hasAttribute("data-ending-style"),
  ) ?? null;

export function openPanel(): HTMLElement {
  const found = panel();
  if (!found) throw new Error("no panel is open");
  return found;
}

export const panelText = () => clean(openPanel());

export const panelTitle = () => clean(openPanel().querySelector('h1, h2, [role="heading"]'));

export const row = (match: string) => button(new RegExp(match), openPanel());

export function saidInOrder(said: string, ...parts: string[]): boolean {
  let at = -1;
  return parts.every((part) => (at = said.indexOf(part, at + 1)) >= 0);
}

export function columnsOf(titles: string[]): number[] {
  const found = titles.map((title) => one(title));
  const wrap = commonAncestor(found);
  return found.map((el) => [...wrap.children].findIndex((child) => child.contains(el)));
}
