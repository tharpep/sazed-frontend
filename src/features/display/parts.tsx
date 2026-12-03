import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check, Keyboard, Loader2, Mic, Plus, Repeat, SlidersHorizontal, Square, Trash2, Volume2, VolumeX, X } from "lucide-react";

import { Segmented } from "@/components/system/Segmented";
import { cn } from "@/lib/utils";
import { WidgetRenderer } from "@/widgets/WidgetRenderer";
import type { Chip, Item, Tone } from "./items";
import { createHold, swallowNextClick } from "./rowHold";
import { SILENCE_WAIT_CHOICES, type Exchange, type Phase, type useVoice } from "./useVoice";

export const RowTapContext = createContext<((key: string) => void) | null>(null);

const TONE_TEXT: Record<Tone, string> = { normal: "", attention: "text-warn", problem: "text-err" };

export function Chips({ chips, small = false }: { chips: Chip[]; small?: boolean }) {
  return (
    <div className={cn("flex flex-wrap", small ? "gap-1.5" : "gap-2")}>
      {chips.map((c) => (
        <span
          key={c.key}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border border-line bg-surface text-ink-2",
            small ? "px-2.5 py-0.5 text-[12px]" : "px-3 py-1 text-[14px]",
            TONE_TEXT[c.tone]
          )}
        >
          {c.tone !== "normal" && (
            <i className={cn("size-2 rounded-full", c.tone === "attention" ? "bg-warn" : "bg-err")} aria-hidden="true" />
          )}
          {c.label}
        </span>
      ))}
    </div>
  );
}

/** Hides every `[data-fit]` line that would be cut off at the bottom, so a card shows whole rows
 * only, however tall its box is. */
function useFit(ref: React.RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const fit = () => {
      const lines = [...box.querySelectorAll<HTMLElement>("[data-fit]")];
      lines.forEach((l) => (l.style.visibility = ""));
      const bottom = box.getBoundingClientRect().bottom;
      let full = false;
      for (const l of lines) {
        full ||= l.getBoundingClientRect().bottom > bottom + 0.5;
        if (full) l.style.visibility = "hidden";
      }
      lines.forEach((l, i) => {
        const next = lines[i + 1];
        if (l.dataset.fit === "label" && (!next || next.style.visibility === "hidden")) l.style.visibility = "hidden";
      });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    return () => ro.disconnect();
  });
}

