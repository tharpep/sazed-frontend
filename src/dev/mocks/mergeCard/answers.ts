import type { BacklogItem } from "@/api/backlog";
import type { LiveNeed, LivePayload } from "@/api/live";
import type { MergeView } from "@/api/merging";
import type { ProjectCard } from "@/api/projects";
import { LOOK_LIMIT_MS } from "@/features/merging/flow";
import { send } from "@/features/merging/useMerging";

import { createNowAnswers } from "../nowMap/data";
import { cardsFor, CHANGED, openedBy, PROJECTS, undoId, undoOf, type DataSet, type MergeCard } from "./data";

export const MOMENTS = ["asked", "merging", "unsure", "merged", "live", "back", "overtaken", "noteasked"] as const;
export type Moment = (typeof MOMENTS)[number];

const REFUSAL = "The branch must be up to date with main first.";
const DEPLOY_MINUTES = 2;
const DEPLOY_MS = 5_000;
const PICTURE_MS = 15_000;
const CHECKING_MS = 4_500;
const CHANGE_MS = 600;
const SENDING_MS = 1_500;
const LARGE_FROM = 2000;

export type Need = LiveNeed & { look: string[]; by_hand: boolean };

interface Kept {
  card: MergeCard;
  head: number;
  mergedAt: number | null;
  liveFrom: number;
  checkedFrom: number;
  undo: string | null;
  refused: string | null;
  sending: boolean;
}

const fresh = (card: MergeCard): Kept => ({
  card,
  head: 1,
  mergedAt: null,
  liveFrom: 0,
  checkedFrom: 0,
  undo: null,
  refused: card.outcome === "refused" ? REFUSAL : null,
  sending: false,
});

const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

