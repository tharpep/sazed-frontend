import { ChatComposer, ChatMock, ChatShell, CHOICE, SEARCH, THIS_MORNING, Thread, YESTERDAY, type Entry } from "./living/chat";
import { LINES } from "./living/data";

const ENTRIES: Entry[] = [
  ...YESTERDAY,
  ...THIS_MORNING,
  ...CHOICE,
  { kind: "away", label: "While you were away, 2 from Sazed" },
  { kind: "brief", title: "Finance checks failed", time: "11:40 AM", text: LINES.pushed, actions: ["Queue it", "Not now"] },
  {
    kind: "brief",
    title: "Done while you were away",
    time: "1:15 PM",
    text: "I filed fourteen notes and linked the calendar again. Nothing broke.",
    actions: ["Reply"],
  },
];

export default function Mock() {
  return (
    <ChatMock title="Chat 3: Stream with briefs" about="What Sazed starts arrives as short cards under a While you were away divider. Each clears at the end of the day unless you reply or pin it. The typing box has a mic.">
      <ChatShell actions={[SEARCH]} composer={<ChatComposer mic />}>
        <Thread entries={ENTRIES} />
      </ChatShell>
    </ChatMock>
  );
}
