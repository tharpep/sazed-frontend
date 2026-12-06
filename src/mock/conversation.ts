import { MOCK_CONVERSATION_KEY, type CurrentConversation, type RawMessage } from "@/api/conversations";

const STRETCH_ID = "mock-stretch-1";

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

const MESSAGES: RawMessage[] = [
  { role: "user", content: "What's on my calendar this afternoon?", timestamp: minutesAgo(190) },
  { role: "assistant", content: [{ type: "text", text: "A dentist appointment at 3 and nothing after." }], timestamp: minutesAgo(189) },
  { role: "user", content: "Remind me to leave at 2:30.", timestamp: minutesAgo(188) },
  { role: "assistant", content: [{ type: "text", text: "Done. You'll get a nudge at 2:30." }], timestamp: minutesAgo(187) },
];

const stretchOpen = () => localStorage.getItem(MOCK_CONVERSATION_KEY) === "open";

export function mockCurrentConversation(): CurrentConversation {
  return { session_id: STRETCH_ID, open: stretchOpen(), started_at: minutesAgo(190), messages: MESSAGES };
}

export function mockFreshStart(): void {
  localStorage.setItem(MOCK_CONVERSATION_KEY, "closed");
}
