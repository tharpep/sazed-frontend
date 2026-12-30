import { useState } from "react";

import { CaptureSheet } from "@/components/shell/CaptureSheet";
import { Button } from "@/components/ui/button";
import { CardSheet } from "@/features/backlog/CardSheet";
import { JobSheet } from "@/features/jobs/JobSheet";
import { requestNote } from "@/features/notes/noteRequest";
import { BackPanel } from "@/features/returns/BackPanel";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useChatStore } from "@/store/chatStore";
import { useUiStore } from "@/store/uiStore";

import { AgentStepsSheet } from "./AgentSteps";
import { AskField } from "./AskField";
import { askFromHome, goTo } from "./homeNav";
import { MorningLines } from "./MorningLines";
import { MorningPanel } from "./MorningPanel";
import { localDay } from "./swaps";
import { goAway, type Open, type Panel } from "./targets";
import { useMorning } from "./useMorning";

function DesktopHead({ now }: { now: Date }) {
  const togglePrivate = useUiStore((s) => s.togglePrivate);
  const isStreaming = useChatStore((s) => s.isStreaming);
  const stopReply = useChatStore((s) => s.stop);
  return (
    <header className="flex flex-none items-center gap-4 border-b border-line py-2 pr-[19rem] pl-8">
      <Button
        variant="ghost"
        onClick={togglePrivate}
        className="h-auto flex-none cursor-text rounded-none px-0 text-title font-medium text-ink hover:bg-transparent"
      >
        {now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
      </Button>
      <div className="ml-auto w-[360px] min-w-0 shrink">
        <AskField onSend={askFromHome} isStreaming={isStreaming} onStop={stopReply} />
      </div>
    </header>
  );
}

export function HomePage() {
  const isMobile = useIsMobile();
  const morning = useMorning();
  const [panel, setPanel] = useState<{ panel: Panel; open: boolean } | null>(null);
  const [openJob, setOpenJob] = useState<string | null>(null);
  const [openAgent, setOpenAgent] = useState<{ session: string; agent: string | null } | null>(null);
  const [captureOpen, setCaptureOpen] = useState(false);
  const close = () => setPanel((p) => p && { ...p, open: false });

  const open: Open = (target) => {
    switch (target.kind) {
      case "priority":
      case "waiting":
      case "down":
      case "missed":
      case "dated":
      case "back":
      case "stale":
        morning.record.clearNote();
        setPanel({ panel: target, open: true });
        return;
    }
    close();
    if (target.kind === "job") setOpenJob(target.id);
    else if (target.kind === "newNote") setCaptureOpen(true);
    else if (target.kind !== "session") goAway(target);
    else if (target.session.card) goAway({ kind: "card", card: { id: target.session.card.id, kind: "item", job_id: null } });
    else setOpenAgent({ session: target.session.session_id, agent: null });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {!isMobile && <DesktopHead now={morning.now} />}
      <MorningLines morning={morning} onOpen={open} />
      <MorningPanel morning={morning} panel={panel?.panel.kind === "back" ? null : panel} onOpen={open} onClose={close} />
      <BackPanel
        state={morning.back}
        today={localDay(morning.now)}
        open={panel?.panel.kind === "back" && panel.open}
        onClose={close}
        onOpenNote={requestNote}
        onAll={() => goTo({ hub: "library", view: "returns" })}
      />
      <JobSheet jobId={openJob} onClose={() => setOpenJob(null)} onChanged={morning.refresh} onOpenJob={setOpenJob} />
      <CardSheet
        view="home:home"
        cards={[...morning.plansToApprove, ...(morning.cards ?? [])]}
        sessions={morning.sessions}
        onChanged={() => void morning.load()}
      />
      <AgentStepsSheet open={openAgent} onClose={() => setOpenAgent(null)} />
      <CaptureSheet open={captureOpen} onOpenChange={setCaptureOpen} />
    </div>
  );
}
