import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";

import { Button } from "@/components/ui/button";
import { hhmm, waitingCount } from "@/features/home/morning";
import { useMorning, WALL, type Morning } from "@/features/home/useMorning";
import { useWallOpens } from "@/features/use/countOpens";
import { cn } from "@/lib/utils";
import { describeWidget } from "@/widgets/catalog";
import { EdgeGlow } from "./EdgeGlow";
import { Card, Carousel, Chips, Empty, FarRow, Row, RowTapContext } from "./parts";
import { chips, firstThing, homelabRows, mailFrom, mailRows, screenLines, week, type Item, type ScreenLine } from "./items";
import { screenClass, showsNightFace, statusLine, TURN_LINGER_MS } from "./status";
import { TalkBar } from "./TalkBar";
import { Thread } from "./Thread";
import { useDisplayFeed, type DisplayFeed } from "./useDisplayFeed";
import { usePresence } from "./usePresence";
import { useVoice } from "./useVoice";
import { EMPTY_WALL, farItems, isIncomplete, lastLine, nearItems, warning } from "./wallItems";

type Mode = "landscape" | "portrait" | "wide" | "widget" | "tiny";
type Pane = "thread" | "today";

/** Laid out by the size of its own box, not the device, so the same page is the phone kiosk,
 * a desktop homepage and a desktop widget. */
function modeFor(w: number, h: number): Mode {
  if (w < 300 || h < 170) return "tiny";
  if (h > w * 1.15 && h >= 520) return "portrait";
  if (w < 520 || h < 300) return "widget";
  if (w >= 1100 && h >= 600) return "wide";
  return "landscape";
}

function clockPx(mode: Mode, w: number, h: number): number {
  const px = {
    landscape: Math.min(h * 0.25, w * 0.12, 120),
    portrait: Math.min(w * 0.14, h * 0.07),
    wide: Math.min(h * 0.21, w * 0.12, 150),
    widget: Math.min(h * 0.32, w * 0.17),
    tiny: Math.min(h * 0.29, w * 0.29),
  }[mode];
  return Math.round(px);
}

/** The clock alone, for the night and idle faces. */
function bigClockPx(portrait: boolean, w: number, h: number): number {
  return Math.round(portrait ? Math.min(w * 0.3, h * 0.15) : Math.min(h * 0.36, w * 0.18));
}

function useBox(ref: React.RefObject<HTMLElement | null>) {
  const [box, setBox] = useState({ w: window.innerWidth, h: window.innerHeight });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setBox({ w: Math.round(width), h: Math.round(height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return box;
}

function useNow(ms: number): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/** Keeps the screen on while the page is visible; Android drops the lock when hidden. */
function useWakeLock() {
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> };
    };
    const acquire = () => {
      if (!nav.wakeLock || document.hidden) return;
      nav.wakeLock.request("screen").then((l) => (lock = l), () => undefined);
    };
    acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      document.removeEventListener("visibilitychange", acquire);
      void lock?.release();
    };
  }, []);
}

/** Installing from /display gets its own app: starts here, landscape, full screen. */
function useDisplayManifest() {
  useEffect(() => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (!link) return;
    const previous = link.href;
    link.href = "/display.webmanifest";
    return () => {
      link.href = previous;
    };
  }, []);
}

const DRIFT_PX = 6;

/** Moves everything a few pixels each minute so no pixel of the OLED shows the same thing all day. */
function useDrift(): { x: number; y: number } {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  useEffect(() => {
    const id = setInterval(() => {
      const r = () => Math.round((Math.random() * 2 - 1) * DRIFT_PX);
      setOffset({ x: r(), y: r() });
    }, 60_000);
    return () => clearInterval(id);
  }, []);
  return offset;
}

const NIGHT_FROM = 22;
const NIGHT_UNTIL = 7;
const PANE_RETURN_MS = 60_000;
const SWIPE_PX = 60;

function isNight(now: Date): boolean {
  const h = now.getHours();
  return h >= NIGHT_FROM || h < NIGHT_UNTIL;
}

