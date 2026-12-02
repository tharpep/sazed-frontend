import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { listActivity, type ActivityEvent } from "@/api/activity";
import { getAutomation, listAutomations } from "@/api/automations";
import { listBacklog, type BacklogItem } from "@/api/backlog";
import { getBoard } from "@/api/board";
import { getCommand, type CommandSummary } from "@/api/command";
import { fetchCalendarToday, fetchTasksDueToday } from "@/api/display";
import { fetchServices, fetchStorage, type Service } from "@/api/homelab";
import { listProjects, type Project, type ProjectCard } from "@/api/projects";
import type { Session } from "@/api/sessions";
import { Button } from "@/components/ui/button";
import { CardSheet, openCardSheet } from "@/features/backlog/CardSheet";
import { JobSheet } from "@/features/jobs/JobSheet";
import { gib, statusOf } from "@/features/homelab/format";
import { useIsMobile } from "@/hooks/useIsMobile";
import { cn } from "@/lib/utils";
import { useChatStore } from "@/store/chatStore";
import { useUiStore } from "@/store/uiStore";

import { AgentStepsSheet } from "./AgentSteps";
import { AskField } from "./AskField";
import { Done } from "./Done";
import { type FoldId, useHomeFolds } from "./folds";
import { LinkRows, ProjectsBox, ShippedBox, TodayBox, TodayLine } from "./HomeSide";
import { askFromHome, goTo, openSystem } from "./homeNav";
import { NeedsYou, PLAN_ROWS } from "./NeedsYou";
import { Ready } from "./Ready";
import { Running } from "./Running";
import { QuietLine, StaleBanner } from "./SessionHealth";
import { questionCount } from "./sessions";
import { shippedDays } from "./shipped";
import { useHeartbeats } from "./useHeartbeats";
import { useRunningDetails } from "./sessionDetail";
import {
  failedStep,
  latestFailure,
  NO_TODAY,
  nextRun,
  nextToday,
  projectsByRank,
  readyCount,
  runSentence,
  topReady,
  type Today,
} from "./summary";

const NAME = "Pryce";
const COMMAND_POLL_MS = 4000;
const SIDE_POLL_MS = 30_000;
const TODAY_POLL_MS = 5 * 60_000;
const SHIPPED_EVERY_MS = 5 * 60_000;
const SHIPPED_CHECK_MS = 60_000;

function getPeriod(): string {
  const h = new Date().getHours();
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  return "evening";
}

function clockTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
}

function useVisiblePoll(load: () => void, ms: number) {
  useEffect(() => {
    load();
    const id = setInterval(() => !document.hidden && load(), ms);
    const onVisible = () => !document.hidden && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load, ms]);
}

interface Side {
  services: Service[] | null;
  mediaFree: number | null;
  runLine: string | null;
  runAlert: boolean;
  projects: Project[] | null;
  projectOf: Map<string, string>;
  latest: ActivityEvent | null;
  backlog: BacklogItem[] | null;
}

const NO_SIDE: Side = {
  services: null,
  mediaFree: null,
  runLine: null,
  runAlert: false,
  projects: null,
  projectOf: new Map(),
  latest: null,
  backlog: null,
};

/** Each step's project title by workstream id, for cards that carry only their step. */
function projectTitles(projects: Project[]): Map<string, string> {
  return new Map(projects.flatMap((p) => p.workstreams.map((w) => [w.id, p.title] as const)));
}

