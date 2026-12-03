import type { ReactNode } from "react";
import { Ellipsis, LoaderCircle } from "lucide-react";

import { useLongPress } from "@/hooks/useLongPress";
import { useWaitingCount } from "@/hooks/useWaitingCount";
import { cn } from "@/lib/utils";
import { useNavStore } from "@/store/navStore";
import { useUiStore } from "@/store/uiStore";
import { HUB_ICON, MORE_HUBS, PHONE_BAR_HUBS, hubDef } from "./hubMeta";
import { currentSlot } from "./pinnedView";

interface HubBottomBarProps {
  moreOpen: boolean;
  onMore: () => void;
  onPinPicker: () => void;
  // From useRunningCount in the parent, which also feeds the More sheet; one poll serves both.
  running: number;
}

const slot =
  "grid min-h-14 min-w-0 content-center justify-items-center gap-0.5 text-caption whitespace-nowrap text-muted aria-[current=page]:font-medium aria-[current=page]:text-ink";
const pill =
  "relative grid h-[26px] w-12 place-items-center rounded-[13px] in-aria-[current=page]:bg-raised";
const label = "max-w-full truncate px-0.5";

function Badge({ children }: { children: ReactNode }) {
  return <b className="absolute -top-0.5 right-0.5 font-mono text-caption leading-none font-medium text-warn">{children}</b>;
}

/** The phone's hub bar: Home, Chat, Work, Apps, the pinned view and More. More takes the name of
 * an open Agents, System or Library hub; holding it picks the pinned view. */
export function HubBottomBar({ moreOpen, onMore, onPinPicker, running }: HubBottomBarProps) {
  const hub = useNavStore((s) => s.hub);
  const view = useNavStore((s) => s.view[s.hub]);
  const go = useNavStore((s) => s.go);
  const pin = useUiStore((s) => s.pin);
  const waiting = useWaitingCount();
  const press = useLongPress(onPinPicker);

  const lit = currentSlot(hub, view, pin);
  const outHub = (MORE_HUBS as readonly string[]).includes(lit) ? hub : null;
  const OutIcon = outHub ? HUB_ICON[outHub] : Ellipsis;
  const outLabel = outHub ? hubDef(outHub).label : "More";
  const spin = running > 0 && outHub !== "agents";

  const slots = PHONE_BAR_HUBS.map((id) => ({
    key: id as string,
    label: hubDef(id).label as string,
    Icon: HUB_ICON[id],
    current: lit === id,
    onClick: () => go(id),
    badge: id === "home" && waiting > 0 ? waiting : 0,
  }));
  if (pin) {
    slots.push({
      key: "pinned",
      label: pin.label,
      Icon: pin.icon,
      current: lit === "pinned",
      onClick: () => go(pin.hub, pin.view),
      badge: 0,
    });
  }

  return (
    <nav
      aria-label="Hubs"
      className={cn(
        "relative z-(--z-bar) grid flex-none border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] in-data-[keyboard=up]:hidden",
        pin ? "grid-cols-6" : "grid-cols-5"
      )}
    >
      {slots.map(({ key, label: text, Icon, current, onClick, badge }) => (
        <button key={key} type="button" onClick={onClick} aria-current={current ? "page" : undefined} className={slot}>
          <span className={pill}>
            <Icon className="size-5" aria-hidden="true" />
            {badge > 0 && <Badge>{badge}</Badge>}
          </span>
          <span className={label}>{text}</span>
        </button>
      ))}
      <button
        type="button"
        onClick={() => {
          if (!press.swallowClick()) onMore();
        }}
        {...press.handlers}
        aria-expanded={moreOpen}
        aria-label={`${outHub ? `${outLabel} is open. More` : "More"}${spin ? `, ${running} running` : ""}`}
        aria-current={outHub ? "page" : undefined}
        className={cn(slot, "touch-manipulation select-none [-webkit-touch-callout:none]")}
      >
        <span className={pill}>
          <OutIcon className="size-5" aria-hidden="true" />
          {outHub && <Ellipsis className="absolute -top-2.5 right-3 size-4 text-ink-2" aria-hidden="true" />}
          {spin && (
            <LoaderCircle className="absolute -top-1 left-0.5 size-2.5 text-ink-2 motion-safe:animate-spin" aria-hidden="true" />
          )}
        </span>
        <span className={label}>{outLabel}</span>
      </button>
    </nav>
  );
}
