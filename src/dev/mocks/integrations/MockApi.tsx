import { useLayoutEffect, useState, type ComponentType } from "react";
import { useSearchParams } from "react-router-dom";

import { healthFor, integrationsFor, metricsFor, type DataSet } from "./data";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function answer(set: DataSet, url: URL): Promise<Response> | Response {
  if (set === "loading") return new Promise(() => {});
  const path = url.pathname.replace(/\/$/, "");
  if (path.endsWith("/health/integrations")) {
    return set === "error" ? json({ detail: "502 Bad Gateway: upstream connect error" }, 502) : json(integrationsFor(set));
  }
  if (path.endsWith("/health")) return set === "error" ? json({ detail: "502 Bad Gateway" }, 502) : json(healthFor(set));
  if (path.endsWith("/audit/metrics")) return json(metricsFor(set));
  return json({ detail: "not mocked" }, 404);
}

export function MockApi({ page: PageUnderTrial }: { page: ComponentType }) {
  const [search] = useSearchParams();
  const set = (search.get("data") ?? "real") as DataSet;
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const original = window.fetch;
    window.fetch = async (input, init) => {
      const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const url = new URL(raw, window.location.href);
      if (/^\/(src|node_modules|@)/.test(url.pathname)) return original(input, init);
      return answer(set, url);
    };
    setReady(true);
    return () => {
      window.fetch = original;
      setReady(false);
    };
  }, [set]);

  return (
    <div className="flex h-full min-h-0">
      <main className="flex min-w-0 flex-1 flex-col">{ready && <PageUnderTrial key={set} />}</main>
    </div>
  );
}
