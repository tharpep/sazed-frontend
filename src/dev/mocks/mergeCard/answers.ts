import type { LiveNeed, LivePayload } from "@/api/live";

import { createNowAnswers } from "../nowMap/data";
import type { MergeCard } from "./data";

function needOf(card: MergeCard): LiveNeed {
  return {
    kind: "card",
    act: "merge",
    title: "Ready to merge",
    source: card.name,
    source_short: card.name,
    since: new Date(Date.now() - card.hours * 3_600_000).toISOString(),
    ref: { card_id: `item:${card.id}` },
    blocking: false,
    project: card.slug,
    part: card.part,
  };
}

export function createMergeAnswers(waiting: () => MergeCard[], original: typeof window.fetch) {
  const answer = createNowAnswers("real", null, original);
  return async (url: URL): Promise<Response> => {
    const response = await answer(url);
    if (!url.pathname.endsWith("/board/live")) return response;
    const payload = (await response.json()) as LivePayload;
    const others = payload.needs_you.filter((need) => need.act !== "merge");
    return new Response(JSON.stringify({ ...payload, needs_you: [...others, ...waiting().map(needOf)] }), {
      headers: { "Content-Type": "application/json" },
    });
  };
}