function clockText(now: Date): string {
  return hhmm(now.toISOString());
}

function dateText(now: Date, short = false): string {
  return now.toLocaleDateString("en-GB", short ? { weekday: "short", month: "short", day: "numeric" } : { weekday: "long", month: "long", day: "numeric" });
}

function weatherText(feed: DisplayFeed, short = false): string | null {
  const w = feed.weather;
  if (!w) return null;
  return short ? `${w.temp}°` : `${w.temp}° ${w.condition.toLowerCase()}, high ${w.high}`;
}

const SHORT_PX = 500;
const ROOMY_LINES = 4;

function TodayCard({ morning, short, portrait }: { morning: Morning; short: boolean; portrait: boolean }) {
  const items = nearItems(morning);
  const oneLine = short && items.length > ROOMY_LINES;
  const last = lastLine(morning);
  return (
    <Card title="Today">
      {morning.lines ? (
        <>
          {items.length === 0 && <Empty>{EMPTY_WALL.ready}</Empty>}
          {items.map((item) => (
            <Row key={item.key} item={item} size={portrait ? "stacked" : "line"} oneLine={oneLine} />
          ))}
          {last && (
            <p data-fit className={cn("border-t border-line py-1.5 text-body", oneLine && "truncate", last.warn ? "text-warn" : "text-ink-2")}>
              {last.text}
            </p>
          )}
        </>
      ) : morning.status === "error" ? (
        <>
          <Empty>Couldn't load today. Sazed didn't answer.</Empty>
          <Button variant="outline" className="h-11 text-body" disabled={morning.trying} onClick={() => void morning.load()}>
            Try again
          </Button>
        </>
      ) : (
        <Empty>{EMPTY_WALL.loading}</Empty>
      )}
    </Card>
  );
}

function WeekCard({ feed, now }: { feed: DisplayFeed; now: Date }) {
  const groups = week(feed, now);
  return (
    <Card title="This week">
      {groups.length ? (
        groups.map((g) => (
          <div key={g.label} className="mb-1">
            <div data-fit="label" className="pt-1.5 text-muted-foreground text-body">
              {g.label}
            </div>
            {g.items.map((i) => (
              <Row key={i.key} item={i} />
            ))}
          </div>
        ))
      ) : (
        <Empty>{feed.events ? "Nothing on the calendar this week." : EMPTY_WALL.loading}</Empty>
      )}
    </Card>
  );
}

function MailCard({ feed }: { feed: DisplayFeed }) {
  const messages = feed.mail?.messages ?? [];
  const from = mailFrom(messages);
  const title = feed.mail ? `Mail · ${feed.mail.count} unread${from ? `, mostly ${from}` : ""}` : "Mail";
  return (
    <Card title={title}>
      {messages.length ? (
        mailRows(feed).map((i) => <Row key={i.key} item={i} />)
      ) : (
        <Empty>{feed.mail ? "Inbox clear." : "Loading…"}</Empty>
      )}
    </Card>
  );
}

function HomelabCard({ feed }: { feed: DisplayFeed }) {
  return <Card title="Homelab">{feed.services ? homelabRows(feed).map((i) => <Row key={i.key} item={i} />) : <Empty>Loading…</Empty>}</Card>;
}

function Clock({ now, px, className }: { now: Date; px: number; className?: string }) {
  return (
    <div
      className={cn("font-extralight leading-[0.9] tracking-[-0.04em] tabular-nums", className)}
      style={{ fontSize: px }}
      aria-label={`The time is ${clockText(now)}`}
    >
      {clockText(now)}
    </div>
  );
}

/** The clock alone: dim when nobody has been near for a while, and the night face with the first
 * thing tomorrow under it. */
function QuietFace({ now, px, line, night }: { now: Date; px: number; line: string | null; night: boolean }) {
  return (
    <div className="flex h-full flex-col items-start justify-center px-[12%]" data-face={night ? "night" : "idle"}>
      <Clock now={now} px={px} className={night ? "opacity-70" : "text-muted-foreground opacity-60"} />
      {line && (
        <div className="mt-4 text-d-row">
          {line}
        </div>
      )}
    </div>
  );
}

