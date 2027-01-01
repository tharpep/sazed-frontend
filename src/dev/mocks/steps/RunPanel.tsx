import { useState } from "react";

import { DetailPanel } from "@/components/shell/DetailPanel";
import { Segmented } from "@/components/system";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Glyph } from "@/features/projects/map/Glyph";
import { cn } from "@/lib/utils";

import { between, plural, span, type Finish, type Run } from "./model";
import { TrailLine, TrailMap } from "./Trail";

const TONE = { working: "text-primary", asks: "text-warn", still: "text-ink-2", stuck: "text-warn", done: "text-ink", failed: "text-err" } as const;
const WORD = { working: "Working", asks: "Needs you", still: "Working", stuck: "Gone quiet", done: "Done", failed: "Stopped early" } as const;

type When = "before" | "after";

function Pictures({ before, after }: { before: string; after: string }) {
  const [when, setWhen] = useState<When>("after");
  const [big, setBig] = useState(false);
  const picture = when === "before" ? before : after;
  const pick = (
    <Segmented
      label="Which picture"
      value={when}
      onChange={setWhen}
      options={[
        { value: "before", label: "Before" },
        { value: "after", label: "After" },
      ]}
      className="self-start justify-self-start"
    />
  );
  return (
    <div className="flex flex-col gap-2">
      {pick}
      <Button variant="ghost" aria-label={`Enlarge the picture of ${when}`} onClick={() => setBig(true)} className="h-auto w-full p-0 hover:bg-transparent">
        <img src={picture} alt="" width={900} height={491} className="h-auto w-full rounded-lg border border-line" />
      </Button>
      <Dialog open={big} onOpenChange={setBig}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-auto sm:max-w-[min(1000px,calc(100%-4rem))]">
          <DialogTitle className="sr-only">{`The page ${when}`}</DialogTitle>
          {pick}
          <div className="overflow-auto">
            <img src={picture} alt="" width={900} height={491} className="h-auto w-full min-w-[640px] rounded-lg border border-line" />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Changed({ finish }: { finish: Finish }) {
  return (
    <section aria-label="What changed" className="flex flex-col gap-4">
      <p className="text-title text-ink">{finish.why}</p>
      {finish.before && finish.after && <Pictures before={finish.before} after={finish.after} />}
      {finish.check.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <h3 className="text-meta font-medium text-ink-2">Check it</h3>
          <ol className="flex flex-col gap-1.5">
            {finish.check.map((line, i) => (
              <li key={line} className="grid grid-cols-[22px_minmax(0,1fr)] gap-2 text-body">
                <Glyph look="planned" n={i + 1} />
                <span>{line}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}

function HowItWent({ run, seconds }: { run: Run; seconds: number }) {
  const [open, setOpen] = useState(false);
  return (
    <section aria-label="How it went" className="flex flex-col gap-3 border-t border-line pt-3">
      <Button
        variant="ghost"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="-mx-2 h-auto min-h-11 flex-col items-stretch gap-1.5 px-2 py-1.5 text-left font-normal"
      >
        <span className="flex items-baseline gap-2 text-meta">
          <span className="font-medium text-ink-2">How it went</span>
          <span className="text-muted-foreground">{`${plural(run.steps.length, "step")} in ${span(seconds)}`}</span>
          <span className="ml-auto text-primary">{open ? "Hide" : "Show"}</span>
        </span>
        <TrailLine run={run} />
      </Button>
      {open && <TrailMap run={run} />}
    </section>
  );
}

function Ask({ run, onSay, verb }: { run: Run; onSay: (said: string) => void; verb: "Answer" | "Continue" }) {
  const [text, setText] = useState("");
  return (
    <div className="flex flex-col gap-2.5">
      <Textarea aria-label={verb === "Answer" ? "Your answer" : "What should it do next?"} rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder={verb === "Answer" ? (run.choices ? "Or say it your way" : "Your answer") : "What should it do next?"} className="bg-surface" />
      <Button disabled={!text.trim()} onClick={() => onSay(text.trim())} className="h-11 self-end px-4 desk:h-8">
        {verb}
      </Button>
    </div>
  );
}

function Question({ run, onSay }: { run: Run; onSay: (said: string) => void }) {
  return (
    <section aria-label="Its question" className="flex flex-col gap-2.5 rounded-[10px] border border-warn bg-warn/10 p-3">
      <p className="text-body font-medium text-ink">{run.asks}</p>
      {run.kind === "session" ? (
        <p className="text-meta text-ink-2">{`Answer it on the ${run.computer}, or in the Claude app on your phone.`}</p>
      ) : (
        <>
          {run.choices && (
            <div className="grid grid-cols-2 gap-2">
              {run.choices.map((choice) => (
                <Button key={choice} variant="outline" onClick={() => onSay(choice)} className="h-auto min-h-11 whitespace-normal desk:min-h-8">
                  {choice}
                </Button>
              ))}
            </div>
          )}
          <Ask run={run} onSay={onSay} verb="Answer" />
        </>
      )}
    </section>
  );
}

export function RunPanel({ run, nowMs, onClose, onSay, onAgain, onRetry }: { run: Run | null; nowMs: number; onClose: () => void; onSay: (said: string) => void; onAgain: () => void; onRetry: () => void }) {
  const seconds = run ? between(run.startedAt, run.endedAt ?? nowMs) : 0;
  const over = run?.state === "done" || run?.state === "failed";
  const last = run?.steps[run.steps.length - 1]?.at;
  return (
    <DetailPanel
      open={run !== null}
      itemKey={run?.id}
      title={run?.title ?? ""}
      description={
        run && (
          <>
            <span className={cn("font-medium", TONE[run.state])}>{WORD[run.state]}</span>
            {over ? ` · ${span(between(run.endedAt ?? run.startedAt, nowMs))} ago` : ` · ${span(seconds)}`}
            {run.helpers ? ` · ${plural(run.helpers, "helper")}` : ""}
          </>
        )
      }
      onClose={onClose}
      footer={
        run?.state === "failed" ? (
          <Button onClick={onAgain} className="h-11 desk:h-8">
            Run it again
          </Button>
        ) : run?.finish?.pr && run.state === "done" ? (
          <Button variant="outline" className="h-11 desk:h-8" render={<a href={run.finish.pr} target="_blank" rel="noreferrer" />} nativeButton={false}>
            Open the pull request
          </Button>
        ) : undefined
      }
    >
      {run && (
        <div className="flex flex-col gap-4">
          {run.state === "asks" && <Question key={`asks-${run.id}`} run={run} onSay={onSay} />}
          {run.said && run.state === "working" && (
            <p className="rounded-[10px] bg-raised/60 px-3 py-2 text-meta">
              <span className="text-ink-2">You said </span>
              {run.said}
            </p>
          )}
          {run.state === "stuck" && last && <p className="text-body text-warn">{`No new step for ${span(between(last, nowMs))}.`}</p>}
          {run.state === "failed" && <p className="text-title text-err">{run.wentWrong}</p>}
          {run.state === "done" && (run.finish ? <Changed finish={run.finish} /> : <p className="text-body text-ink-2">It finished without saying what changed.</p>)}
          {run.stepsFailed ? (
            <div className="flex items-center gap-3 text-meta text-ink-2">
              Couldn&apos;t load its steps
              <Button variant="outline" onClick={onRetry} className="h-11 desk:h-8">
                Try again
              </Button>
            </div>
          ) : run.state === "done" ? (
            <>
              <HowItWent key={`went-${run.id}`} run={run} seconds={seconds} />
              {run.kind === "job" && <Ask key={`more-${run.id}`} run={run} onSay={onSay} verb="Continue" />}
            </>
          ) : (
            <TrailMap key={`now-${run.id}`} run={run} />
          )}
        </div>
      )}
    </DetailPanel>
  );
}
