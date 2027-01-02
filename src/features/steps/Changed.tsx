import { useState } from "react";

import { sazedUrl } from "@/api/client";
import type { CardResult } from "@/api/projects";
import { Segmented } from "@/components/system";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Glyph } from "@/features/projects/map/Glyph";
import { useBackCloses } from "@/hooks/useBackCloses";

type When = "before" | "after";

const ORDER: When[] = ["before", "after"];
const WORD: Record<When, string> = { before: "Before", after: "After" };

function Pictures({ paths }: { paths: Pick<CardResult, When> }) {
  const [picked, setPicked] = useState<When>("after");
  const big = useBackCloses();
  const [broken, setBroken] = useState<string[]>([]);
  const held = ORDER.flatMap((when) => {
    const path = paths[when];
    return path && !broken.includes(path) ? [{ when, path }] : [];
  });
  const shown = held.find((p) => p.when === picked) ?? held[0];
  if (!shown) return null;
  const { when, path } = shown;
  const src = sazedUrl(path);
  const fail = () => {
    if (held.length === 1) big.close();
    setBroken((all) => [...all, path]);
  };
  const pick =
    held.length > 1 ? (
      <Segmented
        label="Which picture"
        value={when}
        onChange={setPicked}
        options={ORDER.map((value) => ({ value, label: WORD[value] }))}
        className="self-start justify-self-start"
      />
    ) : (
      <p className="text-meta font-medium text-ink-2">{WORD[when]}</p>
    );
  return (
    <div className="flex flex-col gap-2">
      {pick}
      <Button variant="ghost" aria-label={`Enlarge the picture of ${when}`} onClick={big.show} className="h-auto w-full p-0 hover:bg-transparent">
        <img src={src} alt="" onError={fail} className="h-auto max-h-[60dvh] w-auto max-w-full min-w-0 rounded-lg border border-line object-contain" />
      </Button>
      <Dialog open={big.open} onOpenChange={(open) => !open && big.close()}>
        <DialogContent overlay={{ forceRender: true, className: "z-60" }} className="z-60 max-h-[calc(100dvh-2rem)] overflow-auto sm:max-w-[min(1000px,calc(100%-4rem))]">
          <DialogTitle className="sr-only">{`The page ${when}`}</DialogTitle>
          {pick}
          <div className="overflow-auto">
            <img src={src} alt="" onError={fail} className="mx-auto block h-auto w-auto max-w-[max(100%,640px)] rounded-lg border border-line" />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function Changed({ result }: { result: CardResult }) {
  const changed = result.changed?.trim();
  if (!changed) return null;
  const checks = result.checks ?? [];
  return (
    <section aria-label="What changed" className="flex flex-col gap-4">
      <p className="text-title [overflow-wrap:anywhere] text-ink">{changed}</p>
      <Pictures key={`${result.before} ${result.after}`} paths={result} />
      {checks.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <h3 className="text-meta font-medium text-ink-2">Check it</h3>
          <ol className="flex flex-col gap-1.5">
            {checks.map((line, i) => (
              <li key={`${i} ${line}`} className="grid grid-cols-[22px_minmax(0,1fr)] gap-2 text-body">
                <Glyph look="planned" n={i + 1} />
                <span className="[overflow-wrap:anywhere]">{line}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