export function Card({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  const body = useRef<HTMLDivElement>(null);
  useFit(body);
  return (
    <section
      aria-label={title}
      className={cn("flex min-h-0 flex-col overflow-hidden rounded-[14px] border border-line bg-surface px-5 pb-4 pt-4", className)}
    >
      <h2 className="mb-1 truncate text-[14px] font-normal text-muted">{title}</h2>
      <div ref={body} className="min-h-0 flex-1 overflow-hidden">
        {children}
      </div>
    </section>
  );
}

export function Row({ item, size = "md" }: { item: Item; size?: "sm" | "md" }) {
  const onTap = useContext(RowTapContext);
  const onTapRef = useRef(onTap);
  onTapRef.current = onTap;
  const [hold] = useState(() =>
    createHold(() => {
      swallowNextClick();
      onTapRef.current?.(item.key);
    })
  );
  useEffect(() => hold.cancel, [hold]);
  const timeLike = /\d/.test(item.when);
  const tappable = size === "md" && onTap !== null;
  const Tag = tappable ? "button" : "div";
  return (
    <Tag
      data-fit
      {...(tappable
        ? {
            type: "button" as const,
            onPointerDown: (e: React.PointerEvent) => hold.down(e.clientX, e.clientY),
            onPointerMove: (e: React.PointerEvent) => hold.move(e.clientX, e.clientY),
            onPointerUp: hold.cancel,
            onPointerCancel: hold.cancel,
            onPointerLeave: hold.cancel,
            onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
            // A pointer click is a tap and asks nothing; a keyboard press (detail 0) is deliberate.
            onClick: (e: React.MouseEvent) => e.detail === 0 && onTap(item.key),
          }
        : {})}
      className={cn(
        "grid w-full items-baseline gap-3 border-t border-line text-left first:border-t-0",
        size === "md" ? "grid-cols-[6.25rem_minmax(0,1fr)_auto] py-2.5" : "grid-cols-[3.5rem_minmax(0,1fr)] gap-2 py-1.5"
      )}
    >
      <span
        className={cn(
          "truncate text-ink-2",
          size === "md" ? "text-[15px]" : "text-[13px]",
          timeLike && "font-mono tabular-nums",
          TONE_TEXT[item.tone]
        )}
      >
        {item.when}
      </span>
      <span className={cn("line-clamp-2 text-ink", size === "md" ? "text-[18px] leading-6" : "text-[14px] leading-[19px]")}>
        {item.title}
      </span>
      {size === "md" && item.meta && <span className="text-[14px] text-muted">{item.meta}</span>}
    </Tag>
  );
}

export function FarRow({ item }: { item: Item }) {
  return (
    <div className="line-clamp-2 text-[22px] leading-7 text-ink">
      <span className={cn("mr-2.5 text-ink-2", /\d/.test(item.when) && "font-mono tabular-nums", TONE_TEXT[item.tone])}>{item.when}</span>
      {item.title}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p data-fit className="py-2.5 text-[18px] leading-6 text-ink-2">{children}</p>;
}

const RETURN_MS = 60_000;

/** One card at a time with dots, swiped sideways. It rests on the first card and slides back
 * there a minute after the last touch, so what you glance for is where you left it. */
export function Carousel({ cards, onVisible }: { cards: { key: string; node: ReactNode }[]; onVisible: (key: string) => void }) {
  const [index, setIndex] = useState(0);
  const startX = useRef<number | null>(null);
  const current = Math.min(index, cards.length - 1);
  const visibleKey = cards[current].key;

  useEffect(() => {
    onVisible(visibleKey);
  }, [visibleKey, onVisible]);

  useEffect(() => {
    if (current === 0) return;
    const id = setTimeout(() => setIndex(0), RETURN_MS);
    return () => clearTimeout(id);
  }, [current]);

  function go(i: number) {
    setIndex((i + cards.length) % cards.length);
  }

  return (
    <div
      className="relative flex h-full min-h-0 flex-col"
      onPointerDown={(e) => {
        startX.current = e.clientX;
      }}
      onPointerUp={(e) => {
        if (startX.current === null) return;
        const dx = e.clientX - startX.current;
        startX.current = null;
        if (Math.abs(dx) > 48) go(current + (dx < 0 ? 1 : -1));
      }}
      style={{ touchAction: "pan-y" }}
    >
      <div className="min-h-0 flex-1 [&>*]:h-full [&>section]:pb-12">{cards[current].node}</div>
      <div className="absolute inset-x-0 bottom-0.5 flex justify-center" role="tablist" aria-label="Cards">
        {cards.map((c, i) => (
          <button
            key={c.key}
            type="button"
            role="tab"
            aria-selected={i === current}
            aria-label={c.key}
            onClick={() => go(i)}
            className="grid size-11 place-items-center"
          >
            <i className={cn("size-[7px] rounded-full", i === current ? "bg-ink-2" : "bg-line")} />
          </button>
        ))}
      </div>
    </div>
  );
}

const md = {
  p: ({ children }: { children?: ReactNode }) => <p className="mb-3 last:mb-0">{children}</p>,
  ul: ({ children }: { children?: ReactNode }) => <ul className="mb-3 list-disc space-y-1 pl-6 last:mb-0">{children}</ul>,
  ol: ({ children }: { children?: ReactNode }) => <ol className="mb-3 list-decimal space-y-1 pl-6 last:mb-0">{children}</ol>,
  strong: ({ children }: { children?: ReactNode }) => <strong className="font-semibold text-ink">{children}</strong>,
  a: ({ children }: { children?: ReactNode }) => <span className="text-primary">{children}</span>,
  code: ({ children }: { children?: ReactNode }) => <code className="font-mono text-[0.9em]">{children}</code>,
};

export function AnswerCard({ exchange, phase, onDone, onSend }: { exchange: Exchange; phase: Phase; onDone: () => void; onSend?: (text: string) => void }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [exchange.answer, exchange.tools.length, exchange.uiBlocks.length]);

  const waiting = phase === "thinking" && !exchange.answer;
  return (
    <section aria-label="Sazed's answer" className="relative flex h-full min-h-0 flex-col rounded-[14px] border border-line bg-surface">
      {phase === "idle" && (
        <button
          type="button"
          onClick={onDone}
          aria-label="Close the answer"
          className="absolute right-2 top-2 grid size-10 place-items-center rounded-full text-muted hover:bg-raised"
        >
          <X className="size-5" />
        </button>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto py-4 pl-5 pr-12">
        {exchange.tools.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-1.5">
            {exchange.tools.map((t, i) => (
              <span
                key={`${t.name}-${i}`}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-0.5 text-[13px] text-muted",
                  t.status === "error" && "text-err"
                )}
              >
                {t.done ? <Check className="size-3.5" /> : <Loader2 className="size-3.5 animate-spin" />}
                {t.label}
              </span>
            ))}
          </div>
        )}
        {exchange.uiBlocks.map((b, i) => (
          <div key={i} className="mb-3">
            <WidgetRenderer name={b.component} props={b.props} onSend={onSend} />
          </div>
        ))}
        {waiting && <p className="animate-pulse text-[18px] text-muted">Thinking…</p>}
        {exchange.answer && (
          <div className="text-[20px] leading-[29px] text-ink">
            <ReactMarkdown remarkPlugins={[remarkGfm]} components={md}>
              {exchange.answer}
            </ReactMarkdown>
          </div>
        )}
        {exchange.error && <p className="text-[18px] text-err">Couldn't reach Sazed: {exchange.error}</p>}
        <div ref={end} />
      </div>
    </section>
  );
}

const WAVE_BARS = [10, 18, 12, 16, 8];

function Wave() {
  return (
    <span className="inline-flex h-[18px] items-center gap-[3px]" aria-hidden="true">
      {WAVE_BARS.map((px, i) => (
        <i key={i} className="block w-[3px] animate-pulse rounded-sm bg-primary" style={{ height: px, animationDelay: `${i * 150}ms` }} />
      ))}
    </span>
  );
}

export function MicChip({ onTap }: { onTap: () => void }) {
  return (
    <button
      type="button"
      onClick={onTap}
      className="absolute right-3 top-2 flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-[14px] text-muted"
    >
      <Mic className="size-4" />
      Tap to turn on the mic
    </button>
  );
}

export function VoiceRing({ phase, onCancel }: { phase: Phase; onCancel: () => void }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-7">
      <button
        type="button"
        onClick={onCancel}
        aria-label={phase === "listening" ? "Stop listening" : "Stop"}
        className="size-[120px] animate-pulse rounded-full border-2 border-primary shadow-[0_0_0_14px_oklch(0.72_0.12_255/0.10),0_0_0_30px_oklch(0.72_0.12_255/0.05)]"
      />
      <p className="text-[20px] leading-7 text-ink-2">{phase === "listening" ? "Listening…" : "Got it…"}</p>
    </div>
  );
}

