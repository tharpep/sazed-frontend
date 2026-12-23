import { useState } from "react";
import { Plus, Search, Settings } from "lucide-react";

import { HUB_ICON, hasViewTabs, hubDef } from "@/components/shell/hubMeta";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { HUB_VIEWS } from "@/nav/hubViews";
import { NEEDS_YOU } from "./data";
import { MockSheet } from "./MockSheet";
import { useMockNav, type Pinnable, type Variant } from "./model";
import { HomePage, ViewPage } from "./pages";
import { CaptureTarget } from "./PhoneShell";

const RAIL_ITEM_CLASS =
  "relative h-auto w-14 flex-none flex-col gap-0.5 rounded-lg px-0 pt-1.5 pb-1 text-caption leading-[14px] font-normal text-muted-foreground hover:bg-transparent hover:text-ink aria-[current=page]:bg-surface aria-[current=page]:text-ink dark:aria-[current=page]:bg-raised [&_svg:not([class*='size-'])]:size-[18px]";

const TAB_CLASS =
  "h-auto flex-none rounded-md px-2.5 py-1 text-meta font-normal text-ink-2 hover:bg-transparent hover:text-ink aria-selected:bg-raised aria-selected:text-ink";

function SearchField() {
  return (
    <Button
      variant="outline"
      aria-label="Search, Ctrl K"
      className="h-[30px] w-42 justify-start gap-2 rounded-lg pr-1.5 pl-2 text-meta font-normal text-muted-foreground hover:text-ink"
    >
      <Search aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate text-left">Search</span>
      <kbd className="rounded border border-line px-1 font-mono text-caption text-muted-foreground">Ctrl K</kbd>
    </Button>
  );
}

/** Today's desktop shell (rail and inset page panel), with what a variant adds there. */
export function DesktopShell({ variant, pin }: { variant: Variant; pin: Pinnable | null }) {
  const nav = useMockNav(null);
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const [capture, setCapture] = useState(false);
  const { hub, view } = nav;
  const def = hubDef(hub);
  const pinned = variant.pin ? pin : null;

  const captureButton = variant.capture && (
    <Button variant="outline" size="sm" className="h-[30px] gap-1.5 rounded-lg" onClick={() => setCapture(true)}>
      <Plus aria-hidden="true" />
      Capture
    </Button>
  );

  return (
    <div ref={setRoot} className="relative flex h-full min-h-0 bg-sidebar text-ink">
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
            <Button
              key={h.id}
              variant="ghost"
              aria-current={hub === h.id && !(pinned && pinned.hub === h.id && pinned.view === view) ? "page" : undefined}
              className={RAIL_ITEM_CLASS}
              onClick={() => nav.go(h.id)}
            >
              <Icon aria-hidden="true" />
              {h.label}
              {h.id === "home" && (
                <b className="absolute top-[3px] right-[7px] font-mono text-caption leading-[14px] font-medium text-warn">
                  {NEEDS_YOU.length}
                </b>
              )}
            </Button>
          );
        })}
        {pinned && (
          <>
            <span className="my-1 h-px w-8 bg-line" aria-hidden="true" />
            <Button
              variant="ghost"
              aria-current={hub === pinned.hub && view === pinned.view ? "page" : undefined}
              className={RAIL_ITEM_CLASS}
              onClick={() => nav.go(pinned.hub, pinned.view)}
            >
              <pinned.icon aria-hidden="true" />
              {pinned.label}
            </Button>
          </>
        )}
        <span className="flex-1" />
        <Button variant="ghost" className={RAIL_ITEM_CLASS}>
          <Settings aria-hidden="true" />
          Settings
        </Button>
      </nav>
      <main className="relative my-2 mr-2 flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-line bg-bg">
        {hub === "home" ? (
          <div className="absolute top-2.5 right-3 z-10 flex items-center gap-2">
            {captureButton}
            <SearchField />
          </div>
        ) : (
          <header className="flex h-(--title-h) min-w-0 flex-none items-center gap-3 border-b border-line pr-3 pl-6">
            <h1 className="text-title font-semibold whitespace-nowrap text-ink">{def.label}</h1>
            {hasViewTabs(hub) && (
              <div
                role="tablist"
                aria-label={`${def.label} views`}
                className="flex min-w-0 gap-0.5 overflow-x-auto rounded-lg border border-line bg-surface p-0.5 [scrollbar-width:none]"
              >
                {def.views.map((v) => (
                  <Button
                    key={v.id}
                    variant="ghost"
                    role="tab"
                    aria-selected={v.id === view}
                    className={TAB_CLASS}
                    onClick={() => nav.go(hub, v.id)}
                  >
                    {v.label}
                  </Button>
                ))}
              </div>
            )}
            <span className="flex-1" />
            {captureButton}
            <SearchField />
          </header>
        )}
        <div key={`${hub}.${view}`} className="min-h-0 flex-1 overflow-y-auto">
          <div className={cn("flex w-full max-w-5xl flex-col gap-5 px-8 pb-8", hub === "home" ? "pt-14" : "pt-7")}>
            {hub === "home" ? (
              <HomePage wide />
            ) : (
              <ViewPage hub={hub} view={view} label={def.views.find((v) => v.id === view)?.label ?? def.label} />
            )}
          </div>
        </div>
      </main>
      <MockSheet open={capture} onOpenChange={setCapture} title="Capture" container={root}>
        <div className="flex flex-col gap-3 px-1.5 pt-1 pb-1">
          <Textarea placeholder="A note, a task or a question for Sazed" className="min-h-24" />
          <CaptureTarget />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCapture(false)}>
              Cancel
            </Button>
            <Button onClick={() => setCapture(false)}>Save</Button>
          </div>
        </div>
      </MockSheet>
    </div>
  );
}
