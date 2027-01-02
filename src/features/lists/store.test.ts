// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/lists", () => ({
  getLists: vi.fn(),
  newList: vi.fn(),
  changeList: vi.fn(),
  answerAsk: vi.fn(),
  askFact: vi.fn(),
  tryAgain: vi.fn(),
  pasteWords: vi.fn(),
  lookSoon: vi.fn(),
}));

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";

import type { List, Lists } from "@/api/lists";

import { all, ask, errands, item, places, RENT } from "./listFixtures";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ERRANDS = "aaaaaaaaaaaa";
const PLACES = "bbbbbbbbbbbb";

let api: typeof import("@/api/lists");
let store: typeof import("./store");
let nav: typeof import("@/store/navStore");

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (err: unknown) => void;
  const promise = new Promise<T>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

const flush = () => new Promise((done) => setTimeout(done, 0));
const data = () => store.useLists.getState().data!;
const names = (id = ERRANDS) => data().lists.find((l) => l.id === id)!.items.map((i) => i.text);
const withItems = (...texts: string[]): List => errands({ items: texts.map((t) => item(t)) });
const add = (text: string) => store.change(ERRANDS, { do: "add", text });

async function loaded(start: Lists = all([withItems("stamps")])) {
  vi.mocked(api.getLists).mockResolvedValueOnce(start);
  await store.loadLists();
}

beforeEach(async () => {
  vi.resetModules();
  api = await import("@/api/lists");
  store = await import("./store");
  nav = await import("@/store/navStore");
  vi.mocked(api.getLists).mockReset();
  vi.mocked(api.changeList).mockReset();
  vi.mocked(api.newList).mockReset();
  vi.mocked(api.answerAsk).mockReset();
  vi.mocked(api.askFact).mockReset();
  vi.mocked(api.lookSoon).mockReset().mockResolvedValue(undefined);
});

describe("a change", () => {
  it("shows at once and is sent as it is", async () => {
    await loaded();
    vi.mocked(api.changeList).mockReturnValue(deferred<List>().promise);
    void add("eggs");
    expect(names()).toEqual(["stamps", "eggs"]);
    await flush();
    expect(api.changeList).toHaveBeenCalledWith(ERRANDS, [{ do: "add", text: "eggs" }]);
  });

  it("is sent one at a time, in order, and an answer leaves a later change showing", async () => {
    await loaded();
    const first = deferred<List>();
    const second = deferred<List>();
    vi.mocked(api.changeList).mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    void add("eggs");
    const done = add("milk");
    await flush();
    expect(api.changeList).toHaveBeenCalledTimes(1);
    first.resolve(withItems("stamps", "eggs"));
    await flush();
    expect(names()).toEqual(["stamps", "eggs", "milk"]);
    expect(vi.mocked(api.changeList).mock.calls[1]).toEqual([ERRANDS, [{ do: "add", text: "milk" }]]);
    second.resolve(withItems("stamps", "eggs", "Milk"));
    expect(await done).toBe(true);
    expect(names()).toEqual(["stamps", "eggs", "Milk"]);
  });

  it("that fails puts back what the server has and says so", async () => {
    await loaded();
    vi.mocked(api.changeList).mockRejectedValue(new Error('{"detail":"That list is full"}'));
    vi.mocked(api.getLists).mockResolvedValue(all([withItems("stamps")]));
    expect(await add("eggs")).toBe(false);
    expect(names()).toEqual(["stamps"]);
    expect(store.useLists.getState().problem).toBe("That didn't save. That list is full");
  });

  it("that fails does not stop the next one, and the next one clears the problem", async () => {
    await loaded();
    vi.mocked(api.changeList).mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(withItems("stamps", "milk"));
    vi.mocked(api.getLists).mockResolvedValue(all([withItems("stamps")]));
    await add("eggs");
    const next = add("milk");
    expect(store.useLists.getState().problem).toBeNull();
    expect(await next).toBe(true);
    expect(names()).toEqual(["stamps", "milk"]);
  });

  it.each([
    ["a move", { do: "move", item: "stamps", to: PLACES }],
    ["an undo", { do: "back" }],
  ] as const)("that reaches past its list, %s, reads the lists again", async (_, change) => {
    await loaded(all([withItems("stamps"), places()]));
    vi.mocked(api.changeList).mockResolvedValue(withItems());
    const fresh = all([withItems(), places({ name: "Read again" })]);
    vi.mocked(api.getLists).mockResolvedValue(fresh);
    await store.change(ERRANDS, change);
    await flush();
    expect(data()).toEqual(fresh);
  });
});

