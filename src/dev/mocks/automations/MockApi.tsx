import { useLayoutEffect, useState, type ComponentType } from "react";
import { useSearchParams } from "react-router-dom";

import { useNavStore } from "@/store/navStore";
import { detailFor, listFor, type DataSet } from "./data";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

async function answer(set: DataSet, url: URL, init?: RequestInit): Promise<Response> {
  const path = url.pathname.replace(/^\/api(?=\/)/, "").replace(/\/$/, "");
  const method = init?.method ?? "GET";
  if (path === "/automations" && method === "GET") {
    if (set === "loading") return new Promise(() => {});
    if (set === "error") return json({ detail: "Sazed answered 503: the scheduler is restarting" }, 503);
    return json(listFor(set));
  }
  if (path === "/automations/preview-schedule") {
    const { cron } = JSON.parse(String(init?.body ?? "{}")) as { cron?: string };
    if ((cron ?? "").trim().split(/\s+/).length !== 5) return json({ detail: "A cron expression has five parts" }, 422);
    const base = Date.now() + 9 * 3_600_000;
    return json({ upcoming: [0, 1, 2].map((d) => new Date(base + d * 86_400_000).toISOString()) });
  }
  const one = path.match(/^\/automations\/([^/]+)(\/run)?$/);
  if (one) {
    if (one[2]) return json({ run_id: "r-new" });
    const detail = detailFor(set, one[1]);
    return detail ? json(detail) : json({ detail: "not found" }, 404);
  }
  return json({ detail: "not mocked" }, 404);
}

/** Runs an Automations page on made-up data. ?data=real|worst|empty|error|loading, ?open=<id>. */
export function MockApi({ page: PageUnderTrial }: { page: ComponentType }) {
  const [search] = useSearchParams();
  const set = (search.get("data") ?? "real") as DataSet;
  const open = search.get("open");
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const original = window.fetch;
    window.fetch = async (input, init) => {
      const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const url = new URL(raw, window.location.href);
      if (/^\/(src|node_modules|@)/.test(url.pathname)) return original(input, init);
      return answer(set, url, init);
    };
    useNavStore.setState({ open: open ? { "agents:automations": { kind: "automation", id: open } } : {}, sheet: {} });
    setReady(true);
    return () => {
      window.fetch = original;
      setReady(false);
    };
  }, [set, open]);

  return (
    <div className="flex h-full min-h-0">
      <main className="flex min-w-0 flex-1 flex-col">{ready && <PageUnderTrial key={`${set}:${open}`} />}</main>
    </div>
  );
}
