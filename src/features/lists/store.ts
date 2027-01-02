import { create } from "zustand";

import { errorText } from "@/api/homelab";
import { answerAsk, askFact, changeList, getLists, lookSoon, newList, takeBackList, type Change, type List, type Lists } from "@/api/lists";

import { useNavStore } from "@/store/navStore";

import { applyTo } from "./apply";

interface ListsState {
  data: Lists | null;
  failed: boolean;
  problem: string | null;
  making: boolean;
}

export const useLists = create<ListsState>(() => ({ data: null, failed: false, problem: null, making: false }));

const set = useLists.setState;
const get = useLists.getState;

type Edit = (all: Lists) => Lists;

let queue: Promise<unknown> = Promise.resolve();
let unsaved: Edit[] = [];
let server: Lists | null = null;
let asked = 0;
let shown = 0;
let ended = 0;
let made = 0;

const put = (data: Lists, list: List): Lists => ({
  ...data,
  lists: data.lists.some((l) => l.id === list.id) ? data.lists.map((l) => (l.id === list.id ? list : l)) : [list, ...data.lists],
});

const saved = () => (unsaved.length ? server : get().data);

function show(data: Lists | null, more: Partial<ListsState> = {}) {
  server = data;
  set({ data: data && unsaved.reduce((all, edit) => edit(all), data), ...more });
}

export async function loadLists(): Promise<void> {
  const mine = ++asked;
  const since = ended;
  try {
    const data = await getLists();
    if (mine < shown) return;
    if (since !== ended) return await loadLists();
    shown = mine;
    show(data, { failed: false });
  } catch {
    if (mine > shown) set({ failed: true });
  }
}

interface Write<T> {
  edit?: Edit;
  send: () => Promise<T>;
  settle: (all: Lists, answer: T) => Lists;
  failed: string;
}

function write<T>({ edit, send, settle, failed }: Write<T>): Promise<T | null> {
  const before = saved();
  if (edit) unsaved.push(edit);
  show(before, { problem: null });
  const finish = (next: (all: Lists) => Lists, more?: Partial<ListsState>) => {
    const all = saved();
    ended++;
    unsaved = unsaved.filter((e) => e !== edit);
    show(all && next(all), more);
  };
  const turn = queue.then(async () => {
    try {
      const answer = await send();
      finish((all) => settle(all, answer));
      return answer;
    } catch (err) {
      finish((all) => all, { problem: `${failed} ${errorText(err)}` });
      await loadLists();
      return null;
    }
  });
  queue = turn;
  return turn;
}

const about = (c: Change) => (c.do === "set" || c.do === "remove" || c.do === "move" ? c.item : null);

export async function change(id: string, ...wanted: Change[]): Promise<boolean> {
  const list = get().data?.lists.find((l) => l.id === id);
  const changes = list ? wanted.filter((c) => about(c) === null || list.items.some((i) => i.id === about(c))) : wanted;
  if (!changes.length) return true;
  const mark = `new-${++made}`;
  const edit = (all: Lists) => applyTo(all, id, changes, mark);
  const elsewhere = changes.some((c) => c.do === "move" || c.do === "back");
  const answer = await write({
    edit,
    send: () => changeList(id, changes),
    settle: (all, next) => put(elsewhere ? edit(all) : all, next),
    failed: "That didn't save.",
  });
  if (answer && changes.some((c) => c.do === "add" && /https?:\/\//i.test(c.text))) lookSoon().catch(() => undefined);
  if (answer && elsewhere) void loadLists();
  return answer !== null;
}

export async function keepFact(id: string, key: string, on: boolean): Promise<boolean> {
  const facts = (list: List) => list.facts.map((f) => (f.key === key ? { ...f, off: on ? undefined : true } : f));
  const answer = await write({
    edit: (all) => ({ ...all, lists: all.lists.map((l) => (l.id === id ? { ...l, facts: facts(l) } : l)) }),
    send: () => {
      const list = saved()?.lists.find((l) => l.id === id);
      return list ? changeList(id, [{ do: "setup", facts: facts(list) }]) : Promise.reject(new Error("The list isn't here any more."));
    },
    settle: put,
    failed: "That didn't save.",
  });
  return answer !== null;
}

export async function makeList(name: string): Promise<string | null> {
  const list = await write({ send: () => newList(name), settle: put, failed: "The list wasn't made." });
  return list?.id ?? null;
}

export async function answer(note: string, list: string | null): Promise<boolean> {
  const edit = (all: Lists) => ({ ...all, asks: all.asks.filter((a) => a.note !== note) });
  const answered = await write({
    edit,
    send: () => answerAsk(note, list),
    settle: (all, next) => (next.list ? put(edit(all), next.list) : edit(all)),
    failed: "That didn't save.",
  });
  return answered !== null;
}

export async function takeBack(id: string): Promise<boolean> {
  const edit = (all: Lists) => ({ ...all, lists: all.lists.filter((l) => l.id !== id) });
  const done = await write({ edit, send: () => takeBackList(id).then(() => true), settle: edit, failed: "That couldn't be undone." });
  const gone = get().data?.lists.every((l) => l.id !== id) ?? false;
  if (!done && gone) set({ problem: null });
  return gone;
}

export async function alsoKeep(id: string, label: string): Promise<boolean> {
  return (await write({ send: () => askFact(id, label), settle: put, failed: `Couldn't add "${label}".` })) !== null;
}

export const openList = (id: string) => useNavStore.getState().openItem({ kind: "list", id });

export function startList() {
  set({ making: true, problem: null });
  useNavStore.getState().go("library", "lists");
  useNavStore.getState().closeItem("list");
}

export const stopMaking = () => set({ making: false });

export function listOnScreen(): List | null {
  const { hub, view, open } = useNavStore.getState();
  const at = hub === "library" && view.library === "lists" ? open["library:lists"] : undefined;
  return get().data?.lists.find((l) => at?.kind === "list" && l.id === at.id) ?? null;
}
