import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { listActivity, type ActivityEvent } from "@/api/activity";
import { getAutomation, listAutomations } from "@/api/automations";
import { listBacklog, type BacklogItem } from "@/api/backlog";
import { fetchServices, fetchStorage, type Service } from "@/api/homelab";
import { listProjects, type Project } from "@/api/projects";
import type { Session } from "@/api/sessions";
import { CaptureSheet } from "@/components/shell/CaptureSheet";
import { Button } from "@/components/ui/button";
import { CardSheet, openCardSheet } from "@/features/backlog/CardSheet";
import { JobSheet } from "@/features/jobs/JobSheet";
import { gib, statusOf } from "@/features/homelab/format";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useVisiblePoll } from "@/hooks/useVisiblePoll";
import { useChatStore } from "@/store/chatStore";
import { useUiStore } from "@/store/uiStore";

import { AgentStepsSheet } from "./AgentSteps";
import { AskField } from "./AskField";
import { buildBrief } from "./brief";
import { buildSections, desktopCounts, resolveKey, selectedRow } from "./desktopList";
import { useHomeFolds } from "./folds";
import { HeldActions } from "./HeldActions";
import { HomeDetail } from "./HomeDetail";
import { focusRow, HomeList, type ListStatus } from "./HomeList";
import { LinkRows, NotesBox, ProjectsBox, TodayBox } from "./HomeSide";
import { askFromHome, goTo, openSystem } from "./homeNav";
import { useHeldCount, useHomeFeed, useToday } from "./homePolls";
import { PhoneHome } from "./PhoneHome";
import { askTotal } from "./phoneBrief";
import { StaleBanner } from "./SessionHealth";
import { failedStep, latestFailure, nextRun, projectsByRank, readyCount, runSentence } from "./summary";

const NAME = "Pryce";
const SIDE_POLL_MS = 30_000;

function getPeriod(): string {
  const h = new Date().getHours();
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  return "evening";
}

function clockTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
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

