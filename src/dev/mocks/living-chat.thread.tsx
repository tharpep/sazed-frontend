import { ChatComposer, ChatMock, ChatShell, CHOICE, FLIGHT, SEARCH, say, THIS_MORNING, Thread, YESTERDAY } from "./living/chat";
import { LINES } from "./living/data";

const ENTRIES = [
  ...YESTERDAY,
  ...THIS_MORNING,
  say(LINES.pushed, { started: "Sazed started this, 11:40 AM" }),
  ...CHOICE,
  ...FLIGHT,
];

export default function Mock() {
  return (
    <ChatMock title="Chat 1: One thread, no list" about="Chat opens straight on the one conversation, scrolled to now. Days divide it; there is no list and no New chat.">
      <ChatShell actions={[SEARCH]} composer={<ChatComposer />}>
        <Thread entries={ENTRIES} />
      </ChatShell>
    </ChatMock>
  );
}
