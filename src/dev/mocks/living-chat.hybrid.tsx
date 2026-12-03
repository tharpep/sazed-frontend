import { useState } from "react";

import { useIsMobile } from "@/hooks/useIsMobile";
import {
  ARCHIVE_ACTION,
  ArchiveSheet,
  ask,
  ChatComposer,
  ChatMock,
  ChatShell,
  SEARCH,
  say,
  TasksChip,
  TasksPanel,
  THIS_MORNING,
  Thread,
  VOICE_JOB,
  YESTERDAY,
  type Entry,
} from "./living/chat";
import { LINES } from "./living/data";

const ENTRIES: Entry[] = [
  { kind: "archive" },
  ...YESTERDAY,
  ...THIS_MORNING,
  ask(LINES.choiceAsk, { spoken: "Said at the Display, 8:10 AM" }),
  say(LINES.choiceAnswer, { spoken: "Spoken at the Display" }),
  ask("Do the voice lag now.", { spoken: "Said at the Display, 8:11 AM" }),
  say("Started. I'll post here when it has a pull request.", { blocks: [VOICE_JOB, { type: "text", content: "Started. I'll post here when it has a pull request." }] }),
  { kind: "away", label: "While you were away, 2 from Sazed" },
  { kind: "brief", title: "Finance checks failed", time: "11:40 AM", text: LINES.pushed, actions: ["Queue it", "Not now"] },
  { kind: "task", tone: "accent", state: "Running", text: "Fix the voice lag on the Display", detail: "Moved to editing voiceTiming.ts. Tests next.", time: "2:41 PM" },
];

export default function Mock() {
  const phone = useIsMobile();
  const [archive, setArchive] = useState(false);
  return (
    <ChatMock title="Chat 4: Hybrid" about="One thread with spoken turns marked, the Tasks rail, briefs under While you were away, a mic in the typing box, and old sessions as a read-only archive.">
      <ChatShell
        actions={[SEARCH, ARCHIVE_ACTION(() => setArchive(true))]}
        composer={<ChatComposer mic />}
        aside={phone ? undefined : <TasksPanel />}
        phoneAbove={phone ? <TasksChip /> : undefined}
      >
        <Thread entries={ENTRIES} onArchive={() => setArchive(true)} />
      </ChatShell>
      <ArchiveSheet open={archive} onOpenChange={setArchive} />
    </ChatMock>
  );
}
