import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import { useSearchParams } from "react-router-dom";

import { HubFrame } from "@/components/shell/HubFrame";
import { ChatSteps } from "@/features/chat/ChatSteps";
import { fromChat } from "@/features/steps/model";
import { useNavStore } from "@/store/navStore";

import { CHAT_PLAY, SETS, turnsFor, type DataSet, type Turn } from "./data";

const PLAY_EVERY_MS = 1100;

function Stage({ set, play }: { set: DataSet; play: boolean }) {
  const [turns, setTurns] = useState(() => turnsFor(set));
  useEffect(() => {
    if (!play) return;
    const whole = turnsFor("real")[0];
    const frames: Turn[] = CHAT_PLAY.map((_, i) => ({
      ...whole,
      answer: null,
      seconds: null,
      steps: fromChat(CHAT_PLAY.slice(0, i + 1).map((t, j) => (j === i ? { ...t, status: "pending" as const, done: false } : t))),
    }));
    let at = 0;
    setTurns([{ ...whole, answer: null, seconds: null, steps: [] }]);
    const timer = setInterval(() => {
      setTurns([frames[at] ?? whole]);
      if (at++ >= frames.length) clearInterval(timer);
    }, PLAY_EVERY_MS);
    return () => clearInterval(timer);
  }, [play]);
  return (
    <HubFrame>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-5">
          {turns.map((turn) => (
            <div key={turn.ask} className="flex flex-col gap-4">
              <div className="ml-auto max-w-full text-right">
                <div className="mb-1 text-caption font-medium text-muted-foreground">You</div>
                <p className="text-body text-ink">{turn.ask}</p>
              </div>
              <div className="max-w-full">
                <div className="mb-1 text-caption font-medium text-muted-foreground">Sazed</div>
                <ChatSteps steps={turn.steps} seconds={turn.seconds} />
                {turn.answer && (
                  <div className="text-body text-ink">
                    <ReactMarkdown>{turn.answer}</ReactMarkdown>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </HubFrame>
  );
}

export function ChatMock() {
  const [search] = useSearchParams();
  const set = SETS.find((s) => s === search.get("data")) ?? "real";
  const play = search.has("play");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    useNavStore.setState({ hub: "chat", open: {}, read: {}, sheet: {}, panel: null });
    setReady(true);
  }, []);
  return ready ? <Stage key={`${set}:${play}`} set={set} play={play} /> : null;
}
