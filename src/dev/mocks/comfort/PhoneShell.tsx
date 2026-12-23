import { useRef, useState, type ReactNode, type UIEvent } from "react";
import { Ellipsis, Plus, Search, Settings } from "lucide-react";

import { HUB_ICON, hasViewTabs, hubDef, shortLabel } from "@/components/shell/hubMeta";
import { Segmented } from "@/components/system";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { HubId } from "@/nav/hubViews";
import { NEEDS_YOU } from "./data";
import { MockSheet, SheetRow } from "./MockSheet";
import { PINNABLE, useLongPress, useMockNav, type Pinnable, type Variant } from "./model";
import { HomePage, ViewPage } from "./pages";
import { THEME_IDS, themeLabel, type ThemeId } from "./themes";

interface PhoneShellProps {
  variant: Variant;
  theme: ThemeId;
  onTheme: (theme: ThemeId) => void;
  pin: Pinnable | null;
  onPin: (key: string) => void;
  at: string | null;
}

const PHONE_BAR_HUBS = ["home", "chat", "work", "apps"] as const satisfies readonly HubId[];
const MORE_HUBS = ["agents", "system", "library"] as const satisfies readonly HubId[];

type SheetId = "more" | "views" | "pin" | "search" | "capture" | null;

const ICON_BUTTON_CLASS =
  "size-11 flex-none rounded-[10px] p-0 text-ink-2 hover:bg-raised hover:text-ink [&_svg:not([class*='size-'])]:size-5";

const SLOT_CLASS =
  "h-auto min-h-14 min-w-0 flex-col content-center gap-0.5 rounded-none px-0 text-caption font-normal whitespace-nowrap text-muted-foreground touch-manipulation [-webkit-touch-callout:none] hover:bg-transparent hover:text-ink aria-[current=page]:font-medium aria-[current=page]:text-ink";

const PILL_CLASS =
  "relative grid h-[26px] w-12 place-items-center rounded-[13px] in-aria-[current=page]:bg-raised [&_svg]:size-5";

const TAB_CLASS =
  "relative h-auto min-h-11 flex-none rounded-none px-2.5 text-body font-normal whitespace-nowrap text-ink-2 hover:bg-transparent aria-selected:font-medium aria-selected:text-ink aria-selected:after:absolute aria-selected:after:inset-x-2.5 aria-selected:after:-bottom-1 aria-selected:after:h-0.5 aria-selected:after:rounded-[1px] aria-selected:after:bg-ink";

const STRIP_CLASS =
  "w-full rounded-full p-1 [&>button]:min-w-0 [&>button]:flex-1 [&>button]:rounded-full [&>button]:px-1.5 [&>button]:whitespace-nowrap";

