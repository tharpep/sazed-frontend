import { act } from "react";
import { beforeEach, vi } from "vitest";

import { answerAsk, askFact, changeList, getLists, lookSoon, newList, pasteWords, takeBackList, tryAgain, type Change, type Lists } from "@/api/lists";
import { advance, button, buttons, installHarness, nameOf, press } from "@/features/projects/map/mapHarness";
import { useNavStore } from "@/store/navStore";

import { NOW, item, list } from "./listFixtures";
import { useLists } from "./store";
import { useUnsent } from "./useDraft";

export let server: Lists;
let added = 0;

function apply(id: string, change: Change) {
  const held = server.lists.find((l) => l.id === id)!;
  const at = (which: string) => held.items.findIndex((i) => i.id === which);
  switch (change.do) {
    case "add":
      held.items.push(item(`added-${++added}`, { text: change.text, name: change.text }));
      break;
    case "set": {
      const found = held.items[at(change.item)];
      if (change.step !== undefined) found.step = change.step;
      if (change.note !== undefined) found.note = change.note;
      if (change.on !== undefined) found.on = change.on;
      for (const [key, value] of Object.entries(change.facts ?? {})) {
        if (value === null) delete found.facts[key];
        else found.facts[key] = { value, by: "you" };
      }
      break;
    }
    case "remove":
      held.items.splice(at(change.item), 1);
      break;
    case "move":
      server.lists.find((l) => l.id === change.to)!.items.push(...held.items.splice(at(change.item), 1));
      held.landed = null;
      break;
    case "clear":
      held.items = held.items.filter((i) => !held.steps[i.step].out);
      break;
    case "rename":
      held.name = change.name;
      break;
    case "setup": {
      const { do: _, ...setup } = change;
      Object.assign(held, setup);
      break;
    }
    case "back":
      held.items.splice(at(held.landed!.item), 1);
      held.landed = null;
      break;
    case "seen":
      held.landed = null;
      break;
  }
}

export function serve(start: Lists) {
  server = structuredClone(start);
}

export function installLists() {
  installHarness();
  beforeEach(() => {
    vi.setSystemTime(NOW);
    const nav = useNavStore.getState();
    useNavStore.setState({ hub: "library", view: { ...nav.view, library: "lists" } });
    useLists.setState({ data: null, failed: false, problem: null, making: false });
    for (const call of [getLists, newList, changeList, answerAsk, askFact, tryAgain, pasteWords, lookSoon, takeBackList]) vi.mocked(call).mockReset();
    useUnsent.setState({}, true);
    serve({ lists: [], asks: [], reading: [] });
    vi.mocked(getLists).mockImplementation(async () => structuredClone(server));
    vi.mocked(lookSoon).mockResolvedValue(undefined);
    vi.mocked(pasteWords).mockResolvedValue(undefined);
    vi.mocked(changeList).mockImplementation(async (id, changes) => {
      for (const change of changes) apply(id, change);
      return structuredClone(server.lists.find((l) => l.id === id)!);
    });
    vi.mocked(takeBackList).mockImplementation(async (id) => {
      server.lists = server.lists.filter((l) => l.id !== id);
    });
    vi.mocked(newList).mockImplementation(async (name) => {
      const made = list("eeeeeeeeeeee", name);
      server.lists.unshift(made);
      return structuredClone(made);
    });
    vi.mocked(answerAsk).mockImplementation(async (note, id) => {
      server.asks = server.asks.filter((a) => a.note !== note);
      const held = server.lists.find((l) => l.id === id);
      held?.items.push(item("answered", { name: "Harbor Row" }));
      return { list: held ? structuredClone(held) : null };
    });
  });
}

export const sent = () => vi.mocked(changeList).mock.calls;

export const byLabel = <T extends HTMLElement = HTMLInputElement>(label: string) => {
  const found = document.body.querySelector<T>(`[aria-label="${label}"]`);
  if (!found) throw new Error(`nothing is labelled ${label}`);
  return found;
};

export const hasLabel = (label: string) => !!document.body.querySelector(`[aria-label="${label}"]`);
export const hasButton = (name: string | RegExp) => buttons().some((b) => (typeof name === "string" ? nameOf(b) === name : name.test(nameOf(b))));
export const alerts = () => [...document.body.querySelectorAll('[role="alert"]')].map((el) => el.textContent);
export const menuItems = () => [...document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')];
export const tap = (name: string | RegExp) => press(button(name));

export async function pick(name: string) {
  const found = menuItems().find((el) => el.textContent?.startsWith(name));
  if (!found) throw new Error(`no menu item ${name}`);
  await press(found);
}

export async function type(field: HTMLElement, words: string) {
  const proto = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  await act(async () => {
    field.focus();
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(field, words);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await advance(0);
}

export async function enter(field: HTMLElement, more: KeyboardEventInit = {}) {
  await act(async () => {
    field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, ...more }));
  });
  await advance(500);
}

export async function leave(field: HTMLElement) {
  await act(async () => field.blur());
  await advance(500);
}
