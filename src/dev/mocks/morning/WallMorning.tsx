import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Keyboard, Mic, SlidersHorizontal } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { Item } from "@/features/display/items";
import { Card, Carousel, Empty, FarRow, Row } from "@/features/display/parts";
import { Thread } from "@/features/display/Thread";
import { newExchange, type Exchange } from "@/features/display/turns";
import { hhmm } from "@/features/home/morning";
import type { Morning } from "@/features/home/useMorning";
import { cn } from "@/lib/utils";

import { farItems, nearItems, wallSince } from "./wallItems";

const ROUND_CLASS = "size-14 rounded-full bg-surface text-ink-2";
const TONE_TEXT = { normal: "text-ink-2", attention: "text-warn", problem: "text-err" };
const SHORT_PX = 500;
const ROOMY_LINES = 4;

const TALK: Exchange[] = [
  { ...newExchange("What is the capital of Portugal?", null), answer: "Lisbon." },
  { ...newExchange("Set a timer for the tea, four minutes.", null), answer: "Four minutes, starting now." },
];

const idle = () => {};

function useBox() {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: window.innerWidth, h: window.innerHeight });
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => setBox({ w: entry.contentRect.width, h: entry.contentRect.height }));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return { ref, ...box };
}

function Clock({ now, px }: { now: Date; px: number }) {
  return (
    <div className="leading-[0.9] font-extralight tracking-[-0.04em] tabular-nums" style={{ fontSize: Math.round(px) }}>
      {hhmm(now.toISOString())}
    </div>
  );
}

const longDate = (now: Date) => now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

function LoadState({ morning }: { morning: Morning }) {
  if (morning.status === "loading") return <Empty>Loading…</Empty>;
  return (
    <>
      <Empty>Couldn't load today. Sazed didn't answer.</Empty>
      <Button variant="outline" className="h-11 text-body" disabled={morning.trying} onClick={() => void morning.load()}>
        Try again
      </Button>
    </>
  );
}

function LineRow({ item, tight, portrait }: { item: Item; tight: boolean; portrait: boolean }) {
  return (
    <div
      data-fit
      className={cn(
        "grid w-full items-baseline gap-x-3 border-t border-line py-1.5 first:border-t-0",
        portrait ? "grid-cols-[3.5rem_minmax(0,1fr)]" : "grid-cols-[3.5rem_minmax(0,1fr)_auto]"
      )}
    >
      <span className={cn("text-body", TONE_TEXT[item.tone], /^\d/.test(item.when) && "font-mono")}>{item.when}</span>
      <span className={cn("text-d-row text-ink", tight ? "line-clamp-1" : "line-clamp-2")}>{item.title}</span>
      {item.meta && <span className={cn("text-body text-muted-foreground", portrait && "col-start-2")}>{item.meta}</span>}
    </div>
  );
}

function TodayCard({ morning, short, portrait }: { morning: Morning; short: boolean; portrait: boolean }) {
  const { lines, priorities } = morning;
  const items = nearItems(morning);
  return (
    <Card title="Today">
      {lines ? (
        <>
          {priorities.length === 0 && lines.complete && <Empty>Nothing is lined up for today.</Empty>}
          {items.map((item) => (
            <LineRow key={item.key} item={item} tight={short && items.length > ROOMY_LINES} portrait={portrait} />
          ))}
          <p data-fit className="border-t border-line py-1.5 text-body text-ink-2">
            {wallSince(lines)}
          </p>
        </>
      ) : (
        <LoadState morning={morning} />
      )}
    </Card>
  );
}

const OTHER_CARDS = [
  {
    key: "This week",
    node: (
      <Card title="This week">
        <Row item={{ key: "fri", when: "Friday", title: "Pick up the bike", tone: "normal" }} />
      </Card>
    ),
  },
  {
    key: "Mail",
    node: (
      <Card title="Mail">
        <Empty>Inbox clear.</Empty>
      </Card>
    ),
  },
  {
    key: "Homelab",
    node: (
      <Card title="Homelab">
        <Empty>This card stays as it is today.</Empty>
      </Card>
    ),
  },
];

function TalkControl() {
  return (
    <div className="flex items-center gap-2.5">
      <Button variant="outline" className="h-14 min-w-0 flex-1 gap-2.5 rounded-full bg-surface px-5 text-d-row font-normal text-ink-2">
        <Mic className="size-6 text-primary" aria-hidden="true" />
        <span className="truncate">Tap to talk</span>
      </Button>
      <Button variant="outline" aria-label="Type instead" className={ROUND_CLASS}>
        <Keyboard className="size-5" aria-hidden="true" />
      </Button>
      <Button variant="outline" aria-label="Voice settings" className={ROUND_CLASS}>
        <SlidersHorizontal className="size-5" aria-hidden="true" />
      </Button>
    </div>
  );
}

interface PaneSwitchProps {
  onLines: boolean;
  hint: string;
  portrait: boolean;
  onSwitch: () => void;
}

