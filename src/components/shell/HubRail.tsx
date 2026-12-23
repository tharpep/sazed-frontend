import { Fragment } from "react";
import { Settings, StickyNote } from "lucide-react";

import { useWaitingCount } from "@/hooks/useWaitingCount";
import { HUB_VIEWS } from "@/nav/hubViews";
import { useNavStore } from "@/store/navStore";
import { HUB_ICON, isNotes } from "./hubMeta";

interface HubRailProps {
  onSettings: () => void;
}

const item =
  "relative grid w-14 flex-none justify-items-center gap-0.5 rounded-lg pt-1.5 pb-1 text-caption leading-[14px] text-muted-foreground transition-colors hover:text-ink aria-[current=page]:bg-surface aria-[current=page]:text-ink dark:aria-[current=page]:bg-raised";

export function HubRail({ onSettings }: HubRailProps) {
  const hub = useNavStore((s) => s.hub);
  const view = useNavStore((s) => s.view[s.hub]);
  const go = useNavStore((s) => s.go);
  const waiting = useWaitingCount();
  const notesLit = isNotes(hub, view);

  const entries = HUB_VIEWS.map((h) => ({
    key: h.id as string,
    label: h.label as string,
    Icon: HUB_ICON[h.id],
    current: hub === h.id && !notesLit,
    onClick: () => go(h.id),
    badge: h.id === "home" && waiting > 0 ? waiting : 0,
  }));
  entries.push({
    key: "notes",
    label: "Notes",
    Icon: StickyNote,
    current: notesLit,
    onClick: () => go("library", "notes"),
    badge: 0,
  });

  return (
    <nav aria-label="Hubs" className="flex w-(--rail-w) flex-none flex-col items-center gap-0.5 py-2">
      <span className="mt-1 mb-2 grid size-[22px] place-items-center rounded-md bg-ink text-caption font-semibold text-bg" aria-hidden="true">
        S
      </span>
      {entries.map(({ key, label, Icon, current, onClick, badge }) => (
        <Fragment key={key}>
          {key === "notes" && <span className="my-1 h-px w-8 bg-line" aria-hidden="true" />}
          <button type="button" onClick={onClick} aria-current={current ? "page" : undefined} className={item}>
            <Icon className="size-[18px]" aria-hidden="true" />
            <span className="max-w-full truncate px-0.5">{label}</span>
            {badge > 0 && (
              <b className="absolute top-[3px] right-[7px] font-mono text-caption leading-[14px] font-medium text-warn">{badge}</b>
            )}
          </button>
        </Fragment>
      ))}
      <span className="flex-1" />
      <button type="button" onClick={onSettings} className={item}>
        <Settings className="size-[18px]" aria-hidden="true" />
        Settings
      </button>
    </nav>
  );
}
