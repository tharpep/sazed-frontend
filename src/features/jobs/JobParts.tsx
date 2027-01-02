import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import type { JobDetail } from "@/api/jobs";
import { Fold } from "@/components/system";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useSettleWhen } from "@/hooks/useSettleWhen";
import { cn } from "@/lib/utils";

import { rawJson, wentWrong } from "./format";

const PRE = "overflow-auto font-sans text-caption whitespace-pre-wrap text-ink [overflow-wrap:anywhere]";

interface SayProps {
  label: string;
  placeholder: string;
  verb: string;
  value: string;
  busy: boolean;
  onChange: (value: string) => void;
  onSend: (words: string) => void;
}

export function Say({ label, placeholder, verb, value, busy, onChange, onSend }: SayProps) {
  return (
    <div className="flex flex-col gap-2.5">
      <Textarea aria-label={label} placeholder={placeholder} rows={2} value={value} onChange={(e) => onChange(e.target.value)} className="bg-surface" />
      <Button disabled={busy || value.trim().length < 2} onClick={() => onSend(value.trim())} className="h-11 self-end px-4 desk:h-8">
        {verb}
      </Button>
    </div>
  );
}

export const OR_YOUR_WAY = "Or say it your way";

interface ChoicesProps {
  choices: string[];
  busy: boolean;
  guard: string | undefined;
  onPick: (choice: string) => void;
}

export function Choices({ choices, busy, guard, onPick }: ChoicesProps) {
  return (
    <div className={cn("grid grid-cols-2 gap-2", guard)}>
      {choices.map((choice) => (
        <Button
          key={choice}
          variant="outline"
          disabled={busy}
          onClick={() => onPick(choice)}
          className="h-auto min-h-11 py-1.5 whitespace-normal [overflow-wrap:anywhere] desk:min-h-8"
        >
          {choice}
        </Button>
      ))}
    </div>
  );
}

interface QuestionProps extends Pick<SayProps, "value" | "busy" | "onChange" | "onSend"> {
  asks: string | null | undefined;
  choices: string[] | undefined;
}

export function Question({ asks, choices = [], ...say }: QuestionProps) {
  const settling = useSettleWhen(asks ?? "");
  return (
    <section aria-label="Its question" className="flex flex-col gap-2.5 rounded-[10px] border border-warn bg-warn/10 p-3">
      <p className="text-body font-medium [overflow-wrap:anywhere] whitespace-pre-wrap text-ink">{asks || "It waits for your answer."}</p>
      {choices.length > 0 && <Choices choices={choices} busy={say.busy} guard={settling ? "pointer-events-none" : undefined} onPick={say.onSend} />}
      <Say label="Your answer" placeholder={choices.length > 0 ? OR_YOUR_WAY : "Your answer"} verb="Answer" {...say} />
    </section>
  );
}

export function WentWrong({ job }: { job: JobDetail }) {
  const { said, whole } = wentWrong(job);
  return (
    <section aria-label="What went wrong" className="flex flex-col gap-3">
      <p className="text-title [overflow-wrap:anywhere] text-err">{said}</p>
      {whole && (
        <Fold title="The whole error">
          <pre className={cn(PRE, "font-mono")}>{whole}</pre>
        </Fold>
      )}
    </section>
  );
}

export function Answer({ result }: { result: string }) {
  const raw = rawJson(result);
  if (raw)
    return (
      <Fold title="The raw answer">
        <pre className={cn(PRE, "font-mono")}>{raw}</pre>
      </Fold>
    );
  return (
    <section aria-label="Result" className="prose-journal text-body [overflow-wrap:anywhere]">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{result}</ReactMarkdown>
    </section>
  );
}

const CI_WORDS: Record<NonNullable<JobDetail["meta"]["ci_state"]>, string> = {
  success: "CI passed.",
  failure: "CI is still failing after the automatic fix attempts; it needs you.",
  fixing: "CI failed; a fix-up job is working on the same PR.",
  no_ci: "This repo has no CI on pull requests.",
  merged: "The PR was merged.",
  closed: "The PR was closed; no more CI checks or fix-ups.",
};

export function PullRequest({ job, onOpenJob }: { job: JobDetail; onOpenJob: (id: string) => void }) {
  const { pr_url, pr_draft, pr_number, ci_state, ci_fix_job } = job.meta;
  if (!pr_url) return null;
  const dispatch = job.kind === "dispatch";
  return (
    <div className="flex flex-col gap-2">
      <Button variant="outline" className="h-auto min-h-11 self-start whitespace-normal desk:min-h-8" render={<a href={pr_url} target="_blank" rel="noreferrer" />} nativeButton={false}>
        Open {pr_draft ? "draft " : ""}pull request
        {pr_number != null && ` #${pr_number}`} {dispatch ? "(opened as a draft)" : "on GitHub"}
      </Button>
      {!pr_draft && !dispatch && (
        <p className={cn("text-caption", ci_state === "failure" ? "text-err" : "text-muted-foreground")}>
          {ci_state ? CI_WORDS[ci_state] : "Waiting for CI…"}
          {ci_fix_job && (
            <Button variant="link" size="sm" onClick={() => onOpenJob(ci_fix_job)} className="px-1.5 text-caption phone:min-h-11">
              Open the fix-up
            </Button>
          )}
        </p>
      )}
    </div>
  );
}

export function Prompt({ title, text, mono }: { title: string; text: string; mono: boolean }) {
  return (
    <Fold title={title}>
      <pre className={cn(PRE, mono && "font-mono")}>{text}</pre>
    </Fold>
  );
}
