// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { installHistory } from "@/features/projects/map/mapHarness";
import { backInHistory, startHistorySync } from "@/nav/history";
import { useNavStore } from "@/store/navStore";

import { useBackCloses } from "./useBackCloses";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let stop: () => void;
let picture: ReturnType<typeof useBackCloses>;

function Picture() {
  picture = useBackCloses();
  return null;
}

const does = (run: () => void) =>
  act(async () => {
    run();
    await vi.advanceTimersByTimeAsync(50);
  });
const sheet = () => useNavStore.getState().sheet["work:now"]?.id ?? null;
const closeSheet = () => does(() => backInHistory(() => useNavStore.getState().closeSheet()));
const draw = (shown = true) => does(() => root.render(shown ? <Picture /> : null));

beforeEach(async () => {
  vi.useFakeTimers();
  installHistory();
  const fresh = useNavStore.getInitialState();
  useNavStore.setState({ ...fresh, hub: "work", view: { ...fresh.view, work: "now" }, open: {}, read: {}, sheet: {} }, true);
  stop = startHistorySync();
  root = createRoot(document.createElement("div"));
  await does(() => useNavStore.getState().openSheet({ kind: "backlog", id: "c1" }));
  await draw();
  await does(() => picture.show());
});

afterEach(async () => {
  await act(async () => root.unmount());
  stop();
  vi.useRealTimers();
});

it("lets Back close the picture, then the sheet", async () => {
  expect(picture.open).toBe(true);
  await does(() => window.history.back());
  expect([picture.open, sheet()]).toEqual([false, "c1"]);
  await does(() => window.history.back());
  expect(sheet()).toBeNull();
});

it("closes the sheet at once after the picture was closed by its button", async () => {
  await does(() => picture.close());
  expect([picture.open, sheet()]).toEqual([false, "c1"]);
  await closeSheet();
  expect(sheet()).toBeNull();
});

it("closes the sheet at once after a reload with the picture open", async () => {
  stop();
  await does(() => {
    stop = startHistorySync();
  });
  expect(sheet()).toBe("c1");
  await closeSheet();
  expect(sheet()).toBeNull();
});

it("closes the sheet at once after Back and then Forward", async () => {
  await does(() => window.history.back());
  await does(() => window.history.forward());
  expect([picture.open, sheet()]).toEqual([false, "c1"]);
  await closeSheet();
  expect(sheet()).toBeNull();
});

it("closes the sheet at once after the picture was taken away while open", async () => {
  await draw(false);
  expect(sheet()).toBe("c1");
  await closeSheet();
  expect(sheet()).toBeNull();
});

it("stays on the page gone to while the picture was open, and Back returns to the sheet", async () => {
  await act(async () => {
    useNavStore.getState().go("chat");
    root.render(null);
    await vi.advanceTimersByTimeAsync(50);
  });
  expect(useNavStore.getState().hub).toBe("chat");
  await does(() => window.history.back());
  expect([useNavStore.getState().hub, sheet()]).toEqual(["work", "c1"]);
});
