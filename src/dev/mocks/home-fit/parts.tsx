import { useLayoutEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { ChevronRight, Ellipsis, NotebookPen, Search, Square } from "lucide-react";

import { HUB_ICON } from "@/components/shell/hubMeta";
import { SectionHead } from "@/components/system";
import { Button } from "@/components/ui/button";
import { AskField } from "@/features/home/AskField";
import { MoreLink } from "@/features/home/Group";
import { cn } from "@/lib/utils";
import { NEEDS } from "./data";

type Icon = ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" }>;

interface Tab {
  key: string;
  label: string;
  icon: Icon;
}

export const TODAY_TABS: Tab[] = [
  { key: "home", label: "Home", icon: HUB_ICON.home },
  { key: "chat", label: "Chat", icon: HUB_ICON.chat },
  { key: "work", label: "Work", icon: HUB_ICON.work },
  { key: "apps", label: "Apps", icon: HUB_ICON.apps },
  { key: "notes", label: "Notes", icon: NotebookPen },
  { key: "more", label: "More", icon: Ellipsis },
];

export const FOUR_TABS: Tab[] = [
  { key: "home", label: "Home", icon: HUB_ICON.home },
  { key: "chat", label: "Chat", icon: HUB_ICON.chat },
  { key: "board", label: "Board", icon: HUB_ICON.work },
  { key: "notes", label: "Notes", icon: NotebookPen },
];

const SLOT_CLASS =
  "h-auto min-h-14 min-w-0 flex-col content-center gap-0.5 rounded-none px-0 text-caption font-normal whitespace-nowrap text-muted hover:bg-transparent hover:text-ink aria-[current=page]:font-medium aria-[current=page]:text-ink";

const PILL_CLASS = "relative grid h-[26px] w-12 place-items-center rounded-[13px] in-aria-[current=page]:bg-raised [&_svg]:size-5";

function TabBar({ tabs, homeCount = NEEDS.length }: { tabs: Tab[]; homeCount?: number }) {
  const [current, setCurrent] = useState("home");
  return (
    <nav
      aria-label="Hubs"
      className="grid flex-none border-t border-line bg-surface"
      style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
    >
      {tabs.map((t) => (
        <Button
          key={t.key}
          variant="ghost"
          aria-current={current === t.key ? "page" : undefined}
          className={SLOT_CLASS}
          onClick={() => setCurrent(t.key)}
        >
          <span className={PILL_CLASS}>
            <t.icon aria-hidden="true" />
            {t.key === "home" && homeCount > 0 && (
              <b className="absolute -top-0.5 right-0.5 font-mono text-caption leading-none font-medium text-warn">
                {homeCount}
              </b>
            )}
          </span>
          <span className="max-w-full truncate px-0.5">{t.label}</span>
        </Button>
      ))}
    </nav>
  );
}

function AskDock() {
  return (
    <div className="flex h-14 flex-none flex-col justify-center border-t border-line bg-bg px-3 [&_button]:h-11 [&_form]:py-0 [&_input]:h-11">
      <AskField onSend={() => {}} isStreaming={false} onStop={() => {}} />
    </div>
  );
}

const ICON_BUTTON_CLASS = "size-11 flex-none rounded-[10px] p-0 text-ink-2 [&_svg:not([class*='size-'])]:size-5";

export function SearchButton() {
  return (
    <Button variant="ghost" aria-label="Search" className={ICON_BUTTON_CLASS}>
      <Search aria-hidden="true" />
    </Button>
  );
}

export function dateLabel(d: Date) {
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

export function TodayHeader() {
  return (
    <header className="flex h-(--phone-head-h) flex-none items-center border-b border-line bg-bg pr-1 pl-4">
      <span className="flex-1 text-meta text-ink-2">{dateLabel(new Date())}</span>
      <SearchButton />
    </header>
  );
}

function useOverflow() {
  const outer = useRef<HTMLElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState(0);
  useLayoutEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    const measure = () => setOver(Math.max(0, Math.ceil(i.offsetHeight - o.clientHeight)));
    const observer = new ResizeObserver(measure);
    observer.observe(o);
    observer.observe(i);
    measure();
    return () => observer.disconnect();
  }, []);
  return { outer, inner, over };
}

interface PhoneScreenProps {
  header: ReactNode;
  tabs: Tab[];
  homeCount?: number;
  className?: string;
  children: ReactNode;
}

export function PhoneScreen({ header, tabs, homeCount, className, children }: PhoneScreenProps) {
  const fit = useOverflow();
  return (
    <div className="relative flex h-dvh flex-col overflow-hidden bg-bg text-ink">
      {header}
      <main ref={fit.outer} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div ref={fit.inner} className={cn("flex flex-col px-4", className)}>
          {children}
        </div>
      </main>
      {fit.over > 0 && (
        <p role="status" className="absolute inset-x-0 top-0 z-20 bg-err px-4 py-0.5 text-center text-caption text-bg">
          Overflows the first screen by {fit.over} px
        </p>
      )}
      <AskDock />
      <TabBar tabs={tabs} homeCount={homeCount} />
    </div>
  );
}

interface HeadProps {
  title: string;
  count?: number;
  note?: string;
  more?: string;
  onMore?: () => void;
  action?: ReactNode;
}

export function Head({ title, count, note, more, onMore, action }: HeadProps) {
  return (
    <div className="flex h-6 min-w-0 items-center gap-2">
      <SectionHead title={title} count={count} className="flex-none" />
      {note && <span className="min-w-0 truncate text-caption text-muted">{note}</span>}
      {more && (
        <MoreLink onClick={onMore ?? (() => {})} className="ml-auto max-sm:-my-2.5">
          {more}
        </MoreLink>
      )}
      {action && <span className="ml-auto flex-none">{action}</span>}
    </div>
  );
}

export function OneLine({ children }: { children: ReactNode }) {
  return <span className="block truncate">{children}</span>;
}

export function Spinner({ quiet }: { quiet?: boolean }) {
  return quiet ? (
    <span role="img" aria-label="Quiet" className="size-2 rounded-full bg-warn" />
  ) : (
    <span
      aria-hidden="true"
      className="size-[11px] animate-spin rounded-full border-[1.5px] border-line border-t-ink motion-reduce:animate-none"
    />
  );
}

export function StopButton({ label }: { label: string }) {
  return (
    <Button
      variant="ghost"
      aria-label={`Stop ${label}`}
      className="relative size-8 p-0 text-err before:absolute before:-inset-1.5 hover:text-err desk:before:hidden"
    >
      <Square aria-hidden="true" className="size-3.5 fill-current" />
    </Button>
  );
}

interface LineRowProps {
  label: string;
  text: ReactNode;
  meta?: ReactNode;
  className?: string;
}

export function LineRow({ label, text, meta, className }: LineRowProps) {
  return (
    <Button
      variant="outline"
      className={cn("h-11 w-full justify-start gap-2 rounded-lg px-3 text-meta font-normal", className)}
    >
      <span className="flex-none font-medium text-ink">{label}</span>
      <span className="min-w-0 flex-1 truncate text-left text-ink-2">{text}</span>
      {meta && <span className="flex-none text-caption text-muted">{meta}</span>}
      <ChevronRight aria-hidden="true" className="text-muted" />
    </Button>
  );
}