function dateLabel(d: Date) {
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

/** Hides the bottom view strip while the page scrolls down and brings it back on the way up. */
function useHideOnScroll() {
  const [hidden, setHidden] = useState(false);
  const last = useRef(0);
  return {
    hidden,
    onScroll: (e: UIEvent<HTMLElement>) => {
      const y = e.currentTarget.scrollTop;
      const delta = y - last.current;
      if (Math.abs(delta) < 6) return;
      setHidden(delta > 0 && y > 48);
      last.current = y;
    },
    reset: () => {
      setHidden(false);
      last.current = 0;
    },
  };
}

interface BarSlotProps {
  icon: ReactNode;
  label: string;
  current: boolean;
  ariaLabel?: string;
  onTap: () => void;
  onHold?: () => void;
}

function BarSlot({ icon, label, current, ariaLabel, onTap, onHold }: BarSlotProps) {
  const press = useLongPress(onHold);
  return (
    <Button
      variant="ghost"
      aria-current={current ? "page" : undefined}
      aria-label={ariaLabel}
      className={SLOT_CLASS}
      onClick={() => {
        if (!press.swallowClick()) onTap();
      }}
      {...press.handlers}
    >
      <span className={PILL_CLASS}>{icon}</span>
      {label}
    </Button>
  );
}

/** The phone shell in one of three variants: header, page, optional view strip, hub bar, sheets. */
export function PhoneShell({ variant, theme, onTheme, pin, onPin, at }: PhoneShellProps) {
  const nav = useMockNav(at);
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const [sheet, setSheet] = useState<SheetId>(null);
  const [viewsHub, setViewsHub] = useState<HubId>("work");
  const strip = useHideOnScroll();

  const { hub, view } = nav;
  const def = hubDef(hub);
  const tabs = hasViewTabs(hub);
  const pinned = variant.pin ? pin : null;
  const onPinned = pinned !== null && hub === pinned.hub && view === pinned.view;
  const viewLabel = def.views.find((v) => v.id === view)?.label ?? def.label;

  function go(next: HubId, nextView?: string) {
    nav.go(next, nextView);
    strip.reset();
    setSheet(null);
  }

  function openViews(id: HubId) {
    if (!hasViewTabs(id)) return;
    setViewsHub(id);
    setSheet("views");
  }

  const close = (open: boolean) => !open && setSheet(null);
  const searchButton = (
    <Button variant="ghost" aria-label="Search" className={ICON_BUTTON_CLASS} onClick={() => setSheet("search")}>
      <Search aria-hidden="true" />
    </Button>
  );

  const header =
    variant.views === "top" ? (
      <header className="flex h-(--phone-head-h) flex-none items-center gap-0.5 border-b border-line bg-bg pr-1 pl-1">
        {hub === "home" ? (
          <>
            <span className="flex-1 pl-3 text-meta text-ink-2">{dateLabel(new Date())}</span>
            {searchButton}
            <Button variant="ghost" aria-label="Settings" className={ICON_BUTTON_CLASS}>
              <Settings aria-hidden="true" />
            </Button>
          </>
        ) : tabs ? (
          <>
            <div
              role="tablist"
              aria-label={`${def.label} views`}
              className="flex min-w-0 flex-1 items-center gap-0.5 self-stretch overflow-x-auto overflow-y-hidden [scrollbar-width:none]"
            >
              {def.views.map((v) => (
                <Button
                  key={v.id}
                  variant="ghost"
                  role="tab"
                  aria-selected={v.id === view}
                  className={TAB_CLASS}
                  onClick={() => go(hub, v.id)}
                >
                  {shortLabel(hub, v)}
                </Button>
              ))}
            </div>
            {searchButton}
          </>
        ) : (
          <>
            <h1 className="min-w-0 flex-1 truncate pl-3 text-title font-semibold">{hub === "chat" ? "Chats" : def.label}</h1>
            {searchButton}
          </>
        )}
      </header>
    ) : (
      <header className="flex h-11 flex-none items-center gap-2 border-b border-line bg-bg pr-1 pl-4">
        <h1 className="min-w-0 flex-1 truncate text-title font-semibold">
          {hub === "home" ? "Home" : hub === "chat" ? "Chats" : def.label}
        </h1>
        {hub === "home" && <span className="text-meta text-muted-foreground">{dateLabel(new Date())}</span>}
        {!variant.searchInBar && searchButton}
      </header>
    );

  const page = hub === "home" ? <HomePage /> : <ViewPage hub={hub} view={view} label={tabs ? viewLabel : def.label} />;

  const showStrip = variant.views === "bottom" && tabs;
  const bottomStrip = showStrip && (
    <div
      className="grid flex-none transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none"
      style={{ gridTemplateRows: strip.hidden ? "0fr" : "1fr" }}
    >
      <div className="min-h-0 overflow-hidden">
        <div className="bg-bg px-3 pt-1 pb-2">
          <Segmented
            label={`${def.label} views`}
            value={view}
            onChange={(v) => go(hub, v)}
            options={def.views.map((v) => ({ value: v.id as string, label: shortLabel(hub, v) }))}
            className={STRIP_CLASS}
          />
        </div>
      </div>
    </div>
  );

  const outHub = (MORE_HUBS as readonly string[]).includes(hub) && !onPinned ? hub : null;
  const OutIcon = outHub ? HUB_ICON[outHub] : Ellipsis;
  const slotCount = PHONE_BAR_HUBS.length + 1 + (pinned ? 1 : 0);

  const bar = (
    <nav
      aria-label="Hubs"
      className="relative z-(--z-bar) flex flex-none items-center gap-1 border-t border-line bg-surface pr-[max(0.5rem,env(safe-area-inset-right))] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid min-w-0 flex-1" style={{ gridTemplateColumns: `repeat(${slotCount}, minmax(0, 1fr))` }}>
        {PHONE_BAR_HUBS.map((id) => {
          const Icon = HUB_ICON[id];
          const current = hub === id;
          return (
            <BarSlot
              key={id}
              label={hubDef(id).label}
              current={current}
              icon={
                <>
                  <Icon aria-hidden="true" />
                  {id === "home" && (
                    <b className="absolute -top-0.5 right-0.5 font-mono text-caption leading-none font-medium text-warn">
                      {NEEDS_YOU.length}
                    </b>
                  )}
                </>
              }
              onTap={() => (variant.holdMenus && current ? openViews(id) : go(id))}
              onHold={variant.holdMenus && hasViewTabs(id) ? () => openViews(id) : undefined}
            />
          );
        })}
        {pinned && (
          <BarSlot
            label={pinned.label}
            current={onPinned}
            icon={<pinned.icon aria-hidden="true" />}
            onTap={() => go(pinned.hub, pinned.view)}
          />
        )}
        <BarSlot
          label={outHub ? hubDef(outHub).label : "More"}
          ariaLabel={outHub ? `${hubDef(outHub).label} is open. More` : "More"}
          current={outHub !== null}
          icon={
            <>
              <OutIcon aria-hidden="true" />
              {outHub && <Ellipsis className="absolute -top-2.5 right-3 size-4! text-ink-2" aria-hidden="true" />}
            </>
          }
          onTap={() => setSheet("more")}
          onHold={variant.pin ? () => setSheet("pin") : undefined}
        />
      </div>
      {variant.searchInBar && (
        <Button
          variant="outline"
          aria-label="Search"
          className="size-12 flex-none rounded-full p-0 text-ink-2 [&_svg:not([class*='size-'])]:size-5"
          onClick={() => setSheet("search")}
        >
          <Search aria-hidden="true" />
        </Button>
      )}
    </nav>
  );

  const sheetHub = hubDef(viewsHub);

  return (
    <div
      ref={setRoot}
      className="relative flex h-dvh flex-col overflow-hidden bg-bg pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] text-ink"
    >
      {header}
      <main className="relative flex min-h-0 flex-1 flex-col">
        <div key={`${hub}.${view}`} onScroll={strip.onScroll} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className={cn("flex flex-col gap-4 px-4 pt-4", variant.capture ? "pb-24" : "pb-6")}>{page}</div>
        </div>
        {variant.capture && (
          <Button
            aria-label="Capture"
            className="absolute right-4 bottom-4 size-14 rounded-full p-0 shadow-floating [&_svg:not([class*='size-'])]:size-6"
            onClick={() => setSheet("capture")}
          >
            <Plus aria-hidden="true" />
          </Button>
        )}
      </main>
      {bottomStrip}
      {bar}

      <MockSheet open={sheet === "more"} onOpenChange={close} title="More" container={root}>
        {MORE_HUBS.map((id) => {
          const Icon = HUB_ICON[id];
          const d = hubDef(id);
          return (
            <div key={id}>
              <SheetRow icon={<Icon aria-hidden="true" />} title={d.label} current={hub === id} onClick={() => go(id)} />
              <div className="flex flex-wrap gap-1.5 pt-0.5 pr-1.5 pb-2.5 pl-11">
                {d.views.map((v) => (
                  <Button
                    key={v.id}
                    variant="outline"
                    aria-current={hub === id && view === v.id ? "true" : undefined}
                    className="h-auto min-h-11 rounded-[9px] px-3 text-meta font-normal text-ink-2 aria-[current=true]:border-ink-2 aria-[current=true]:font-medium aria-[current=true]:text-ink"
                    onClick={() => go(id, v.id)}
                  >
                    {shortLabel(id, v)}
                  </Button>
                ))}
              </div>
            </div>
          );
        })}
        <div className="my-1 h-px bg-line" />
        <SheetRow icon={<Settings aria-hidden="true" />} title="Settings" hint="Theme, connection and old sessions" onClick={() => setSheet(null)} />
        {!variant.searchInBar && (
          <SheetRow icon={<Search aria-hidden="true" />} title="Search" hint="Every hub, view, app and item" onClick={() => setSheet("search")} />
        )}
        <div className="my-1 h-px bg-line" />
        <div className="flex flex-col gap-2 px-1.5 pt-1 pb-1">
          <span className="text-meta text-muted-foreground">Mockup theme</span>
          <Segmented
            label="Mockup theme"
            value={theme}
            onChange={onTheme}
            options={THEME_IDS.map((t) => ({ value: t, label: themeLabel(t, true) }))}
            className="w-full [&>button]:flex-1"
          />
          <p className="text-caption text-muted-foreground">{variant.gestures}</p>
        </div>
      </MockSheet>

      <MockSheet open={sheet === "views"} onOpenChange={close} title={sheetHub.label} container={root}>
        {sheetHub.views.map((v) => (
          <SheetRow
            key={v.id}
            title={v.label}
            current={hub === viewsHub && view === v.id}
            onClick={() => go(viewsHub, v.id)}
          />
        ))}
      </MockSheet>

      <MockSheet open={sheet === "pin"} onOpenChange={close} title="Pin to bar" container={root}>
        <p className="px-1.5 pb-1 text-meta text-ink-2">The pinned view gets its own slot in the bar, one tap away.</p>
        {PINNABLE.map((p) => (
          <SheetRow
            key={p.key}
            icon={<p.icon aria-hidden="true" />}
            title={p.label}
            hint={hubDef(p.hub).label}
            current={pin?.key === p.key}
            onClick={() => {
              onPin(p.key);
              setSheet(null);
            }}
          />
        ))}
        <SheetRow
          title="Nothing pinned"
          current={pin === null}
          onClick={() => {
            onPin("none");
            setSheet(null);
          }}
        />
      </MockSheet>

      <MockSheet open={sheet === "search"} onOpenChange={close} title="Search" container={root}>
        <div className="px-1.5 pt-1 pb-2">
          <Input placeholder="Search hubs, views and items" className="h-11" />
        </div>
        <span className="px-1.5 text-meta text-muted-foreground">Recent</span>
        <SheetRow title="Notes app" hint="Project" onClick={() => go("work", "projects")} />
        <SheetRow title="Groceries" hint="Note" onClick={() => go("library", "notes")} />
        <SheetRow title="Homelab" hint="System" onClick={() => go("system", "homelab")} />
      </MockSheet>

      <MockSheet open={sheet === "capture"} onOpenChange={close} title="Capture" container={root}>
        <div className="flex flex-col gap-3 px-1.5 pt-1 pb-1">
          <Textarea placeholder="A note, a task or a question for Sazed" className="min-h-24" />
          <CaptureTarget />
          <div className="flex justify-end gap-2">
            <Button variant="outline" className="h-11 px-4" onClick={() => setSheet(null)}>
              Cancel
            </Button>
            <Button className="h-11 px-4" onClick={() => setSheet(null)}>
              Save
            </Button>
          </div>
        </div>
      </MockSheet>
    </div>
  );
}

const CAPTURE_TARGETS = [
  { value: "note", label: "Note" },
  { value: "task", label: "Task" },
  { value: "ask", label: "Ask Sazed" },
];

/** Where a capture goes; the mock only remembers the choice. */
export function CaptureTarget() {
  const [target, setTarget] = useState("note");
  return (
    <Segmented
      label="Capture as"
      value={target}
      onChange={setTarget}
      options={CAPTURE_TARGETS}
      className="w-full [&>button]:flex-1"
    />
  );
}
