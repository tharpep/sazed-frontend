import { useLayoutEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import type { View } from "@/api/lists";
import { HubContent } from "@/components/shell/HubContent";
import { HubFrame } from "@/components/shell/HubFrame";
import { ListsPage } from "@/features/lists/ListsPage";
import { useLists } from "@/features/lists/store";
import { startHistorySync } from "@/nav/history";
import { useNavStore } from "@/store/navStore";

import { createAnswers } from "../morning/data";
import { createListAnswers, DATA_SETS } from "./data";

function drawPictures(): () => void {
  const { setAttribute } = HTMLImageElement.prototype;
  const property = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src")!;
  const drawn = (value: string) => (value.includes("/vault/attachment") && new URL(value, window.location.href).searchParams.get("path")) || value;
  HTMLImageElement.prototype.setAttribute = function (this: HTMLImageElement, name: string, value: string) {
    setAttribute.call(this, name, name === "src" ? drawn(value) : value);
  };
  Object.defineProperty(HTMLImageElement.prototype, "src", {
    ...property,
    set(this: HTMLImageElement, value: string) {
      property.set!.call(this, drawn(value));
    },
  });
  return () => {
    HTMLImageElement.prototype.setAttribute = setAttribute;
    Object.defineProperty(HTMLImageElement.prototype, "src", property);
  };
}

export function ListsMock() {
  const [search] = useSearchParams();
  const set = DATA_SETS.find((s) => s === search.get("data")) ?? "real";
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    const original = window.fetch;
    const answer = createAnswers("real", null);
    const lists = createListAnswers(set, search.has("shut"), search.get("landed"), search.get("fail"));
    window.fetch = async (input, init) => {
      const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const url = new URL(raw, window.location.href);
      if (/^\/(src|node_modules|@)/.test(url.pathname)) return original(input, init);
      return (await lists(url, init)) ?? answer(url, init);
    };
    const undoPictures = drawPictures();
    useLists.setState({ data: null, failed: false, problem: null });
    const open = search.get("open");
    const item = search.get("item");
    useNavStore.setState({
      hub: "library",
      view: { ...useNavStore.getState().view, library: "lists" },
      open: open ? { "library:lists": { kind: "list", id: open } } : {},
      read: {},
      sheet: {},
      panel: null,
    });
    if (item) useNavStore.getState().setPanel([`item:${item}`]);
    if (search.has("keeps")) useNavStore.getState().setPanel(["setup"]);
    const stopHistory = startHistorySync();
    setReady(true);
    return () => {
      stopHistory();
      window.fetch = original;
      undoPictures();
      setReady(false);
    };
  }, [search, set]);
  const view = search.get("view") as View | null;
  const open = search.get("open");
  useLayoutEffect(() => {
    if (!view || !open) return;
    return useLists.subscribe(({ data }, was) => {
      if (data && !was.data) useLists.setState({ data: { ...data, lists: data.lists.map((l) => (l.id === open ? { ...l, view } : l)) } });
    });
  }, [view, open]);
  if (!ready) return null;
  return (
    <HubFrame>
      <HubContent scrollKey={null}>
        <ListsPage />
      </HubContent>
    </HubFrame>
  );
}
