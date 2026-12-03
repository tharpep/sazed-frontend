import { useEffect, useState } from "react";
import { ChevronLeft } from "lucide-react";
import { create } from "zustand";

import { CardSheet } from "@/features/backlog/CardSheet";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useChatStore } from "@/store/chatStore";
import { cn } from "@/lib/utils";
import { useNavStore } from "@/store/navStore";
import { Composer } from "./Composer";
import { ConversationList, useConversationList } from "./ConversationList";
import { NEW_CHAT_DRAFT } from "./draftStore";
import { MessageList } from "./MessageList";
import { backToChats, openSession, useChatLoading, useOpenChatTitle } from "./openSession";
import { TasksButton, TasksPanel, useTasks } from "./TasksRail";

const TWO_PANES = "(min-width: 900px)";
// Narrower, the rail would squeeze the conversation beside the list; the Tasks button takes over.
const TASKS_RAIL = "(min-width: 1200px)";

function useWidth(query: string) {
  const [wide, setWide] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = () => setWide(mql.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [query]);
  return wide;
}

// The page remounts on every view switch, so the search lives outside it: Back from a
// conversation returns to the same filtered list.
const useListQuery = create<{ query: string; setQuery: (query: string) => void }>((set) => ({
  query: "",
  setQuery: (query) => set({ query }),
}));

/** The hub shell's Chat: the list, or the open conversation with its composer; both side by side
 * from 900px, with the Tasks rail beside them from 1200px. */
export function ChatHub() {
  const view = useNavStore((s) => s.view.chat);
  const openId = useNavStore((s) => s.open["chat:conversation"]?.id ?? null);
  const { query, setQuery } = useListQuery();
  // Loads on every mount, the conversation view too, so the shell can name the open conversation.
  const data = useConversationList(true, query);
  const isMobile = useIsMobile();
  const wide = useWidth(TWO_PANES);
  const rail = useWidth(TASKS_RAIL) && !isMobile;
  const tasks = useTasks();
  const title = useOpenChatTitle();
  const loading = useChatLoading();

  const list = (
    <ConversationList data={data} query={query} onQuery={setQuery} activeId={openId} onSelect={openSession} />
  );

  const conversation = (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      {/* Phones go back from the header; between 640 and 900 the title row has no Back. */}
      {!isMobile && !wide && (
        <div className="flex h-11 flex-none items-center gap-1 border-b border-line pr-3 pl-1">
          <button
            type="button"
            onClick={backToChats}
            className="flex h-11 flex-none items-center gap-1 rounded-md px-2 text-meta text-ink-2 transition-colors hover:text-ink"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
            Chats
          </button>
          <span className="min-w-0 truncate text-meta text-ink">{title}</span>
        </div>
      )}
      {loading ? (
        <p role="status" className="grid flex-1 place-items-center p-6 text-meta text-muted">
          Loading conversation…
        </p>
      ) : (
        <MessageList />
      )}
      {!rail && <TasksButton tasks={tasks} />}
      <ChatComposer loading={loading} draftKey={openId ?? NEW_CHAT_DRAFT} />
    </div>
  );

  const sheet = (
    <CardSheet view={`chat:${view}`} cards={tasks.command?.plans_to_approve ?? null} sessions={tasks.command?.sessions} onChanged={tasks.reload} />
  );

  if (!wide)
    return (
      <>
        {view === "conversation" ? conversation : <div className="flex min-h-0 flex-1 flex-col">{list}</div>}
        {sheet}
      </>
    );

  return (
    <div className={cn("grid min-h-0 flex-1", rail ? "grid-cols-[232px_minmax(0,1fr)_22rem]" : "grid-cols-[232px_minmax(0,1fr)]")}>
      <div className="flex min-h-0 flex-col border-r border-line">{list}</div>
      {view === "conversation" ? (
        conversation
      ) : (
        <p className="grid place-items-center p-6 text-meta text-muted">Pick a conversation, or start a new one.</p>
      )}
      {rail && (
        <aside aria-label="Tasks" className="min-h-0 overflow-y-auto border-l border-line">
          <TasksPanel tasks={tasks} />
        </aside>
      )}
      {sheet}
    </div>
  );
}

// Until the named conversation's transcript lands, a send would go to the one still in the store.
function ChatComposer({ loading, draftKey }: { loading: boolean; draftKey: string }) {
  const send = useChatStore((s) => s.send);
  const stop = useChatStore((s) => s.stop);
  const isStreaming = useChatStore((s) => s.isStreaming);
  return (
    <Composer
      variant="docked"
      onSend={send}
      disabled={isStreaming || loading}
      isStreaming={isStreaming}
      onStop={stop}
      placeholder={loading ? "Loading conversation…" : undefined}
      draftKey={draftKey}
    />
  );
}
