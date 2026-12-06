import { useEffect, useState, type ReactNode } from "react";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { startFresh, startSessionSync, useOpenChatTitle } from "@/features/chat/openSession";
import { useSystemSummary } from "@/features/homelab/useSystemSummary";
import { SettingsDialog } from "@/features/settings/SettingsPage";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useRunningCount } from "@/hooks/useRunningCount";
import { isTauri } from "@/lib/isTauri";
import { raiseKeyboardFromTap } from "@/lib/keyboardFromTap";
import { cn } from "@/lib/utils";
import { openPaletteFromTap, usePaletteStore } from "@/nav/paletteSources";
import { shownItem, useNavStore } from "@/store/navStore";
import { useUiStore } from "@/store/uiStore";
import { ActionSlotContext } from "./actionSlot";
import { CAPTURE_COVERED_CLASS, showsCapture } from "./captureButton";
import { CaptureSheet } from "./CaptureSheet";
import { CommandPalette } from "./CommandPalette";
import { DetailSlotContext } from "./detailSlot";
import { HubBottomBar } from "./HubBottomBar";
import { HubMoreSheet } from "./HubMoreSheet";
import { HubRail } from "./HubRail";
import { HubTitleRow } from "./HubTitleRow";
import { hasViewTabs } from "./hubMeta";
import { PhoneHeader } from "./PhoneHeader";
import { PinSheet } from "./PinSheet";
import { ViewStrip } from "./ViewStrip";
import { WindowBar } from "./WindowBar";

interface HubFrameProps {
  children: ReactNode;
  docked?: ReactNode;
}

const OVERLAY = '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';

function isTyping(target: EventTarget | null) {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

// iOS raises the keyboard only for a focus made inside the tap, so phone search goes through the
// proxy input; nothing is open behind it, so the body can host that input.
function phoneSearch() {
  openPaletteFromTap(document.body);
}

function desktopSearch() {
  usePaletteStore.getState().setOpen(true);
}

const FRESH_START = { label: "Fresh start", onClick: () => void startFresh() };

/** The six-hub shell: header, content, docked field and hub bar on phones; rail and page panel
 * with the title row on desktop (useIsMobile's PHONE_QUERY decides). */
export function HubFrame({ children, docked }: HubFrameProps) {
  const isMobile = useIsMobile();
  const settingsOpen = useUiStore((s) => s.settingsOpen);
  const setSettingsOpen = useUiStore((s) => s.setSettingsOpen);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [actionSlot, setActionSlot] = useState<HTMLElement | null>(null);
  const [captureOpen, setCaptureOpen] = useState(false);
  const inChat = useNavStore((s) => s.hub === "chat");
  const capture = useNavStore((s) => showsCapture(s.hub, s.view[s.hub], isMobile));
  // Chat docks its own composer inside the conversation pane, so it is never beside the list.
  const dock = inChat ? null : docked;

  useEffect(startSessionSync, []);

  // Escape closes the palette, then a sheet or panel, then the reader, and never changes the hub.
  // The palette and every Base UI dialog take their own Escape; a reader is all that is left here.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "/") {
        // Journal's own "/" focuses its search; an open dialog, menu or select keeps its keys.
        const nav = useNavStore.getState();
        const journal = nav.hub === "library" && nav.view.library === "journal";
        if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || journal || isTyping(e.target)) return;
        if (document.querySelector(OVERLAY)) return;
        e.preventDefault();
        usePaletteStore.getState().setOpen(true);
        return;
      }
      if (e.key !== "Escape" || isTyping(e.target) || document.querySelector('[role="dialog"]')) return;
      const nav = useNavStore.getState();
      // Chat's open session is the conversation on screen, not a sheet.
      if (nav.hub === "chat") return;
      const shown = shownItem(nav);
      if (shown) nav.closeItem(shown.kind);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const openSettings = () => setSettingsOpen(true);
  // The + hides while anything covers the page, so the body can host the proxy input, as for search.
  const phoneCapture = () => {
    raiseKeyboardFromTap(document.body);
    setCaptureOpen(true);
  };

  return (
    <div className="fixed inset-x-0 top-[var(--app-offset-top,0px)] flex h-[var(--app-height,100dvh)] flex-col overflow-hidden bg-bg pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] text-ink desk:bg-sidebar">
      {isTauri && <WindowBar />}
      <DetailSlotContext.Provider value={slot}>
        {isMobile ? (
          <PhoneFrame docked={dock} onSettings={openSettings} onCapture={capture ? phoneCapture : undefined}>
            {children}
          </PhoneFrame>
        ) : (
          <ActionSlotContext.Provider value={actionSlot}>
            <div ref={setSlot} className="flex min-h-0 flex-1">
              <HubRail onSettings={openSettings} />
              <main className="relative my-2 mr-2 flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-line bg-bg">
                <HubTitleRow
                  onSearch={desktopSearch}
                  onCapture={capture ? () => setCaptureOpen(true) : undefined}
                  action={inChat ? FRESH_START : undefined}
                  onActionSlot={setActionSlot}
                />
                {children}
                {dock}
              </main>
            </div>
          </ActionSlotContext.Provider>
        )}
      </DetailSlotContext.Provider>
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <CaptureSheet open={captureOpen} onOpenChange={setCaptureOpen} />
      <CommandPalette />
    </div>
  );
}

function PhoneFrame({
  children,
  docked,
  onSettings,
  onCapture,
}: HubFrameProps & { onSettings: () => void; onCapture?: () => void }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);
  const running = useRunningCount();
  const chatTitle = useOpenChatTitle();
  const system = useSystemSummary(moreOpen);
  const [main, setMain] = useState<HTMLElement | null>(null);
  const strip = useNavStore((s) => hasViewTabs(s.hub));

  return (
    <>
      <PhoneHeader onSearch={phoneSearch} chatTitle={chatTitle} chatAction={FRESH_START} />
      {/* The strip and the + overlay the page instead of taking a row, so hiding them never resizes
          the scroller; pages pad their ends by --view-strip-space and --capture-space to clear them. */}
      <main
        ref={setMain}
        className={cn(
          "relative flex min-h-0 flex-1 flex-col overflow-hidden",
          strip && "[--view-strip-space:var(--view-strip-h)]",
          onCapture && "[--capture-space:72px]"
        )}
      >
        {children}
        {onCapture && (
          <Button
            aria-label="Capture"
            onClick={onCapture}
            className={cn(
              "absolute right-4 bottom-[calc(var(--view-strip-space,0px)+16px)] z-(--z-bar) size-14 rounded-full p-0 shadow-floating [&_svg:not([class*='size-'])]:size-6",
              CAPTURE_COVERED_CLASS
            )}
          >
            <Plus aria-hidden="true" />
          </Button>
        )}
        <ViewStrip root={main} />
      </main>
      {docked}
      <HubBottomBar moreOpen={moreOpen} onMore={() => setMoreOpen(true)} onPinPicker={() => setPinOpen(true)} running={running} />
      <HubMoreSheet
        open={moreOpen}
        onOpenChange={setMoreOpen}
        onSearch={phoneSearch}
        onSettings={onSettings}
        onPin={() => setPinOpen(true)}
        summaries={{ agents: running > 0 ? `${running} running` : "Nothing running", system }}
      />
      <PinSheet open={pinOpen} onOpenChange={setPinOpen} />
    </>
  );
}
