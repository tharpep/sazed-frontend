import { useLayoutEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { HubContent } from "@/components/shell/HubContent";
import { HubFrame } from "@/components/shell/HubFrame";
import { useNavStore } from "@/store/navStore";

import { createAnswers } from "../morning/data";
import { DATA_SETS, listsFor } from "./data";
import { ListsPage, type Landing } from "./ListsPage";
import { VIEW_WORD, type View } from "./model";

export function ListsMock() {
  const [search] = useSearchParams();
  const set = DATA_SETS.find((s) => s === search.get("data")) ?? "real";
  const view = (Object.keys(VIEW_WORD) as View[]).find((v) => v === search.get("view")) ?? null;
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    const original = window.fetch;
    const answer = createAnswers("real", null);
    window.fetch = async (input, init) => {
      const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const url = new URL(raw, window.location.href);
      return /^\/(src|node_modules|@)/.test(url.pathname) ? original(input, init) : answer(url, init);
    };
    useNavStore.setState({ hub: "library", view: { ...useNavStore.getState().view, library: "lists" }, open: {}, read: {}, sheet: {}, panel: null });
    setReady(true);
    return () => {
      window.fetch = original;
      setReady(false);
    };
  }, []);
  if (!ready) return null;
  return (
    <HubFrame>
      <HubContent scrollKey={null}>
        <ListsPage
          key={search.toString()}
          load={set === "error" ? "failed" : set === "loading" ? "loading" : "ready"}
          start={listsFor(set, search.get("open"))}
          open={search.get("open")}
          view={view}
          item={search.get("item")}
          setup={search.has("keeps")}
          landed={(["reading", "landed", "unsure"] as Landing[]).find((how) => how === search.get("landed")) ?? null}
        />
      </HubContent>
    </HubFrame>
  );
}