function PaneSwitch({ onLines, hint, portrait, onSwitch }: PaneSwitchProps) {
  const Icon = onLines ? (portrait ? ChevronDown : ChevronRight) : portrait ? ChevronUp : ChevronLeft;
  return (
    <Button
      variant="ghost"
      onClick={onSwitch}
      className={cn("h-11 min-w-0 gap-1.5 px-2 text-body font-normal text-muted-foreground", portrait ? "self-center" : "-ml-2 justify-start")}
    >
      <Icon className="size-4" aria-hidden="true" />
      <span className="truncate">{onLines ? "Back to the conversation" : hint}</span>
    </Button>
  );
}

interface StepProps {
  morning: Morning;
  portrait: boolean;
  w: number;
  h: number;
}

const EMPTY_FAR = { ready: "Nothing is lined up for today.", loading: "Loading…", error: "Couldn't load today." };

function FarStep({ morning, portrait, w, h }: StepProps) {
  const items = farItems(morning);
  return (
    <div
      className={cn(
        "h-full",
        portrait ? "flex flex-col gap-12 px-6 pt-[12vh]" : "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-12 px-12"
      )}
    >
      <div>
        <Clock now={morning.now} px={portrait ? Math.min(w * 0.32, h * 0.16) : Math.min(h * 0.33, w * 0.16)} />
        <div className="mt-3 text-d-row text-ink-2">{longDate(morning.now)}</div>
      </div>
      <div className="flex min-w-0 flex-col gap-[18px]">
        {items.map((item) => (
          <FarRow key={item.key} item={item} />
        ))}
        {items.length === 0 && <p className="text-d-far text-ink-2">{EMPTY_FAR[morning.status]}</p>}
      </div>
    </div>
  );
}

function NearStep({ morning, portrait, w, h }: StepProps) {
  const [onLines, setOnLines] = useState(true);
  const wide = w >= 1100 && h >= 600;
  const today = <TodayCard morning={morning} short={h < SHORT_PX} portrait={portrait} />;
  const [first] = morning.priorities;
  const paneSwitch = (
    <PaneSwitch
      onLines={onLines}
      hint={first ? `First: ${first.title}` : "Today and cards"}
      portrait={portrait}
      onSwitch={() => setOnLines(!onLines)}
    />
  );
  const pane: ReactNode = !onLines ? (
    <Thread exchanges={TALK} phase="idle" big={!portrait} />
  ) : wide ? (
    <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,2fr)_minmax(0,1fr)] grid-rows-3 gap-4">
      <div className="row-span-3 min-h-0 [&>*]:h-full">{today}</div>
      {OTHER_CARDS.map((card) => (
        <div key={card.key} className="min-h-0 [&>*]:h-full">
          {card.node}
        </div>
      ))}
    </div>
  ) : (
    <div className="min-h-0 flex-1">
      <Carousel cards={[{ key: "Today", node: today }, ...OTHER_CARDS]} onVisible={idle} />
    </div>
  );
  const status = <div className="flex min-h-11 items-center text-d-row text-muted-foreground">Mic on, say Sazed</div>;

  if (portrait) {
    return (
      <div className="flex h-full flex-col gap-4 px-6 pt-8 pb-5">
        <div className="flex flex-none flex-col">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <Clock now={morning.now} px={Math.min(w * 0.14, h * 0.07)} />
            <span className="text-body text-ink-2">{longDate(morning.now)}</span>
          </div>
          {status}
        </div>
        <div className="flex min-h-0 flex-1 flex-col">{pane}</div>
        <div className="flex flex-none flex-col gap-1">
          <TalkControl />
          {paneSwitch}
        </div>
      </div>
    );
  }
  return (
    <div
      className={cn(
        "grid h-full gap-10 px-12",
        wide ? "grid-cols-[24rem_minmax(0,1fr)] py-12" : "grid-cols-[19rem_minmax(0,1fr)] py-6"
      )}
    >
      <div className="flex min-h-0 min-w-0 flex-col">
        <Clock now={morning.now} px={Math.min(h * (wide ? 0.21 : 0.25), w * 0.12)} />
        <div className="mt-2 text-d-row text-ink-2">{longDate(morning.now)}</div>
        <div className="mt-1">{status}</div>
        <div className="mt-auto flex flex-col gap-1">
          <TalkControl />
          {paneSwitch}
        </div>
      </div>
      <div className="flex min-h-0 min-w-0 flex-col">{pane}</div>
    </div>
  );
}

export function WallMorning({ morning, startFar }: { morning: Morning; startFar: boolean }) {
  const { ref, w, h } = useBox();
  const [far, setFar] = useState(startFar);
  const portrait = h > w * 1.15 && h >= 520;
  const Step = far ? FarStep : NearStep;
  return (
    <div ref={ref} onClick={far ? () => setFar(false) : undefined} className="h-full overflow-hidden bg-bg font-sans text-ink select-none">
      <Step morning={morning} portrait={portrait} w={w} h={h} />
    </div>
  );
}