function stateLine(exchange: Exchange, phase: Phase, interrupts: boolean): string | null {
  if (phase === "thinking") return [...exchange.tools].reverse().find((t) => !t.done)?.label ?? "Thinking…";
  if (phase === "speaking") return interrupts ? "speaking · say stop or just talk" : "speaking";
  return null;
}

export function ExchangeSide({ exchange, voice }: { exchange: Exchange; voice: ReturnType<typeof useVoice> }) {
  const line = stateLine(exchange, voice.phase, voice.interrupts);
  return (
    <div className="min-w-0">
      <div className="text-[14px] text-muted">You</div>
      <p className="mt-1 line-clamp-4 text-[20px] leading-7 text-ink">{exchange.question}</p>
      {line && (
        <div className="mt-6 flex items-center gap-2 text-[14px] text-muted">
          <Wave />
          <span className="truncate">{line}</span>
        </div>
      )}
    </div>
  );
}

const PHASE_LABEL: Record<Phase, string> = {
  idle: "Ask Sazed",
  listening: "Listening…",
  thinking: "Thinking · tap to stop",
  speaking: "Speaking · tap to stop",
};

function RoundButton({
  label,
  onClick,
  active = false,
  children,
}: {
  label: string;
  onClick: () => void;
  active?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface text-ink-2 transition-colors",
        active && "border-primary text-primary"
      )}
    >
      {children}
    </button>
  );
}