function FarFace({ now, feed, morning, portrait, clockOnRight, w, h }: { now: Date; feed: DisplayFeed; morning: Morning; portrait: boolean; clockOnRight: boolean; w: number; h: number }) {
  const items = farItems(morning);
  const warn = warning(morning);
  const day = [dateText(now), feed.weather && `${feed.weather.temp}° ${feed.weather.condition.toLowerCase()}`]
    .filter(Boolean)
    .join(" · ");
  const lines = (
    <div className="flex min-w-0 flex-col gap-[18px]">
      {items.length ? (
        items.map((i) => <FarRow key={i.key} item={i} />)
      ) : (
        <div className="text-ink-2 text-d-far">
          {EMPTY_WALL[morning.status]}
        </div>
      )}
      {warn && <div className="text-warn text-d-row">{warn}</div>}
    </div>
  );
  const clock = (
    <div className={cn(!portrait && clockOnRight && "order-2")}>
      <Clock now={now} px={Math.round(portrait ? Math.min(w * 0.32, h * 0.16) : Math.min(h * 0.33, w * 0.16))} />
      <div className="mt-3 text-ink-2 text-d-row">
        {day}
      </div>
    </div>
  );
  return portrait ? (
    <div className="flex h-full flex-col gap-12 px-6 pt-[12vh]" data-face="far">
      {clock}
      {lines}
    </div>
  ) : (
    <div
      className={cn("grid h-full items-center gap-12 px-12", clockOnRight ? "grid-cols-[minmax(0,1fr)_auto]" : "grid-cols-[auto_minmax(0,1fr)]")}
      data-face="far"
    >
      {clock}
      {lines}
    </div>
  );
}

const WAVE = [10, 18, 12, 16, 8];

function Wave() {
  return (
    <span className="inline-flex h-[18px] items-center gap-[3px]" aria-hidden="true">
      {WAVE.map((px, i) => (
        <i key={i} className="block w-[3px] rounded-sm bg-primary motion-safe:animate-pulse" style={{ height: px, animationDelay: `${i * 150}ms` }} />
      ))}
    </span>
  );
}

function StatusLine({ voice }: { voice: ReturnType<typeof useVoice> }) {
  if (voice.micBlocked && voice.phase === "idle") {
    return (
      <Button variant="ghost" onClick={voice.retryMic} className="-ml-2 h-11 justify-start px-2 font-normal text-warn text-d-row">
        Mic is off, tap to turn it on
      </Button>
    );
  }
  const s = statusLine({ phase: voice.phase, conversation: voice.conversation, canListen: voice.canListen, interrupts: voice.interrupts, tools: voice.exchange?.tools ?? [] });
  return (
    <div className={cn("flex min-h-11 items-center gap-2 text-d-row", s.live ? "text-primary" : "text-muted-foreground")} data-status>
      {voice.phase === "speaking" && <Wave />}
      <span className="line-clamp-2">{s.text}</span>
    </div>
  );
}

function PaneSwitch({ pane, hasThread, hint, portrait, onPane }: { pane: Pane; hasThread: boolean; hint: string; portrait: boolean; onPane: (p: Pane) => void }) {
  if (pane === "today" && !hasThread) return null;
  const toToday = pane === "thread";
  const Icon = toToday ? (portrait ? ChevronUp : ChevronLeft) : portrait ? ChevronDown : ChevronRight;
  return (
    <Button
      variant="ghost"
      onClick={() => onPane(toToday ? "today" : "thread")}
      className={cn("h-11 min-w-0 gap-1.5 px-2 text-body font-normal text-muted-foreground", portrait ? "self-center" : "-ml-2 justify-start")}
    >
      <Icon className="size-4" aria-hidden="true" />
      <span className="truncate">{toToday ? hint : "Back to the conversation"}</span>
    </Button>
  );
}