export function createMergeServer(set: DataSet, moment: Moment | null, original: typeof window.fetch) {
  const now = createNowAnswers("real", null, original);
  const cards = new Map(cardsFor(set).map((card) => [card.id, fresh(card)]));
  const listeners = new Set<() => void>();
  let version = 0;
  let pressed = false;
  let changeDue = set === "changed";

  const told = () => {
    version++;
    listeners.forEach((tell) => tell());
  };

  const merge = (kept: Kept, at: number) => {
    kept.mergedAt = at;
    kept.liveFrom = at + (moment === "merged" ? PICTURE_MS : DEPLOY_MS);
    told();
  };

  const takeBack = (kept: Kept, checksTake: number) => {
    const card = undoOf(kept.card, kept.card.outcome !== "deployfailed");
    kept.undo = card.id;
    cards.set(card.id, { ...fresh(card), checkedFrom: Date.now() + checksTake });
    told();
  };

  const change = (kept: Kept) => {
    kept.card = { ...kept.card, ...CHANGED };
    kept.head++;
    told();
  };

  const first = cards.get(openedBy(set))!;
  if (set === "deployfailed" || moment === "live" || moment === "back") merge(first, Date.now() - DEPLOY_MINUTES * 60_000);
  if (moment === "back") takeBack(first, PICTURE_MS);

  const clashes = ({ card }: Kept) => !!card.clash || (!!card.clashesAfter && !!cards.get(card.clashesAfter)?.mergedAt);

  function liveOf({ card, mergedAt, liveFrom }: Kept): MergeView["live"] {
    if (!mergedAt) return null;
    if (!card.goesLive) return { state: "none", at: null, url: null };
    if (card.outcome === "deployfailed") return { state: "failed", at: null, url: `https://example.com/${card.repo}/log` };
    if (Date.now() < liveFrom) return { state: "waiting", at: null, url: null };
    return { state: "live", at: new Date(liveFrom).toISOString(), url: null };
  }

  const waits = (kept: Kept) => !kept.mergedAt || liveOf(kept)?.state === "failed";
  const waiting = () => [...cards.values()].filter(waits);

  function ownView(kept: Kept): Omit<MergeView, "next" | "left"> {
    const { card, head, mergedAt, checkedFrom, undo, refused, sending } = kept;
    const running = Date.now() < checkedFrom;
    const failed = card.checks?.failed ? [card.checks.failed] : [];
    const passed = card.checks?.passed ?? 0;
    const conflict = !mergedAt && clashes(kept);
    const live = liveOf(kept);
    const flagged: [string, boolean][] = [
      ["not_live", live?.state === "failed"],
      ["failing", failed.length > 0],
      ["conflict", conflict],
      ["refused", !!refused],
      ["protected", !!card.secrets],
      ["unreviewed", !card.review && !card.undoes],
      ["no_checks", !card.checks],
      ["large", card.added >= LARGE_FROM],
      ["undo", !!card.undoes],
    ];
    const blocked = sending ? "sending" : failed.length ? "failing" : running ? "running" : conflict ? "conflict" : null;
    return {
      card_id: `item:${card.id}`,
      repo: `example/${card.repo}`,
      number: card.number,
      url: `https://example.com/${card.repo}/pull/${card.number}`,
      title: card.name,
      project: { slug: card.slug, name: PROJECTS[card.slug] },
      part: card.part,
      waiting_since: ago(card.hours * 3_600_000),
      state: mergedAt ? "merged" : "open",
      head_sha: `${card.id}-${head}`,
      changes: card.changes.map(({ text }) => text),
      try_it: card.tryIt,
      why: card.why || null,
      review: card.review && { verdict: "approve", by: card.review.by },
      checks: {
        state: running ? "running" : failed.length ? "failing" : card.checks ? "passing" : "none",
        passed,
        total: passed + failed.length,
        failed,
      },
      additions: card.added,
      deletions: card.removed,
      warnings: flagged.filter(([, on]) => on).map(([code]) => code),
      can_merge: !mergedAt && !blocked,
      blocked,
      refused,
      deploys: { by_itself: card.goesLive, minutes: DEPLOY_MINUTES },
      merged_at: mergedAt ? new Date(mergedAt).toISOString() : null,
      live,
      undo: undo && `item:${undo}`,
      undoes: card.undoes ? { number: card.undoes.number, was_live: card.undoes.wasLive } : null,
    };
  }

  function view(kept: Kept): MergeView {
    const rest = waiting().filter((other) => other !== kept);
    const ready = rest.filter((other) => {
      const { can_merge, warnings } = ownView(other);
      return can_merge && !warnings.length;
    });
    const next = ready.find((other) => other.card.slug === kept.card.slug) ?? ready[0];
    return {
      ...ownView(kept),
      next: next ? { card_id: `item:${next.card.id}`, title: next.card.name, left: rest.length } : null,
      left: rest.length,
    };
  }

  function needOf(kept: Kept): Need {
    const { card } = kept;
    return {
      kind: "card",
      act: "merge",
      title: "Ready to merge",
      source: card.name,
      source_short: card.name,
      since: ago(card.hours * 3_600_000),
      ref: { card_id: `item:${card.id}` },
      blocking: false,
      project: card.slug,
      part: card.part,
      look: ownView(kept).warnings,
      by_hand: !card.goesLive,
    };
  }

  function boardCard(kept: Kept): ProjectCard {
    const { card_id, title, repo, number, url, state } = ownView(kept);
    return {
      id: card_id,
      kind: "item",
      source: "console",
      title,
      stage: "needs_me",
      next: "Ready to merge",
      updated_at: ago(0),
      repo,
      item_type: "planned",
      effort: null,
      impact: null,
      rank: null,
      workstream_id: null,
      actions: [],
      job_id: null,
      job_status: null,
      ci_state: null,
      fix_count: null,
      pr_number: number,
      pr_url: url,
      pr_draft: false,
      plan_id: null,
      plan_section: null,
      plan_version: null,
      pr: { repo, number, url, state, checks: null, review: null, additions: null, deletions: null, merged_at: null, fetched_at: null },
      merges: true,
    };
  }

  const item = ({ card }: Kept): BacklogItem => ({
    id: card.id,
    type: "planned",
    status: "shortlisted",
    title: card.name,
    summary: "A made-up card for this mock.",
    why: card.why,
    repos: [`example/${card.repo}`],
    effort: null,
    impact: null,
    sources: [],
    source: "console",
    note: null,
    job_id: null,
    job_status: null,
    job_meta: null,
    rank: null,
    created_at: ago(card.hours * 3_600_000),
    updated_at: ago(0),
    decided_at: null,
    pr_repo: `example/${card.repo}`,
    pr_number: card.number,
  });

  const never = () => new Promise<Response>(() => undefined);
  const noLine = () => Promise.reject(new TypeError("Failed to fetch"));
  const readAgain = () => document.dispatchEvent(new Event("visibilitychange"));

  function lose(kept: Kept): Promise<Response> | Response {
    const { id, outcome } = kept.card;
    if (outcome === "lostunknown") {
      setTimeout(() => send(`item:${id}`, { type: "readFailed", at: Date.now() + LOOK_LIMIT_MS }), SENDING_MS);
      return noLine();
    }
    kept.sending = true;
    setTimeout(() => {
      kept.sending = false;
      if (outcome === "lostmerged") merge(kept, Date.now());
      readAgain();
    }, SENDING_MS);
    return outcome === "lostnothing" ? json({ detail: { code: "unknown" } }, 502) : noLine();
  }

  function press(kept: Kept): Promise<Response> | Response {
    const again = pressed;
    pressed = true;
    if (moment === "merging") return never();
    if (moment === "unsure") return noLine();
    const { outcome } = kept.card;
    if (!again && (outcome === "lostnothing" || outcome === "lostmerged" || outcome === "lostunknown")) return lose(kept);
    if (!again && outcome === "overtaken") {
      change(kept);
      return json({ detail: { code: "changed", view: view(kept) } }, 409);
    }
    merge(kept, Date.now());
    return json(view(kept));
  }

  function read(kept: Kept): Promise<Response> | Response {
    if (pressed && kept === first && moment === "unsure") return never();
    if (pressed && kept === first && kept.card.outcome === "lostunknown") return noLine();
    const answer = json(view(kept));
    if (changeDue && kept === first) {
      changeDue = false;
      setTimeout(() => {
        change(kept);
        readAgain();
      }, CHANGE_MS);
    }
    return answer;
  }

  async function answer(url: URL, init?: RequestInit): Promise<Response> {
    const path = decodeURIComponent(url.pathname)
      .replace(/^\/(api|gw)(?=\/)/, "")
      .replace(/\/$/, "");
    if (path === "/board/live") {
      const payload = (await (await now(url)).json()) as LivePayload;
      const others = payload.needs_you.filter((need) => need.act !== "merge");
      return json({ ...payload, needs_you: [...others, ...waiting().map(needOf)] });
    }
    if (/^\/board\/projects\/[^/]+\/map$/.test(path))
      return json({ map: { parts: [0, 1, 2, 3].map((n) => ({ id: `part-${n}`, name: `Part ${n + 1}` })) } });
    if (/^\/board\/(projects\/[^/]+\/comments|comments\/[^/]+)$/.test(path)) return json(JSON.parse(String(init?.body)), 201);
    const [, id, action] = path.match(/^\/(?:backlog\/|board\/item:)([^/]+)(?:\/(.+))?$/) ?? [];
    const kept = id ? cards.get(id) : undefined;
    if (!kept) return now(url);
    if (action === "merge") return init?.method === "POST" ? press(kept) : read(kept);
    if (action === "merge/live") {
      const { live, undo } = view(kept);
      return json({ live, undo });
    }
    if (action === "merge/undo") {
      if (!kept.undo) takeBack(kept, CHECKING_MS);
      return json(view(cards.get(kept.undo ?? undoId(id))!), 201);
    }
    return json(path.startsWith("/board/") ? boardCard(kept) : item(kept));
  }

  return {
    answer,
    opens: moment === "back" ? undoId(first.card.id) : first.card.id,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    version: () => version,
    waiting: () => waiting().map(view),
    done: () => [...cards.values()].filter((kept) => kept.mergedAt && !waits(kept) && !kept.undo).map(view),
  };
}

export type MergeServer = ReturnType<typeof createMergeServer>;
