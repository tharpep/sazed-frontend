import { useState, type ReactNode } from "react";
import { NotebookPen, Search, Settings } from "lucide-react";

import { HUB_ICON } from "@/components/shell/hubMeta";
import { Facts, ListRow, SectionHead, StatusPill, type Tone } from "@/components/system";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AskField } from "@/features/home/AskField";
import { TodayBox } from "@/features/home/HomeSide";
import { cn } from "@/lib/utils";
import { HUB_VIEWS } from "@/nav/hubViews";
import { MiniTrack } from "@/widgets/stepTrack";
import { NEEDS, PROJECTS, READY, RUNNING, SHIPPED, SHIPPED_DAYS, SHIPPED_TOTAL, TODAY, type Group, type Item } from "./data";
import { dateLabel, OneLine } from "./parts";

const RAIL_ITEM_CLASS =
  "relative h-auto w-14 flex-none flex-col gap-0.5 rounded-lg px-0 pt-1.5 pb-1 text-caption leading-[14px] font-normal text-muted hover:bg-transparent hover:text-ink aria-[current=page]:bg-surface aria-[current=page]:text-ink dark:aria-[current=page]:bg-raised [&_svg:not([class*='size-'])]:size-[18px]";

const BOX_CLASS = "flex flex-none flex-col overflow-hidden rounded-[10px] border border-line bg-surface";
const BOX_HEAD_CLASS = "flex items-baseline gap-2 border-b border-line px-3.5 py-2.5 text-meta font-medium text-ink";
const FOLD_CLASS = "h-9 w-full justify-start rounded-none border-t border-line px-3.5 text-meta font-normal text-muted";

const PROJECTS_SHOWN = 3;
const SHIPPED_SHOWN = 4;

const TONE: Record<Group, Tone> = { need: "warn", run: "accent", ready: "neutral", done: "ok" };

function Rail({ needs }: { needs: number }) {
  return (
    <nav aria-label="Hubs" className="flex w-(--rail-w) flex-none flex-col items-center gap-0.5 py-2">
      <span
        className="mt-1 mb-2 grid size-[22px] place-items-center rounded-md bg-ink text-caption font-semibold text-bg"
        aria-hidden="true"
      >
        S
      </span>
      {HUB_VIEWS.map((h) => {
        const Icon = HUB_ICON[h.id];
        return (
          <Button key={h.id} variant="ghost" aria-current={h.id === "home" ? "page" : undefined} className={RAIL_ITEM_CLASS}>
            <Icon aria-hidden="true" />
            {h.label}
            {h.id === "home" && needs > 0 && (
              <b className="absolute top-[3px] right-[7px] font-mono text-caption leading-[14px] font-medium text-warn">
                {needs}
              </b>
            )}
          </Button>
        );
      })}
      <span className="my-1 h-px w-8 bg-line" aria-hidden="true" />
      <Button variant="ghost" className={RAIL_ITEM_CLASS}>
        <NotebookPen aria-hidden="true" />
        Notes
      </Button>
      <span className="flex-1" />
      <Button variant="ghost" className={RAIL_ITEM_CLASS}>
        <Settings aria-hidden="true" />
        Settings
      </Button>
    </nav>
  );
}

interface WorkListProps {
  sections: { title: string; items: Item[] }[];
  selected: string;
  onSelect: (id: string) => void;
}

function WorkList({ sections, selected, onSelect }: WorkListProps) {
  return (
    <nav aria-label="Work" className="w-[360px] flex-none overflow-y-auto border-r border-line">
      {sections.map((s) => (
        <section key={s.title} className="flex flex-col">
          <SectionHead
            title={s.title}
            count={s.items.length}
            className="sticky top-0 z-10 h-9 items-center border-b border-line bg-bg px-4"
          />
          <div className="flex flex-col divide-y divide-line">
            {s.items.map((item) => (
              <div key={item.id} className={cn(item.id === selected && "bg-raised")}>
                <ListRow
                  flush
                  title={item.title}
                  description={<OneLine>{item.group === "need" ? item.state : item.line}</OneLine>}
                  meta={item.meta}
                  onClick={() => onSelect(item.id)}
                />
              </div>
            ))}
          </div>
        </section>
      ))}
    </nav>
  );
}

function Detail({ item, onAct }: { item: Item; onAct: (label: string) => void }) {
  return (
    <article className="flex max-w-[680px] flex-col gap-4 px-8 py-6">
      <div className="flex items-center gap-2">
        <StatusPill tone={TONE[item.group]} pulse={item.group === "run" && !item.quiet}>
          {item.state}
        </StatusPill>
        <Badge variant="tag">{item.project}</Badge>
        <span className="text-caption text-muted">{item.meta}</span>
      </div>
      <h2 className="text-title font-semibold [overflow-wrap:anywhere] text-ink">{item.title}</h2>
      {item.body.map((p) => (
        <p key={p} className="text-body text-ink-2">
          {p}
        </p>
      ))}
      <Facts rows={item.facts} />
      <div className="flex gap-2 pt-1">
        {item.actions.map((label, i) => (
          <Button
            key={label}
            variant={i === 0 ? "default" : label === "Deny" || label === "Stop" ? "ghost" : "outline"}
            className={cn((label === "Deny" || label === "Stop") && "text-err hover:text-err")}
            onClick={() => onAct(label)}
          >
            {label}
          </Button>
        ))}
      </div>
    </article>
  );
}