export function VoiceModal({
  voice,
  onClose,
}: {
  voice: ReturnType<typeof useVoice>;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [refId, setRefId] = useState("");

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  function handleAdd(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !refId.trim()) return;
    voice.addCustomVoice(name, refId);
    setName("");
    setRefId("");
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Voice settings"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative flex max-h-[85vh] w-full max-w-md flex-col gap-5 overflow-y-auto rounded-2xl border border-line bg-surface p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="size-5 text-primary" />
            <h3 className="text-[18px] font-medium text-ink">Voice Profiles</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close voice settings"
            className="grid size-8 place-items-center rounded-full text-muted hover:text-ink transition-colors"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-[13px] font-medium text-ink-2">Active Voice</label>
          <select
            value={voice.voiceUri}
            onChange={(e) => voice.chooseVoice(e.target.value)}
            aria-label="Active voice"
            className="h-11 w-full rounded-xl border border-line bg-black/40 px-3 text-[15px] text-ink outline-none focus:border-primary"
          >
            {voice.customVoices.length > 0 && (
              <optgroup label="Custom Profiles (Fish Audio)">
                {voice.customVoices.map((cv) => (
                  <option key={cv.id} value={`fish:${cv.referenceId}`}>
                    {cv.name} (Fish Audio)
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label="Kokoro TTS (Local Neural)">
              {voice.voices
                .filter((v) => v.engine === "kokoro")
                .map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name}
                  </option>
                ))}
            </optgroup>
            {voice.voices.some((v) => v.engine === "browser") && (
              <optgroup label="Browser Voices">
                {voice.voices
                  .filter((v) => v.engine === "browser")
                  .map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name}
                    </option>
                  ))}
              </optgroup>
            )}
          </select>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-col">
            <span className="text-[13px] font-medium text-ink-2">Voice interrupts</span>
            <span className="text-[12px] text-muted">Speaking over Sazed stops the answer</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={voice.interrupts}
            aria-label="Voice interrupts"
            onClick={voice.toggleInterrupts}
            className={cn(
              "relative h-7 w-12 shrink-0 rounded-full border border-line transition-colors",
              voice.interrupts ? "border-primary bg-primary/30" : "bg-black/40"
            )}
          >
            <span
              className={cn(
                "absolute top-0.5 size-5 rounded-full bg-ink transition-all",
                voice.interrupts ? "left-6" : "left-0.5"
              )}
            />
          </button>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex flex-col">
            <span className="text-meta font-medium text-ink-2">Pause before answering</span>
            <span className="text-caption text-muted">
              Milliseconds of silence that end your turn; raise it if Sazed cuts you off
            </span>
          </div>
          <Segmented
            label="Pause before answering"
            options={SILENCE_WAIT_CHOICES.map((ms) => ({ value: String(ms), label: String(ms) }))}
            value={String(voice.silenceWaitMs)}
            onChange={(v) => voice.chooseSilenceWait(Number(v))}
          />
        </div>

        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-ink-2">Custom Fish Voices</span>
            <span className="text-[12px] text-muted">Stored locally</span>
          </div>
          {voice.customVoices.length === 0 ? (
            <p className="rounded-xl border border-line/60 bg-black/20 p-3 text-center text-[13px] text-muted">
              No custom voices added yet. Add one below with a Fish Audio Voice ID.
            </p>
          ) : (
            <div className="flex max-h-48 flex-col gap-2 overflow-y-auto">
              {voice.customVoices.map((cv) => {
                const isActive = voice.voiceUri === `fish:${cv.referenceId}`;
                return (
                  <div
                    key={cv.id}
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-xl border border-line bg-black/30 p-3 transition-colors",
                      isActive && "border-primary/80 bg-primary/10"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => voice.chooseVoice(`fish:${cv.referenceId}`)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[15px] font-medium text-ink">{cv.name}</span>
                        {isActive && <Check className="size-4 shrink-0 text-primary" />}
                      </div>
                      <div className="truncate font-mono text-[11px] text-muted">{cv.referenceId}</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => voice.removeCustomVoice(cv.id)}
                      aria-label={`Delete ${cv.name}`}
                      className="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:text-err transition-colors"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <form onSubmit={handleAdd} className="flex flex-col gap-3 border-t border-line pt-4">
          <span className="text-[13px] font-medium text-ink-2">Add Fish Audio Voice</span>
          <div className="flex flex-col gap-2">
            <input
              type="text"
              placeholder="Voice Name (e.g. Sazed Drama, Glados, Gojo)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-10 rounded-lg border border-line bg-black/40 px-3 text-[14px] text-ink outline-none placeholder:text-muted focus:border-primary"
            />
            <input
              type="text"
              placeholder="Fish Audio Reference ID (e.g. 7f92f8af...)"
              value={refId}
              onChange={(e) => setRefId(e.target.value)}
              className="h-10 rounded-lg border border-line bg-black/40 px-3 font-mono text-[13px] text-ink outline-none placeholder:text-muted focus:border-primary"
            />
          </div>
          <button
            type="submit"
            disabled={!name.trim() || !refId.trim()}
            className="flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-[14px] font-medium text-primary-foreground transition-opacity disabled:opacity-40"
          >
            <Plus className="size-4" />
            <span>Add Voice Profile</span>
          </button>
        </form>
      </div>
    </div>
  );
}

/** Mic first: the kiosk is spoken to. Typing, mute and conversation mode sit beside it. */
export function AskBar({ voice }: { voice: ReturnType<typeof useVoice> }) {
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const live = voice.phase !== "idle";

  function submit(e: FormEvent) {
    e.preventDefault();
    voice.ask(text);
    setText("");
    setTyping(false);
  }

  if (typing) {
    return (
      <form onSubmit={submit} className="flex items-center gap-2">
        <input
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setTyping(false)}
          placeholder="Ask Sazed"
          aria-label="Ask Sazed"
          className="h-12 min-w-0 flex-1 rounded-full border border-line bg-surface px-5 text-[17px] text-ink outline-none placeholder:text-muted focus:border-primary"
        />
        <RoundButton label="Voice settings" onClick={() => setVoiceModalOpen(true)}>
          <SlidersHorizontal className="size-5" />
        </RoundButton>
        <RoundButton label="Cancel typing" onClick={() => setTyping(false)}>
          <X className="size-5" />
        </RoundButton>
        {voiceModalOpen && <VoiceModal voice={voice} onClose={() => setVoiceModalOpen(false)} />}
      </form>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <RoundButton label="Conversation mode" onClick={voice.toggleConversation} active={voice.conversation}>
        <Repeat className="size-5" />
      </RoundButton>
      {!voice.exchange && (
        <RoundButton label="Type a question" onClick={() => setTyping(true)}>
          <Keyboard className="size-5" />
        </RoundButton>
      )}
      <button
        type="button"
        onClick={voice.canListen || voice.phase !== "idle" ? voice.tapMic : () => setTyping(true)}
        className={cn(
          "flex h-14 min-w-0 flex-1 items-center justify-center gap-2 rounded-full border border-line bg-surface px-3 text-[17px] text-ink-2 transition-colors",
          live && "border-primary bg-[color-mix(in_oklab,var(--color-primary)_22%,var(--color-surface))] text-ink",
          voice.phase === "speaking" && "border-primary bg-[color-mix(in_oklab,var(--color-primary)_18%,var(--color-surface))] text-ink cursor-pointer"
        )}
      >
        {voice.phase === "speaking" ? (
          <Square className="size-5 fill-current text-primary" />
        ) : voice.phase === "thinking" ? (
          <Loader2 className="size-6 animate-spin text-primary" />
        ) : (
          <Mic className={cn("size-6 text-primary", voice.phase === "listening" && "animate-pulse")} />
        )}
        <span className="truncate">{voice.canListen || voice.phase !== "idle" ? PHASE_LABEL[voice.phase] : "Type to ask"}</span>
      </button>
      <RoundButton label="Voice settings" onClick={() => setVoiceModalOpen(true)}>
        <SlidersHorizontal className="size-5" />
      </RoundButton>
      <RoundButton label={voice.muted ? "Unmute spoken answers" : "Mute spoken answers"} onClick={voice.toggleMute} active={voice.muted}>
        {voice.muted ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
      </RoundButton>
      {voiceModalOpen && <VoiceModal voice={voice} onClose={() => setVoiceModalOpen(false)} />}
    </div>
  );
}