function DesktopHome() {
  const privateRevealed = useUiStore((s) => s.privateRevealed);
  const togglePrivate = useUiStore((s) => s.togglePrivate);
  const isStreaming = useChatStore((s) => s.isStreaming);
  const stopReply = useChatStore((s) => s.stop);
  const { fold } = useHomeFolds();
  const { command, commandError, confirmations, heldPending, notes, boardCards, sinceEpochMs, marked, loadCommand, refreshAll: refreshFeed } = useHomeFeed();
  const [side, setSide] = useState<Side>(NO_SIDE);
  const today = useToday();
  const [held, setListedHeld] = useHeldCount(heldPending);
  const [selected, setSelected] = useState<string | null>(null);
  const [shippedOpen, setShippedOpen] = useState(false);
  const [plansOpen, setPlansOpen] = useState(false);
  const [openJob, setOpenJob] = useState<string | null>(null);
  const [openAgent, setOpenAgent] = useState<{ session: string; agent: string | null } | null>(null);
  const [captureOpen, setCaptureOpen] = useState(false);
  const sideSeq = useRef(0);
  const failedRun = useRef<{ run: string; step: string | null } | null>(null);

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
      const run = `${failure.id}@${failure.last_run_at}`;
      if (failedRun.current?.run !== run) {
        failedRun.current = { run, step: await getAutomation(failure.id).then(failedStep, () => null) };
      }
      step = failedRun.current.step;
    }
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

  const refreshAll = useCallback(() => {
    refreshFeed();
    loadSide();
  }, [refreshFeed, loadSide]);

  useVisiblePoll(loadSide, SIDE_POLL_MS);

  const checked = (side.services ?? []).filter((s) => (privateRevealed || !s.private) && s.lifecycle !== "planned");
  const down = checked.filter((s) => statusOf(s) === "down").length;
  const homelab = [
    side.services ? (down ? `${down} down` : `${checked.length} of ${checked.length} up`) : "…",
    side.mediaFree != null ? `${gib(side.mediaFree)} GB free for media` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const sessions = command?.sessions;
  const health = command?.session_health;
  const brief = useMemo(
    () => (command ? buildBrief(command, boardCards ?? [], sinceEpochMs) : null),
    [command, boardCards, sinceEpochMs]
  );
  const sections = useMemo(
    () =>
      command && brief
        ? buildSections({ command, brief, confirmationsPending: confirmations, heldPending: held, backlog: side.backlog, shippedOpen, plansOpen })
        : [],
    [command, brief, confirmations, held, side.backlog, shippedOpen, plansOpen]
  );
  const resolved = resolveKey(sections, selected);
  if (resolved !== selected) setSelected(resolved);
  const row = selectedRow(sections, selected);
  const status: ListStatus = command ? "loaded" : commandError ? "error" : "loading";
  const [landed, setLanded] = useState(0);
  const refocus = useRef(false);
  const changed = useCallback(() => {
    refocus.current = true;
    void loadCommand().finally(() => setLanded((n) => n + 1));
  }, [loadCommand]);
  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    const active = document.activeElement;
    if ((!active || active === document.body) && selected) focusRow(selected);
  }, [landed, selected]);
  const sheetCards = useMemo(
    () => [...(command?.plans_to_approve ?? []), ...(boardCards ?? [])],
    [command?.plans_to_approve, boardCards]
  );
  const counts =
    command && brief
      ? desktopCounts(
          askTotal(brief, confirmations, held),
          sections.find((s) => s.id === "running")?.rows.length ?? 0,
          side.backlog ? readyCount(side.backlog) : null
        )
      : null;
  const openSession = (s: Session) =>
    s.card ? openCardSheet({ id: s.card.id, kind: "item", job_id: null }) : setOpenAgent({ session: s.session_id, agent: null });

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

  return (
    <div className="@container flex min-h-0 flex-1 flex-col overflow-hidden">
      <header className="flex flex-none items-center gap-x-4 gap-y-2 border-b border-line py-3 pr-[19rem] pl-6 @max-[760px]:flex-wrap">
        <h1 className="flex-none font-display text-heading font-normal tracking-[-0.01em] text-ink">
          Good {getPeriod()},{" "}
          <Button
            variant="ghost"
            onClick={togglePrivate}
            className="-my-1.5 h-auto cursor-text rounded-none px-0 py-1.5 font-display text-heading font-normal tracking-[-0.01em] hover:bg-transparent"
          >
            {NAME}
          </Button>
        </h1>
        {counts && <p className="min-w-0 shrink-[20] truncate font-mono text-meta text-muted-foreground @max-[760px]:hidden">{counts}</p>}
        <div className="ml-auto w-[460px] min-w-0 shrink @max-[760px]:flex-1 @max-[760px]:basis-40">
          <AskField onSend={askFromHome} isStreaming={isStreaming} onStop={stopReply} />
        </div>
      </header>
      <div className="flex min-h-0 flex-1">
        <HomeList
          status={status}
          sections={sections}
          selected={selected}
          projectOf={side.projectOf}
          sinceEpochMs={sinceEpochMs}
          marked={marked}
          onSelect={setSelected}
          onShowAllShipped={() => setShippedOpen(true)}
          onShowAllPlans={() => setPlansOpen(true)}
        />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto @[1180px]:flex-row @[1180px]:overflow-visible">
          <section aria-label="Selected item" className="min-w-0 flex-none @[1180px]:flex-1 @[1180px]:overflow-y-auto">
            <div className="max-w-[680px] px-8 [&>div:not(:empty)]:pt-6">
              <HeldActions layout="desktop" onCount={setListedHeld} />
            </div>
            <HomeDetail
              row={row}
              projectOf={side.projectOf}
              onChanged={changed}
              onOpenJob={setOpenJob}
              onOpenSession={openSession}
            />
          </section>
          <aside className="flex w-full max-w-[680px] flex-none flex-col gap-3 border-t border-line px-8 py-3 *:flex-none @[1180px]:px-3 @[1180px]:w-[300px] @[1180px]:max-w-none @[1180px]:overflow-y-auto @[1180px]:border-t-0 @[1180px]:border-l">
            {health && <StaleBanner health={health} cards={boardCards} projects={side.projects} />}
            <TodayBox today={today} />
            <NotesBox notes={notes} onNew={() => setCaptureOpen(true)} />
            <ProjectsBox projects={side.projects} fold={fold("projects")} />
            <LinkRows label="Elsewhere" rows={links} fold={fold("elsewhere")} />
          </aside>
        </div>
      </div>
      <JobSheet jobId={openJob} onClose={() => setOpenJob(null)} onChanged={loadCommand} onOpenJob={setOpenJob} />
      <CardSheet view="home:home" cards={sheetCards} sessions={sessions} onChanged={refreshAll} />
      <AgentStepsSheet open={openAgent} onClose={() => setOpenAgent(null)} />
      <CaptureSheet open={captureOpen} onOpenChange={setCaptureOpen} />
    </div>
  );
}

export function HomePage() {
  return useIsMobile() ? <PhoneHome /> : <DesktopHome />;
}