function Box({ title, note, children }: { title: string; note: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} className={BOX_CLASS}>
      <h2 className={BOX_HEAD_CLASS}>
        {title} <span className="font-normal text-muted">{note}</span>
      </h2>
      {children}
    </section>
  );
}

function ProjectsBox() {
  const [all, setAll] = useState(false);
  const shown = all ? PROJECTS : PROJECTS.slice(0, PROJECTS_SHOWN);
  return (
    <Box title="Projects" note={<span className="font-mono">{PROJECTS.length}</span>}>
      <ul className="divide-y divide-line">
        {shown.map((p) => (
          <li key={p.id} className="flex flex-col gap-0.5 px-3.5 py-2">
            <span className="flex items-baseline gap-2">
              <span className="min-w-0 flex-1 truncate text-body text-ink">{p.title}</span>
              <span className="font-mono text-caption text-muted">
                {p.steps.filter((s) => s.status === "done").length}/{p.steps.length}
              </span>
            </span>
            <MiniTrack steps={p.steps} currentId={p.currentId} />
            <span className="truncate text-caption text-muted">{p.step}</span>
          </li>
        ))}
      </ul>
      <Button variant="ghost" className={FOLD_CLASS} onClick={() => setAll(!all)}>
        {all ? "Show fewer" : `Show ${PROJECTS.length - PROJECTS_SHOWN} more`}
      </Button>
    </Box>
  );
}

function ShippedBox({ onSelect }: { onSelect: (id: string) => void }) {
  const [all, setAll] = useState(false);
  const shown = all ? SHIPPED : SHIPPED.slice(0, SHIPPED_SHOWN);
  return (
    <Box title="Shipped" note={<><span className="font-mono">{SHIPPED_TOTAL}</span> in {SHIPPED_DAYS} days</>}>
      <ul className="divide-y divide-line">
        {shown.map((c) => (
          <li key={c.id}>
            <Button
              variant="ghost"
              className="h-auto w-full flex-col items-stretch gap-0.5 rounded-none px-3.5 py-2 text-left font-normal"
              onClick={() => onSelect(c.id)}
            >
              <span className="flex items-baseline gap-2">
                <span className="min-w-0 flex-1 truncate text-meta text-ink">{c.title}</span>
                <span className="font-mono text-caption text-muted">{c.meta}</span>
              </span>
              <span className="truncate text-caption text-muted">{c.line}</span>
            </Button>
          </li>
        ))}
      </ul>
      <Button variant="ghost" className={FOLD_CLASS} onClick={() => setAll(!all)}>
        {all ? "Show fewer" : `Show ${SHIPPED.length - SHIPPED_SHOWN} more`}
      </Button>
    </Box>
  );
}

export function DesktopFrame() {
  const [cleared, setCleared] = useState<string[]>([]);
  const needs = NEEDS.filter((n) => !cleared.includes(n.id));
  const sections = [
    { title: "Needs you", items: needs },
    { title: "Running", items: RUNNING },
    { title: "Ready", items: READY },
    { title: "Done", items: SHIPPED.slice(0, SHIPPED_SHOWN) },
  ];
  const items = [...needs, ...RUNNING, ...READY, ...SHIPPED];
  const [selected, setSelected] = useState(NEEDS[0].id);
  const item = items.find((i) => i.id === selected) ?? items[0];

  const act = (label: string) => {
    if (item.group !== "need" || label === "Not now") return;
    const next = needs.find((n) => n.id !== item.id) ?? RUNNING[0];
    setCleared((c) => [...c, item.id]);
    setSelected(next.id);
  };

  return (
    <div className="flex h-[900px] w-[1440px] overflow-hidden bg-sidebar text-ink">
      <Rail needs={needs.length} />
      <main className="my-2 mr-2 flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-line bg-bg">
        <header className="flex h-12 flex-none items-center gap-4 border-b border-line pr-3 pl-6">
          <h1 className="text-title font-semibold">Home</h1>
          <span className="font-mono text-meta text-muted">
            {needs.length} need you · {RUNNING.length} running · {dateLabel(new Date())}
          </span>
          <div className="ml-auto w-[460px]">
            <AskField onSend={() => {}} isStreaming={false} onStop={() => {}} />
          </div>
          <Button
            variant="outline"
            aria-label="Search, Ctrl K"
            className="h-[30px] w-42 justify-start gap-2 rounded-lg pr-1.5 pl-2 text-meta font-normal text-muted hover:text-ink"
          >
            <Search aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-left">Search</span>
            <kbd className="rounded border border-line px-1 font-mono text-caption text-muted">Ctrl K</kbd>
          </Button>
        </header>
        <div className="flex min-h-0 flex-1">
          <WorkList sections={sections} selected={item.id} onSelect={setSelected} />
          <section aria-label="Selected item" className="min-w-0 flex-1 overflow-y-auto">
            <Detail item={item} onAct={act} />
          </section>
          <aside className="flex w-[300px] flex-none flex-col gap-3 overflow-y-auto border-l border-line p-3">
            <TodayBox today={TODAY} className="flex-none" />
            <ProjectsBox />
            <ShippedBox onSelect={setSelected} />
          </aside>
        </div>
      </main>
    </div>
  );
}