describe("loading", () => {
  it("keeps what is shown when a refresh fails, and clears that once one works", async () => {
    await loaded();
    vi.mocked(api.getLists).mockRejectedValueOnce(new Error("offline"));
    await store.loadLists();
    expect(store.useLists.getState().failed).toBe(true);
    expect(names()).toEqual(["stamps"]);
    await loaded();
    expect(store.useLists.getState().failed).toBe(false);
  });

  it("ignores an older load that answers after a newer one", async () => {
    const old = deferred<Lists>();
    vi.mocked(api.getLists).mockReturnValueOnce(old.promise);
    const first = store.loadLists();
    await loaded(all([withItems("new")]));
    old.resolve(all([withItems("old")]));
    await first;
    expect(names()).toEqual(["new"]);
  });

  it.each(["while the change is still being sent", "after the change is saved"])("never lets a load started before a change replace it, answering %s", async (when) => {
    await loaded();
    const old = deferred<Lists>();
    const sent = deferred<List>();
    vi.mocked(api.getLists).mockReturnValueOnce(old.promise);
    vi.mocked(api.changeList).mockReturnValue(sent.promise);
    const load = store.loadLists();
    const done = add("eggs");
    if (when === "after the change is saved") {
      sent.resolve(withItems("stamps", "eggs"));
      await done;
    }
    old.resolve(all([withItems("stamps")]));
    await load;
    expect(names()).toEqual(["stamps", "eggs"]);
    sent.resolve(withItems("stamps", "eggs"));
    await done;
  });

  it("does not replace a change still waiting with a load started after it", async () => {
    await loaded();
    const sent = deferred<List>();
    vi.mocked(api.changeList).mockReturnValue(sent.promise);
    const done = add("eggs");
    await loaded();
    expect(names()).toEqual(["stamps", "eggs"]);
    sent.resolve(withItems("stamps", "eggs"));
    await done;
  });
});

describe("making, answering and asking", () => {
  it("makes a list, puts it first and gives its id", async () => {
    await loaded();
    vi.mocked(api.newList).mockResolvedValue(places());
    expect(await store.makeList("Places to rent")).toBe(PLACES);
    expect(api.newList).toHaveBeenCalledWith("Places to rent");
    expect(data().lists.map((l) => l.id)).toEqual([PLACES, ERRANDS]);
  });

  it("gives no id and says why when the list is not made", async () => {
    await loaded();
    vi.mocked(api.newList).mockRejectedValue(new Error("no connection"));
    vi.mocked(api.getLists).mockResolvedValue(all([withItems("stamps")]));
    expect(await store.makeList("Gifts")).toBeNull();
    expect(store.useLists.getState().problem).toBe("The list wasn't made. no connection");
  });

  it("drops an ask at once and shows the list it went to", async () => {
    await loaded(all([places({ items: [] })], { asks: [ask()] }));
    const sent = deferred<{ list: List }>();
    vi.mocked(api.answerAsk).mockReturnValue(sent.promise);
    const done = store.answer(ask().note, PLACES);
    expect(data().asks).toEqual([]);
    await flush();
    expect(api.answerAsk).toHaveBeenCalledWith(ask().note, PLACES);
    sent.resolve({ list: places() });
    await done;
    expect(names(PLACES)).toHaveLength(2);
  });

  it("asks for a fact and shows the list that comes back", async () => {
    await loaded(all([places({ facts: [] })]));
    vi.mocked(api.askFact).mockResolvedValue(places({ facts: [RENT] }));
    expect(await store.alsoKeep(PLACES, "Rent")).toBe(true);
    expect(api.askFact).toHaveBeenCalledWith(PLACES, "Rent");
    expect(data().lists[0].facts).toEqual([RENT]);
  });

  it("names the fact it could not add", async () => {
    await loaded(all([places()]));
    vi.mocked(api.askFact).mockRejectedValue(new Error('{"detail":"There are 12 already"}'));
    vi.mocked(api.getLists).mockResolvedValue(all([places()]));
    expect(await store.alsoKeep(PLACES, "Parking")).toBe(false);
    expect(store.useLists.getState().problem).toBe('Couldn\'t add "Parking". There are 12 already');
  });
});

describe("useListOnScreen", () => {
  let seen: List | null;
  let unmount = () => {};

  function Probe() {
    seen = store.useListOnScreen();
    return null;
  }

  async function watch() {
    await loaded(all([errands(), places()]));
    const root = createRoot(document.createElement("div"));
    await act(async () => root.render(createElement(Probe)));
    unmount = () => act(() => root.unmount());
  }

  afterEach(() => unmount());

  const go = (work: () => void) => act(async () => work());

  it("is the open list only while the Lists view is on screen", async () => {
    await watch();
    expect(seen).toBeNull();
    await go(() => store.openList(PLACES));
    expect(seen?.name).toBe("Places to rent");
    expect(nav.useNavStore.getState()).toMatchObject({ hub: "library", view: { library: "lists" } });
    await go(() => nav.useNavStore.getState().go("library", "notes"));
    expect(seen).toBeNull();
    await go(() => nav.useNavStore.getState().go("home"));
    expect(seen).toBeNull();
    await go(() => nav.useNavStore.getState().go("library", "lists"));
    expect(seen?.id).toBe(PLACES);
    await go(() => nav.useNavStore.getState().closeItem("list"));
    expect(seen).toBeNull();
  });

  it("is nothing for an id no list has", async () => {
    await watch();
    await go(() => store.openList("ffffffffffff"));
    expect(seen).toBeNull();
  });
});
