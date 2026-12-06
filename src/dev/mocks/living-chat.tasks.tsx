import { useIsMobile } from "@/hooks/useIsMobile";
import { ask, ChatComposer, ChatMock, ChatShell, FLIGHT, SEARCH, say, TasksChip, TasksPanel, THIS_MORNING, Thread, VOICE_JOB, YESTERDAY, type Entry } from "./living/chat";
import { LINES } from "./living/data";

const ENTRIES: Entry[] = [
  ...YESTERDAY,
  ...THIS_MORNING,
  ask(LINES.choiceAsk),
  say(LINES.choiceAnswer),
  ask("Do the voice lag now."),
  say("Started. I'll post here when it has a pull request.", { blocks: [VOICE_JOB, { type: "text", content: "Started. I'll post here when it has a pull request." }] }),
  { kind: "task", tone: "warn", state: "Needs you", text: "Queue the balance test fix?", detail: LINES.pushed, time: "11:40 AM", actions: ["Approve", "Not now"] },
  { kind: "task", tone: "accent", state: "Running", text: "Fix the voice lag on the Display", detail: "Moved to editing voiceTiming.ts. Tests next.", time: "2:41 PM" },
  ...FLIGHT,
];

export default function Mock() {
  const phone = useIsMobile();
  return (
    <ChatMock title="Chat 2: Thread and a Tasks rail" about="Running jobs, questions and approvals sit beside the conversation, and each change posts into it. On a phone the rail is a chip that opens a sheet.">
      <ChatShell actions={[SEARCH]} composer={<ChatComposer />} aside={phone ? undefined : <TasksPanel />} phoneAbove={phone ? <TasksChip /> : undefined}>
        <Thread entries={ENTRIES} />
      </ChatShell>
    </ChatMock>
  );
}
