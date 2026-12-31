import { ChevronLeft, Search, SquarePen } from "lucide-react";

import { backToChats } from "@/features/chat/openSession";
import { cn } from "@/lib/utils";
import { useNavStore } from "@/store/navStore";
import { hubDef, type ShellAction } from "./hubMeta";

interface PhoneHeaderProps {
  onSearch: () => void;
  chatTitle?: string;
  chatAction?: ShellAction;
}

const iconButton =
  "grid size-11 flex-none place-items-center rounded-[10px] text-ink-2 transition-colors hover:bg-raised hover:text-ink";

function dateLabel(d: Date) {
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

/** The phone's one 54px header row: the date on Home, the hub's name elsewhere, and Search. The
 * view tabs sit at the bottom, in ViewStrip. */
export function PhoneHeader({ onSearch, chatTitle, chatAction }: PhoneHeaderProps) {
  const hub = useNavStore((s) => s.hub);
  const view = useNavStore((s) => s.view[s.hub]);

  const search = (
    <button type="button" onClick={onSearch} aria-label="Search" className={iconButton}>
      <Search className="size-5" aria-hidden="true" />
    </button>
  );
  const row = "flex h-(--phone-head-h) flex-none items-center gap-0.5 border-b border-line bg-bg pr-1";
  const title = "min-w-0 flex-1 truncate text-title font-semibold text-ink";

  if (hub === "home") {
    return (
      <header className={cn(row, "pl-4")}>
        <span className="flex-1 text-meta text-ink-2">{dateLabel(new Date())}</span>
        {search}
      </header>
    );
  }

  if (hub === "chat") {
    if (view === "conversation") {
      return (
        <header className={cn(row, "pl-1")}>
          <button type="button" onClick={backToChats} aria-label="Back to chats" className={iconButton}>
            <ChevronLeft className="size-5" aria-hidden="true" />
          </button>
          <h1 className={title}>{chatTitle ?? "Conversation"}</h1>
          {search}
        </header>
      );
    }
    return (
      <header className={cn(row, "pl-4")}>
        <h1 className={title}>Chats</h1>
        {chatAction && (
          <button type="button" onClick={chatAction.onClick} aria-label={chatAction.label} className={iconButton}>
            <SquarePen className="size-5" aria-hidden="true" />
          </button>
        )}
        {search}
      </header>
    );
  }

  return (
    <header className={cn(row, "pl-4")}>
      <h1 className={title}>{hubDef(hub).label}</h1>
      {search}
    </header>
  );
}
