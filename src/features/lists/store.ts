import { create } from "zustand";

import { errorText } from "@/api/homelab";
import { answerAsk, askFact, changeList, getLists, lookSoon, newList, type Change, type List, type Lists } from "@/api/lists";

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

let queue: Promise<unknown> = Promise.resolve();
let waiting = 0;
let asked = 0;

const put = (data: Lists, list: List): Lists => ({
  ...data,
  lists: data.lists.some((l) => l.id === list.id) ? data.lists.map((l) => (l.id === list.id ? list : l)) : [list, ...data.lists],
});

export async function loadLists(): Promise<void> {
  const mine = ++asked;
  try {
    const data = await getLists();
    if (mine === asked && waiting === 0) set({ data, failed: false });
  } catch {
    if (mine === asked) set({ failed: true });
  }
}

function inTurn<T>(write: () => Promise<T>, done: (answer: T) => void, what: string): Promise<boolean> {
  waiting++;
  asked++;
  const turn = queue.then(async () => {
    try {
      const answer = await write();
      waiting--;
      done(answer);
      return true;
    } catch (err) {
      waiting--;
      set({ problem: `${what} ${errorText(err)}` });
      if (waiting === 0) await loadLists();
      return false;
    }
  });
  queue = turn;
  return turn;
}

const settle = (list: List) => {
  const { data } = get();
  if (data && waiting === 0) set({ data: put(data, list) });
};

export function change(id: string, ...changes: Change[]): Promise<boolean> {
  const { data } = get();
  if (data) set({ data: applyTo(data, id, changes), problem: null });
  const links = changes.some((c) => c.do === "add" && /https?:\/\//i.test(c.text));
  const elsewhere = changes.some((c) => c.do === "move" || c.do === "back");
  return inTurn(
    () => changeList(id, changes),
    (list) => {
      settle(list);
      if (links) lookSoon().catch(() => undefined);
      if (elsewhere && waiting === 0) void loadLists();
    },
    "That didn't save."
  );
}

export async function makeList(name: string): Promise<string | null> {
  set({ problem: null });
  let made: string | null = null;
  await inTurn(
    () => newList(name),
    (list) => {
      made = list.id;
      const { data } = get();
      if (data) set({ data: put(data, list) });
    },
    "The list wasn't made."
  );
  return made;
}

export function answer(note: string, list: string | null): Promise<boolean> {
  const { data } = get();
  if (data) set({ data: { ...data, asks: data.asks.filter((a) => a.note !== note) }, problem: null });
  return inTurn(
    () => answerAsk(note, list),
    (answered) => answered.list && settle(answered.list),
    "That didn't save."
  );
}

export function alsoKeep(id: string, label: string): Promise<boolean> {
  set({ problem: null });
  return inTurn(() => askFact(id, label), settle, `Couldn't add "${label}".`);
}

export const openList = (id: string) => useNavStore.getState().openItem({ kind: "list", id });

export function startList() {
  set({ making: true, problem: null });
  useNavStore.getState().go("library", "lists");
}

export const stopMaking = () => set({ making: false });

export function useListOnScreen(): List | null {
  const id = useNavStore((s) => {
    const at = s.hub === "library" && s.view.library === "lists" ? s.open["library:lists"] : undefined;
    return at?.kind === "list" ? at.id : null;
  });
  return useLists((s) => s.data?.lists.find((l) => l.id === id) ?? null);
}