export function DisplayPage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const { w, h } = useBox(rootRef);
  const mode = modeFor(w, h);
  const now = useNow(10_000);
  const feed = useDisplayFeed();
  const morning = useMorning(WALL);
  const touchKiosk = useRef(window.matchMedia("(pointer: coarse)").matches).current;
  const kiosk = touchKiosk && (mode === "landscape" || mode === "portrait");
  const markedRef = useRef<string | null>(null);
  const screenRef = useRef<{ lines: ScreenLine[]; blocks: string[] }>({ lines: [], blocks: [] });
  const getScreen = useCallback(() => {
    const { lines, blocks } = screenRef.current;
    const marked = markedRef.current;
    const kept = [...lines];
    for (let i = kept.length - 1; i >= 0 && kept.length + blocks.length > 12; i--) {
      if (kept[i].key !== marked) kept.splice(i, 1);
    }
    return [...kept.map((l) => (l.key === marked ? `* ${l.text}` : l.text)), ...blocks];
  }, []);
  const voice = useVoice({ kiosk, screen: getScreen });
  const [visibleCard, setVisibleCard] = useState("Today");
  const presence = usePresence(now);
  const drift = useDrift();
  const [wokeAt, setWokeAt] = useState(0);
  const [pane, setPane] = useState<Pane>("thread");
  const touchStart = useRef<{ x: number; y: number; scrolled: boolean } | null>(null);
  const paneTouch = useRef<{ x: number; y: number; atBottom: boolean } | null>(null);

  useWakeLock();
  useDisplayManifest();

  const { exchanges, exchange, phase } = voice;
  const hasThread = exchanges.length > 0;
  const shownPane: Pane = hasThread ? pane : "today";

  const prevPhase = useRef(phase);
  useEffect(() => {
    if (phase === "idle" && prevPhase.current !== "idle") markedRef.current = null;
    if (phase !== "idle") setPane("thread");
    prevPhase.current = phase;
  }, [phase]);
  useEffect(() => {
    if (pane !== "today" || !hasThread) return;
    const id = setTimeout(() => setPane("thread"), PANE_RETURN_MS);
    return () => clearTimeout(id);
  }, [pane, hasThread, visibleCard]);
  const tapRow = useCallback(
    (key: string) => {
      if (phase !== "idle" || !voice.canListen) return;
      markedRef.current = key;
      voice.tapMic();
    },
    [phase, voice]
  );

  const { seen } = presence;
  useEffect(() => {
    if (phase !== "idle") seen("far");
  }, [phase, seen]);
  useEffect(() => {
    const onKey = () => seen("near");
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [seen]);

  const px = clockPx(mode, w, h);
  const sinceTurnMs = now.getTime() - voice.turnEndedAt;
  const nightHours = kiosk && isNight(now);
  const night = showsNightFace({ nightHours, engaged: voice.engaged, sinceTurnMs, sinceTapMs: now.getTime() - wokeAt });
  const talking = phase !== "idle" || voice.engaged || sinceTurnMs < TURN_LINGER_MS;
  const tier = kiosk && !talking ? presence.tier : "near";
  useWallOpens(kiosk ? presence.tier : null, voice.engaged || sinceTurnMs < TURN_LINGER_MS);
  const glowing = !night && (!nightHours || voice.engaged);

  // Odd hours put the clock on the right, so its big digits don't sit on the same OLED pixels all day.
  const clockOnRight = now.getHours() % 2 === 1;
  const compact = mode === "widget" || mode === "tiny";
  const chipList = chips(feed, waitingCount(morning.lines?.waiting ?? []), warning(morning) !== null || isIncomplete(morning), compact);
  const items = nearItems(morning).slice(0, mode === "widget" ? 2 : undefined);
  const portrait = mode === "portrait";

  const cards = [
    { key: "Today", node: <TodayCard morning={morning} short={h < SHORT_PX} portrait={portrait} /> },
    { key: "This week", node: <WeekCard feed={feed} now={now} /> },
    { key: "Mail", node: <MailCard feed={feed} /> },
    { key: "Homelab", node: <HomelabCard feed={feed} /> },
  ];
  const cardRows: Record<string, Item[]> = {
    Today: tier === "far" ? farItems(morning) : items,
    "This week": week(feed, now).flatMap((g) => g.items.map((i) => ({ ...i, when: `${g.label} ${i.when}` }))),
    Mail: mailRows(feed),
    Homelab: homelabRows(feed),
  };
  const nearLayout = mode === "landscape" || mode === "portrait" || mode === "wide";
  const shownCards =
    night || tier === "idle" ? [] : tier === "far" || compact ? ["Today"] : shownPane === "thread" ? [] : mode === "wide" ? Object.keys(cardRows) : [visibleCard];
  const threadShown = !night && tier === "near" && nearLayout && shownPane === "thread";
  // Screen context is read when a turn is sent, after Whisper; what was on screen when the turn
  // began is what the question is about, so it holds still until the turn ends.
  useEffect(() => {
    if (phase !== "idle") return;
    screenRef.current = {
      lines: shownCards.flatMap((c) => screenLines(c, cardRows[c])),
      blocks: threadShown && exchange ? exchange.uiBlocks.map((b) => describeWidget(b.component, b.props)) : [],
    };
  });

  const first = morning.priorities[0];
  const hint = first ? `First: ${first.title}` : "Today and cards";

  const todayPane =
    mode === "wide" ? (
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,2fr)_minmax(0,1fr)] grid-rows-3 gap-4">
        {cards.map((c) => (
          <div key={c.key} className="min-h-0 first:row-span-3 [&>*]:h-full">
            {c.node}
          </div>
        ))}
      </div>
    ) : (
      <div className="min-h-0 flex-1">
        <Carousel cards={cards} onVisible={setVisibleCard} />
      </div>
    );
  const right =
    shownPane === "thread" ? (
      <Thread exchanges={exchanges} phase={phase} big={!portrait} onSend={voice.ask} />
    ) : (
      todayPane
    );
  const paneBox = (children: ReactNode, className?: string) => (
    <div
      className={cn("flex min-h-0 min-w-0 flex-col", className)}
      data-pane={shownPane}
      onTouchStart={(e) => {
        const thread = rootRef.current?.querySelector<HTMLElement>("[data-thread]");
        const atBottom = !thread || thread.scrollTop + thread.clientHeight >= thread.scrollHeight - 2;
        paneTouch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, atBottom };
      }}
      onTouchEnd={(e) => {
        const start = paneTouch.current;
        paneTouch.current = null;
        if (!start || shownPane !== "thread") return;
        const dx = e.changedTouches[0].clientX - start.x;
        const dy = e.changedTouches[0].clientY - start.y;
        const toToday = portrait ? start.atBottom && dy < -SWIPE_PX && Math.abs(dx) < 40 : dx < -SWIPE_PX && Math.abs(dy) < 40;
        if (toToday) setPane("today");
      }}
    >
      {children}
    </div>
  );

  let face: ReactNode;
  if (night) {
    face = <QuietFace now={now} px={bigClockPx(portrait, w, h)} line={firstThing(feed, now)} night />;
  } else if (tier === "idle") {
    face = <QuietFace now={now} px={bigClockPx(portrait, w, h)} line={null} night={false} />;
  } else if (tier === "far") {
    face = <FarFace now={now} feed={feed} morning={morning} portrait={portrait} clockOnRight={clockOnRight} w={w} h={h} />;
  } else if (mode === "tiny") {
    const alerts = chipList.filter((c) => c.key === "waiting" || c.key === "outdated");
    face = (
      <div className="flex h-full flex-col p-4">
        <Clock now={now} px={px} />
        <div className="mt-2 text-ink-2 text-body">
          {[dateText(now, true), weatherText(feed, true)].filter(Boolean).join(" · ")}
        </div>
        <div className="mt-auto text-body">
          {alerts.length > 0 && <div className="truncate text-warn">{alerts.map((c) => c.label).join(", ")}</div>}
          <div className="truncate text-muted-foreground">
            {first ? `First: ${first.title}` : items.length ? `${items[0].when}: ${items[0].title}` : EMPTY_WALL[morning.status]}
          </div>
        </div>
      </div>
    );
  } else if (mode === "widget") {
    face = (
      <div className="grid h-full grid-cols-[auto_minmax(0,1fr)] gap-5 p-4">
        <div className="flex flex-col">
          <Clock now={now} px={px} />
          <div className="mt-2 text-ink-2 text-body">
            {[dateText(now, true), weatherText(feed, true)].filter(Boolean).join(" · ")}
          </div>
          <div className="mt-auto w-0 min-w-full">
            <Chips chips={chipList.filter((c) => c.key !== "lab")} small />
          </div>
        </div>
        <div className="min-w-0 pt-0.5">
          <div className="text-meta text-muted-foreground">Today</div>
          {items.map((i) => (
            <Row key={i.key} item={i} size="sm" />
          ))}
          {items.length === 0 && <div className="mt-1.5 text-body text-ink-2">{EMPTY_WALL[morning.status]}</div>}
        </div>
      </div>
    );
  } else if (portrait) {
    face = (
      <div className="flex h-full flex-col gap-4 px-6 pb-5 pt-8" data-face="near">
        <div className="flex flex-none flex-col">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <Clock now={now} px={px} />
            <span className="text-ink-2 text-body">
              {[dateText(now), weatherText(feed, true)].filter(Boolean).join(" · ")}
            </span>
          </div>
          <StatusLine voice={voice} />
        </div>
        {paneBox(right, "flex-1")}
        <div className="flex flex-none flex-col gap-1">
          <TalkBar voice={voice} sheetSide="bottom" />
          <PaneSwitch pane={shownPane} hasThread={hasThread} hint={hint} portrait onPane={setPane} />
        </div>
      </div>
    );
  } else {
    const wide = mode === "wide";
    face = (
      <div
        data-face="near"
        className={cn(
          "grid h-full gap-10 px-12",
          wide ? "py-12" : "py-6",
          clockOnRight ? (wide ? "grid-cols-[minmax(0,1fr)_24rem]" : "grid-cols-[minmax(0,1fr)_19rem]") : wide ? "grid-cols-[24rem_minmax(0,1fr)]" : "grid-cols-[19rem_minmax(0,1fr)]"
        )}
      >
        <div className={cn("flex min-h-0 min-w-0 flex-col", clockOnRight && "order-2")}>
          <Clock now={now} px={px} />
          <div className="mt-2 text-ink-2 text-d-row">
            {[dateText(now), weatherText(feed, true)].filter(Boolean).join(" · ")}
          </div>
          <div className="mt-1">
            <StatusLine voice={voice} />
          </div>
          <div className="mt-auto flex flex-col gap-1">
            <TalkBar voice={voice} sheetSide="right" />
            <PaneSwitch pane={shownPane} hasThread={hasThread} hint={hint} portrait={false} onPane={setPane} />
          </div>
        </div>
        {paneBox(right)}
      </div>
    );
  }

  return (
    <RowTapContext.Provider value={tapRow}>
      <div
        ref={rootRef}
        className={cn("fixed inset-0 select-none overflow-hidden font-sans", screenClass(nightHours))}
        data-night={nightHours || undefined}
        onClick={() => night && setWokeAt(Date.now())}
        onPointerDown={() => seen("near")}
        onTouchStart={(e) => {
          const thread = (e.target as Element).closest<HTMLElement>("[data-thread]");
          touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, scrolled: Boolean(thread && thread.scrollTop > 0) };
        }}
        onTouchEnd={(e) => {
          const start = touchStart.current;
          touchStart.current = null;
          if (!start || start.scrolled || start.y > h * 0.4) return;
          const dx = e.changedTouches[0].clientX - start.x;
          const dy = e.changedTouches[0].clientY - start.y;
          if (dy > 90 && Math.abs(dx) < 40) window.location.reload();
        }}
      >
        {glowing && <EdgeGlow phase={phase} />}
        <div className="absolute inset-0 transition-transform duration-[2000ms]" style={{ transform: `translate(${drift.x}px, ${drift.y}px)` }}>
          {face}
        </div>
      </div>
    </RowTapContext.Provider>
  );
}
