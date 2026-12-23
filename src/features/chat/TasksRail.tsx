import { useCallback, useState, type ReactNode } from "react";
import { X } from "lucide-react";

import { COMMAND_POLL_MS, getCommand, jobCardId, type CommandSummary } from "@/api/command";
import { Chip, EmptyState, ListRow, ListSection, Note, SectionHead, toneDot, type Tone } from "@/components/system";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { openCardSheet } from "@/features/backlog/CardSheet";
import { openDispatch } from "@/features/home/homeNav";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useVisiblePoll } from "@/hooks/useVisiblePoll";
import { cn } from "@/lib/utils";
import { useChatStore } from "@/store/chatStore";
import { useNavStore } from "@/store/navStore";
import { WidgetRenderer } from "@/widgets/WidgetRenderer";

import { TWO_PANES, useMediaQuery } from "./chatLayout";
import { useChatLoading } from "./openSession";
import { pendingApproval, taskGroups, tasksLabel, type PendingApproval, type TaskRow, type TaskTarget } from "./tasks";

export interface Tasks {
  command: CommandSummary | null;
  error: boolean;
  reload: () => void;
}

/** The board's command view, polled while the page is visible, as Home polls it. */
export function useTasks(): Tasks {
  const [command, setCommand] = useState<CommandSummary | null>(null);
  const [error, setError] = useState(false);
  const reload = useCallback(() => {
    getCommand()
      .then((c) => {
        setCommand(c);
        setError(false);
      })
      .catch(() => setError(true));
  }, []);
  useVisiblePoll(reload, COMMAND_POLL_MS);
  return { command, error, reload };
}

/** The approval the open conversation waits on, while that conversation is the one on screen.
 * During a load the store still holds the previous conversation, so a "yes" would go there. */
function useRailApproval(): PendingApproval | null {
  const messages = useChatStore((s) => s.messages);
  const earlierCount = useChatStore((s) => s.earlierCount);
  const isStreaming = useChatStore((s) => s.isStreaming);
  const loading = useChatLoading();
  const twoPanes = useMediaQuery(TWO_PANES);
  const showing = useNavStore((s) => s.view.chat === "conversation") || twoPanes;
  const aboveDivider = messages.length <= earlierCount;
  return isStreaming || loading || !showing || aboveDivider ? null : pendingApproval(messages);
}

function open(target: TaskTarget) {
  if (target.kind === "job") openCardSheet({ id: jobCardId(target.jobId), kind: "job", job_id: target.jobId });
  else if (target.kind === "card") openCardSheet(target.card);
  else openDispatch(target.plan);
}

function Dot({ tone }: { tone: Tone }) {
  return (
    <i
      aria-hidden="true"
      className={cn("block size-2 rounded-full", toneDot[tone], tone === "accent" && "animate-pulse motion-reduce:animate-none")}
    />
  );
}

function Rows({ rows, tone, onOpen }: { rows: TaskRow[]; tone: Tone; onOpen: () => void }) {
  return (
    <ListSection>
      {rows.map((row) => {
        const target = row.target;
        return (
          <ListRow
            key={row.key}
            leading={<Dot tone={tone} />}
            title={<span className="[overflow-wrap:anywhere]">{row.title}</span>}
            detail={<span className="[overflow-wrap:anywhere]">{row.line}</span>}
            meta={row.meta}
            wrap
            onClick={
              target
                ? () => {
                    onOpen();
                    open(target);
                  }
                : undefined
            }
          />
        );
      })}
    </ListSection>
  );
}

function Group({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <SectionHead title={title} count={count} />
      {children}
    </section>
  );
}

/** What waits on Pryce, what runs and what failed; an approval the open conversation is
 * waiting on answers here through the same card and send as in the thread. */
export function TasksPanel({ tasks, onOpen = () => undefined }: { tasks: Tasks; onOpen?: () => void }) {
  const send = useChatStore((s) => s.send);
  const approval = useRailApproval();
  const groups = taskGroups(tasks.command);
  const waiting = groups.waiting.length + (approval ? 1 : 0);
  const empty = tasks.command && waiting + groups.running.length + groups.failed.length === 0;

  return (
    <div className="flex flex-col gap-5 p-4">
      {!tasks.command && !tasks.error && (
        <p role="status" className="text-meta text-muted-foreground">
          Loading tasks…
        </p>
      )}
      {tasks.error && (
        <Note tone="warn" lead="Tasks didn't load.">
          {tasks.command ? "These may be out of date; trying again." : "Trying again every few seconds."}
        </Note>
      )}
      {empty && (
        <EmptyState title="Nothing needs you, and nothing is running.">
          Approvals, questions and running jobs show here as they come in.
        </EmptyState>
      )}
      {waiting > 0 && (
        <Group title="Needs you" count={waiting}>
          {approval && (
            <div className="flex flex-col gap-1.5">
              <p className="px-0.5 text-meta text-muted-foreground">In this conversation</p>
              <WidgetRenderer key={approval.key} name="ConfirmCard" props={approval.props} onSend={send} />
            </div>
          )}
          {groups.waiting.length > 0 && <Rows rows={groups.waiting} tone="warn" onOpen={onOpen} />}
        </Group>
      )}
      {groups.running.length > 0 && (
        <Group title="Running" count={groups.running.length}>
          <Rows rows={groups.running} tone="accent" onOpen={onOpen} />
        </Group>
      )}
      {groups.failed.length > 0 && (
        <Group title="Failed" count={groups.failed.length}>
          <Rows rows={groups.failed} tone="err" onOpen={onOpen} />
        </Group>
      )}
    </div>
  );
}

/** Below the rail's width: a button over the composer that opens the rail as a sheet. */
export function TasksButton({ tasks }: { tasks: Tasks }) {
  const [openSheet, setOpenSheet] = useState(false);
  const isMobile = useIsMobile();
  const approvals = useRailApproval() ? 1 : 0;
  const groups = taskGroups(tasks.command);
  const urgent = approvals + groups.waiting.length + groups.failed.length > 0;
  return (
    <>
      <div className="flex flex-none justify-center border-t border-line px-4 pt-2">
        <Chip tone={urgent ? "warn" : "neutral"} onClick={() => setOpenSheet(true)}>
          {tasks.command ? tasksLabel(groups, approvals) : "Tasks"}
        </Chip>
      </div>
      <Sheet open={openSheet} onOpenChange={setOpenSheet}>
        <SheetContent
          side={isMobile ? "bottom" : "right"}
          showCloseButton={false}
          className={cn("gap-0 overflow-y-auto", isMobile && "max-h-[85dvh]")}
        >
          <SheetHeader className="flex-row items-start gap-2">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <SheetTitle>Tasks</SheetTitle>
              <SheetDescription>Work under way, and what waits on you.</SheetDescription>
            </div>
            <Button variant="ghost" size="icon" aria-label="Close" className="-mt-1 -mr-1 size-11 desk:size-8" onClick={() => setOpenSheet(false)}>
              <X aria-hidden="true" />
            </Button>
          </SheetHeader>
          <TasksPanel tasks={tasks} onOpen={() => setOpenSheet(false)} />
        </SheetContent>
      </Sheet>
    </>
  );
}
