import { useEffect, useLayoutEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { HubContent } from "@/components/shell/HubContent";
import { HubFrame } from "@/components/shell/HubFrame";
import { HomelabPage } from "@/features/homelab/HomelabPage";
import { MachinePage } from "@/features/homelab/machine/MachinePage";
import { HistorySync } from "@/nav/history";
import { useNavStore, useSub } from "@/store/navStore";
import { useUiStore } from "@/store/uiStore";

import { DATA_SETS, type DataSet } from "./data";
import { createHomelabServer } from "./server";

const SERVICE_AT: Record<string, string> = {
  postgres: "postgres",
  flaresolverr: "flaresolverr",
  gateway: "api-gateway",
  "claude-code": "claude-code",
  confirm: "flaresolverr",
};
const PANEL_AT: Record<string, string> = { media: "box:100", machine: "machine", github: "side:github" };
const LOOK_EVERY_MS = 100;

function useWhenDrawn(ready: boolean, act: (() => boolean) | null) {
  useEffect(() => {
    if (!ready || !act) return;
    const timer = setInterval(() => document.querySelector("[data-machine]") && act() && clearInterval(timer), LOOK_EVERY_MS);
    return () => clearInterval(timer);
  }, [ready, act]);
}

function press(within: string, name: RegExp): boolean {
  const button = [...document.querySelectorAll<HTMLButtonElement>(`${within} button`)].find((b) => name.test(b.textContent ?? "") && !b.disabled);
  button?.click();
  return !!button;
}

function presses(steps: [string, RegExp][]): () => boolean {
  let done = 0;
  return () => {
    if (done < steps.length && press(...steps[done])) done++;
    return done === steps.length;
  };
}

const ASK: [string, RegExp] = ['[data-slot="detail-panel"]', /^Restart/];
const AGREE: [string, RegExp] = ['[data-slot="dialog-content"]', /^Restart$/];

function Page() {
  const sub = useSub("system:homelab");
  if (sub === "list") return <HomelabPage />;
  return <MachinePage onList={() => useNavStore.getState().setSub("system:homelab", "list")} />;
}

function Stage({ set, at }: { set: DataSet; at: string | null }) {
  const [server] = useState(() => createHomelabServer(set));
  const [act] = useState<(() => boolean) | null>(() => {
    if (set === "restarting" || set === "restartfailed") return presses([ASK, AGREE]);
    if (at === "confirm") return presses([ASK]);
    const panel = PANEL_AT[at ?? ""];
    if (set !== "stale" && !panel) return null;
    return () => {
      if (panel) useNavStore.getState().setPanel([panel]);
      if (set !== "stale") return true;
      server.goOffline();
      document.dispatchEvent(new Event("visibilitychange"));
      return true;
    };
  });
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    const original = window.fetch;
    window.fetch = async (input, init) => {
      const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const url = new URL(raw, window.location.href);
      return /^\/(src|node_modules|@)/.test(url.pathname) ? original(input, init) : server.answer(url, init);
    };
    const { view, sub } = useNavStore.getState();
    const opened = set.startsWith("restart") ? "flaresolverr" : SERVICE_AT[at ?? ""];
    useUiStore.setState({ privateRevealed: set === "private" });
    useNavStore.setState({
      hub: "system",
      view: { ...view, system: "homelab" },
      sub: { ...sub, "system:homelab": "map" },
      open: opened ? { "system:homelab": { kind: "service", id: opened } } : {},
      read: {},
      sheet: {},
      panel: null,
    });
    setReady(true);
    return () => {
      window.fetch = original;
      useNavStore.setState({ open: {}, panel: null });
      setReady(false);
    };
  }, [server, set, at]);
  useWhenDrawn(ready, act);
  if (!ready) return null;
  return (
    <>
      <HubFrame>
        <HubContent scrollKey={null}>
          <Page />
        </HubContent>
      </HubFrame>
      <HistorySync />
    </>
  );
}

export function HomelabMapMock() {
  const [search] = useSearchParams();
  const set = DATA_SETS.find((s) => s === search.get("data")) ?? "real";
  const at = search.get("at");
  return <Stage key={`${set}:${at}`} set={set} at={at} />;
}
