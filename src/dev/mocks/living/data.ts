import type { Chip, Item } from "@/features/display/items";

export const NOW = { clock: "2:47", date: "Thursday, December 3", weather: "4° and cloudy" };
export const NIGHT = { clock: "11:12", line: "Work at 8:30 AM tomorrow" };

export const LINES = {
  dayAsk: "What's my day look like?",
  dayAnswer:
    "Morning. Standup's at nine thirty and the dentist is at two. The electric bill is due tomorrow, and there's a pull request from last night waiting on you. I'd clear that before standup.",
  noteAsk: "Add a note to look into openWakeWord for the Pixel.",
  noteAnswer: "Done. It's under Display, next to your other wake-word notes.",
  pushed: "A balance test broke on your last push. It looks like a small fix. Want me to queue it?",
  choiceAsk: "Finance slice 3 tonight, or fix the voice lag?",
  choiceAskPartial: "Finance slice 3 tonight, or fix the",
  choiceAnswer:
    "I'd fix the voice lag. You'd use it every day, and slice 3 only matters once a month. Slice 3 does have a date on it, so I'd do it next.",
  choiceAnswerPartial: "I'd fix the voice lag. You'd use it every day, and slice 3 only",
  flightAsk: "When does Mom's flight land?",
  flightAnswer:
    "I don't know. I checked your calendar, your notes and your email, and there's no flight for her. Want me to text her?",
  howAsk: "How's it going?",
  howAnswer: "Good, thanks. I filed fourteen notes overnight and nothing broke. How are you doing?",
  roughAsk: "Rough day.",
  roughAnswer: "Sorry to hear that. Nothing here needs you tonight. Want me to hold everything until morning?",
  holdAsk: "Yes, hold it.",
  holdAnswer: "Done. I'll bring it back at seven.",
  mergeAsk: "Just merge it without the tests.",
  mergeAnswer:
    "I can. The test that's failing is the one that guards your balances, so I'd look first. Still want it merged?",
  thinking: "Checking the board and the finance tests",
};

export const CHIPS: Chip[] = [
  { key: "waiting", label: "1 waiting on you", tone: "attention" },
  { key: "mail", label: "20 unread", tone: "normal" },
  { key: "up", label: "21 services up", tone: "normal" },
];

export const NEXT_UP: Item[] = [
  { key: "q", when: "Question", title: "Queue the balance test fix?", tone: "attention" },
  { key: "dentist", when: "2:00 PM", title: "Dentist", meta: "1 hr", tone: "normal" },
  { key: "bill", when: "Fri", title: "Electric bill due", tone: "normal" },
  { key: "work", when: "Fri 8:30 AM", title: "Work, virtual", tone: "normal" },
  { key: "scout", when: "Fri 7 AM", title: "Daily scout", tone: "normal" },
];