export function HomePage() {
  const privateRevealed = useUiStore((s) => s.privateRevealed);
  const togglePrivate = useUiStore((s) => s.togglePrivate);
  const isStreaming = useChatStore((s) => s.isStreaming);
  const stopReply = useChatStore((s) => s.stop);
  const isMobile = useIsMobile();
  const { folds, fold, setAll } = useHomeFolds();
  const [command, setCommand] = useState<CommandSummary | null>(null);
  const [commandError, setCommandError] = useState(false);
  const [side, setSide] = useState<Side>(NO_SIDE);
  const [shipped, setShipped] = useState<ProjectCard[] | null>(null);
  const [today, setToday] = useState<Today>(NO_TODAY);
  const [openJob, setOpenJob] = useState<string | null>(null);
  const [openAgent, setOpenAgent] = useState<{ session: string; agent: string | null } | null>(null);
  const sideSeq = useRef(0);
  const failedRun = useRef<{ run: string; step: string | null } | null>(null);

  const loadCommand = useCallback(() => {
    getCommand()
      .then((c) => {
        setCommand(c);
        setCommandError(false);
      })
      .catch(() => setCommandError(true));
  }, []);

  const loadSide = useCallback(async () => {
    const seq = ++sideSeq.current;
    const [services, storage, automations, projects, activity, backlog] = await Promise.allSettled([
      fetchServices(),
      fetchStorage(),
      listAutomations(),
      listProjects(),
      listActivity([], false, undefined, 1),
      listBacklog("open"),
    ]);
    const autos = automations.status === "fulfilled" ? automations.value : [];
    const failure = latestFailure(autos);
    let step: string | null = null;
    if (failure) {
      // One detail fetch per failed run: the failure stays in the line for a day of 30 s polls.
      const run = `${failure.id}@${failure.last_run_at}`;
      if (failedRun.current?.run !== run) {
        failedRun.current = { run, step: await getAutomation(failure.id).then(failedStep, () => null) };
      }
      step = failedRun.current.step;
    }
    // A slow poll that finishes after a newer one must not put older data back.
    if (seq !== sideSeq.current) return;
    setSide({
      services: services.status === "fulfilled" ? services.value.services : null,
      mediaFree: storage.status === "fulfilled" ? storage.value.media.free_bytes : null,
      runLine: runSentence(failure, step, nextRun(autos)),
      runAlert: failure !== null,
      projects: projects.status === "fulfilled" ? projectsByRank(projects.value) : null,
      projectOf: projects.status === "fulfilled" ? projectTitles(projects.value) : new Map(),
      latest: activity.status === "fulfilled" ? (activity.value[0] ?? null) : null,
      backlog: backlog.status === "fulfilled" ? backlog.value : null,
    });
  }, []);

  const loadToday = useCallback(async () => {
    const [calendar, tasks] = await Promise.allSettled([fetchCalendarToday(), fetchTasksDueToday()]);
    setToday((prev) =>
      nextToday(
        prev,
        calendar.status === "fulfilled" ? calendar.value.events : null,
        tasks.status === "fulfilled" ? tasks.value.count : null
      )
    );
  }, []);

  // GET /board is about 180 KB and done cards change slowly, so Shipped refreshes on its own clock
  // and after a sheet reports a change.
  const shippedAt = useRef(0);
  const fetchShipped = useCallback(() => {
    shippedAt.current = Date.now();
    getBoard().then(
      (board) => setShipped(board.cards),
      () => undefined
    );
  }, []);
  // The visible poll also fires whenever the page comes back into view, which must not refetch early.
  const loadShipped = useCallback(() => {
    if (Date.now() - shippedAt.current >= SHIPPED_EVERY_MS) fetchShipped();
  }, [fetchShipped]);

  const refreshAll = useCallback(() => {
    loadCommand();
    loadSide();
    fetchShipped();
  }, [loadCommand, loadSide, fetchShipped]);

  useVisiblePoll(loadCommand, COMMAND_POLL_MS);
  useVisiblePoll(loadSide, SIDE_POLL_MS);
  useVisiblePoll(loadShipped, SHIPPED_CHECK_MS);
  useVisiblePoll(loadToday, TODAY_POLL_MS);

  const checked = (side.services ?? []).filter((s) => (privateRevealed || !s.private) && s.lifecycle !== "planned");
  const down = checked.filter((s) => statusOf(s) === "down").length;
  const homelab = [
    side.services ? (down ? `${down} down` : `${checked.length} of ${checked.length} up`) : "…",
    side.mediaFree != null ? `${gib(side.mediaFree)} GB free for media` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const needs = command?.needs ?? null;
  const working = command?.working ?? null;
  const heard = useHeartbeats(working);
  const done = command?.done ?? null;
  const sessions = command?.sessions;
  const health = command?.session_health;
  const details = useRunningDetails(sessions);
  const asked = questionCount(sessions);
  const runningCount = (working?.length ?? 0) + (sessions?.length ?? 0);
  // Only a Sazed that reports sessions can say nothing runs anywhere; an older one keeps today's groups.
  const plansWaiting = command?.plans_to_approve?.length ?? 0;
  const readyWaiting = command?.ready_to_start ?? 0;
  const quiet = !!command && !!health && needs!.length === 0 && plansWaiting === 0 && readyWaiting === 0 && runningCount === 0;
  // The same rule as the Needs you group: its cards, session questions and the plan rows it shows.
  const needYou = (needs?.length ?? 0) + asked + Math.min(plansWaiting, PLAN_ROWS);
  // A session with a card opens the card, which holds its agents; one with none opens its own steps.
  const openSession = (s: Session) =>
    s.card ? openCardSheet({ id: s.card.id, kind: "item", job_id: null }) : setOpenAgent({ session: s.session_id, agent: null });
  const ready = side.backlog ? readyCount(side.backlog) : null;
  const sheetCards = useMemo(
    () => [...(command?.plans_to_approve ?? []), ...(shipped ?? [])],
    [command?.plans_to_approve, shipped]
  );
  const askInline = !isMobile;
  const shippedTotal = useMemo(
    () => (shipped ? shippedDays(shipped).reduce((n, d) => n + d.cards.length, 0) : 0),
    [shipped]
  );

  const links = [
    { key: "homelab", label: "Homelab", text: homelab, alert: down > 0, onClick: () => openSystem("homelab") },
    ...(side.latest
      ? [
          {
            key: "activity",
            label: "Activity",
            text: `${side.latest.title} · ${clockTime(side.latest.at)}`,
            alert: side.latest.status === "error",
            onClick: () => openSystem("activity"),
          },
        ]
      : []),
    ...(side.runLine
      ? [
          {
            key: "automations",
            label: "Automations",
            text: side.runLine,
            alert: side.runAlert,
            onClick: () => goTo({ hub: "agents", view: "automations" }),
          },
        ]
      : []),
  ];

  // Collapse all and Expand all act on the sections drawn as folds; an empty one keeps its stored state.
  const shown: FoldId[] = (
    [
      ["needs", !quiet && needYou > 0],
      ["running", !quiet && runningCount > 0],
      ["ready", (ready ?? 0) > 0],
      ["done", !!done && done.succeeded + done.failed > 0],
      ["projects", (side.projects?.length ?? 0) > 0],
      ["shipped", shippedTotal > 0],
      ["elsewhere", links.length > 0],
    ] as const
  )
    .filter(([, on]) => on)
    .map(([id]) => id);
  const anyOpen = shown.some((id) => folds[id]);

  return (
    <div className="@container min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[1240px] px-4 pt-5 pb-6 sm:px-7 sm:pt-7">
        <h1 className="font-display text-[26px] leading-8 font-normal tracking-[-0.01em] text-ink sm:text-[30px] sm:leading-9">
          Good {getPeriod()},{" "}
          <button type="button" onClick={togglePrivate} className="-my-1.5 cursor-text py-1.5 font-display">
            {NAME}
          </button>
        </h1>
        <div className="mt-0.5 mb-2 flex items-center gap-2">
          <p className="min-w-0 flex-1 text-body text-muted">
            {command ? (
              <>
                {/* Each count stays whole when the line wraps beside Collapse all. */}
                <b className={cn("font-medium whitespace-nowrap", needYou ? "text-warn" : "text-ink")}>
                  {needYou} {needYou === 1 ? "needs" : "need"} you
                </b>
                {" · "}
                <b className="font-medium whitespace-nowrap text-ink">{runningCount} running</b>
                {ready != null && (
                  <>
                    {" · "}
                    <span className="whitespace-nowrap">{ready} ready</span>
                  </>
                )}
                {" · "}
                <span className="whitespace-nowrap">{done!.succeeded + done!.failed} done</span>
              </>
            ) : commandError ? (
              "Couldn't reach Sazed's board."
            ) : (
              "Loading…"
            )}
          </p>
          {shown.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="-mr-2 h-11 shrink-0 px-2 font-normal text-muted desk:h-7"
              onClick={() => setAll(shown, !anyOpen)}
            >
              {anyOpen ? "Collapse all" : "Expand all"}
            </Button>
          )}
        </div>
        <TodayLine today={today} className="@min-[860px]:hidden" />

        <div className="mt-5 grid items-start gap-7 @min-[860px]:grid-cols-[minmax(0,1fr)_300px]">
          <div className="flex min-w-0 flex-col gap-4">
            {quiet && health && <QuietLine health={health} />}
            {health && <StaleBanner health={health} cards={shipped} projects={side.projects} />}
            {!quiet && (
              <>
                <NeedsYou
                  cards={needs}
                  onOpenJob={setOpenJob}
                  onChanged={loadCommand}
                  onRuns={asked}
                  plans={command?.plans_to_approve}
                  readyToStart={command?.ready_to_start}
                  fold={fold("needs")}
                />
                <Running
                  jobs={working}
                  heard={heard}
                  sessions={sessions}
                  details={details}
                  onOpenSession={openSession}
                  onOpenAgent={(s, a) => setOpenAgent({ session: s.session_id, agent: a.agent_id })}
                  onOpenJob={setOpenJob}
                  onChanged={loadCommand}
                  fold={fold("running")}
                />
              </>
            )}
            <Ready top={side.backlog ? topReady(side.backlog) : []} total={ready} fold={fold("ready")} />
            <Done done={done} compact={isMobile} onOpenJob={setOpenJob} fold={fold("done")} />
            {askInline && <AskField onSend={askFromHome} isStreaming={isStreaming} onStop={stopReply} />}
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            <TodayBox today={today} className="hidden @min-[860px]:block" />
            <ProjectsBox projects={side.projects} fold={fold("projects")} />
            <ShippedBox cards={shipped} projectOf={side.projectOf} fold={fold("shipped")} />
            <LinkRows label="Elsewhere" rows={links} fold={fold("elsewhere")} />
          </div>
        </div>
      </div>
      <JobSheet jobId={openJob} onClose={() => setOpenJob(null)} onChanged={loadCommand} onOpenJob={setOpenJob} />
      <CardSheet view="home:home" cards={sheetCards} sessions={sessions} onChanged={refreshAll} />
      <AgentStepsSheet
        open={openAgent}
        onClose={() => setOpenAgent(null)}
      />
    </div>
  );
}
