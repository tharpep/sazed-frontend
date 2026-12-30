import { useEffect, useLayoutEffect, useMemo, useRef } from "react";

import type { ProjectMap } from "@/api/projectMap";
import { DetailOnTopContext } from "@/components/shell/detailSlot";
import { EmptyState } from "@/components/system";
import { Button } from "@/components/ui/button";
import { ago } from "@/features/automations/format";
import { CardSheet } from "@/features/backlog/CardSheet";
import { useIsMobile } from "@/hooks/useIsMobile";

import { splitWaits, waitName } from "../waits";
import { Dot } from "./Dot";
import { Head } from "./Head";
import { MapKey } from "./MapKey";
import { waitsOnYou, withWaits } from "./model";
import { canOpen, openWait } from "./openWait";
import { looseCards } from "./panel/CardPanels";
import { MapPanel } from "./panel/MapPanel";
import { isMarked, movedAt } from "./moved";
import { MovedLine } from "./MovedLine";
import { PartMap } from "./PartMap";
import { Road } from "./Road";
import { CommentsRoom } from "./say/CommentsButton";
import { useSay } from "./say/useSay";
import { useSayExtras } from "./say/useSayExtras";
import { useLit } from "./useLit";
import { refOf, usePanelTrail, type Target } from "./usePanelTrail";
import { useProjectMap } from "./useProjectMap";
import { useVisit, type Visit } from "./useVisit";
import { count } from "./words";

const MORE_CLASS = "relative h-11 rounded-full px-3 text-meta font-normal desk:h-9";

function pillOf(data: ProjectMap, open: (target: Target) => void) {
  if (!data.waits) {
    const step = data.road.steps.find((s) => waitsOnYou(s));
    return step ? { text: `Needs you: ${step.needs ?? step.title}`, warn: true, open: () => open({ kind: "step", id: step.id }) } : null;
  }
  const { waits, plans } = splitWaits(data.waits);
  const all = () => open({ kind: "waits" });
  if (waits.length === 1) {
    const [only] = waits;
    return { text: `Waits for you: ${waitName(only)}`, warn: true, open: canOpen(only, data) ? () => openWait(only, open) : all };
  }
  if (waits.length > 1) return { text: `${waits.length} wait for you`, warn: true, open: all };
  return plans.length ? { text: `${count(plans.length, "plan")} to read`, warn: false, open: all } : null;
}

interface ProjectMapPageProps {
  slug: string;
  onLists: () => void;
  onEdit: () => void;
  onBack?: () => void;
  onNoMap?: () => void;
  onChanged?: () => void;
  visit?: Visit;
}

export function ProjectMapPage({ slug, onLists, onEdit, onBack, onNoMap, onChanged, visit }: ProjectMapPageProps) {
  const own = useVisit(visit ? null : slug);
  const { see, open: markOpened, waiting } = visit ?? own;
  const say = useSay(slug);
  const extras = useSayExtras(say);
  const { data: seen, asked, readAt, failedAt, reload, reread } = useProjectMap(slug, say.load);
  const changed = useRef(0);
  useEffect(() => {
    if (say.revision === changed.current) return;
    changed.current = say.revision;
    reread();
    onChanged?.();
  }, [say.revision, reread, onChanged]);
  const page = useMemo(() => (seen?.slug === slug ? withWaits(seen) : null), [seen, slug]);
  const { trail, opener, open, push, back, close } = usePanelTrail();
  const data = useMemo(() => see(page, asked), [see, page, asked]);
  const { dim, handlers } = useLit(data, useIsMobile());

  const read = useRef(false);
  useLayoutEffect(() => {
    if (!data || read.current) return;
    read.current = true;
    if (!data.map) onNoMap?.();
  }, [data, onNoMap]);

  const top = trail[trail.length - 1];
  const opening = data && top && isMarked(data, top) ? refOf(top) : null;
  const since = data?.moved?.since;
  useEffect(() => {
    if (opening && since) markOpened(opening, since);
  }, [opening, since, markOpened]);
  const actions = { onLists, onEdit, onBack };
  const loose = data ? looseCards(data).length : 0;
  const finished = data ? data.cards.filter((c) => c.status === "done").length : 0;
  const road = !!data && (data.road.steps.length > 0 || data.past.length > 0);
  const empty = !!data && !data.map && !road && data.cards.length === 0;

  return (
    <>
      <div className="@container flex min-w-0 flex-col" {...handlers}>
        <Head
          {...actions}
          title={data?.title ?? "Project"}
          summary={data?.summary}
          savedAt={data?.saved_at}
          moved={data?.moved !== undefined && <MovedLine data={data} onOpen={() => open({ kind: "moved" })} />}
          waiting={waiting}
          needs={data && pillOf(data, open)}
          extra={extras?.head(open) ?? (say.pending && <CommentsRoom />)}
        />
        {!data && !failedAt && <p className="pt-3 text-meta text-muted-foreground">Loading…</p>}
        {!data && failedAt !== null && (
          <div className="flex flex-wrap items-center gap-3 pt-3">
            <p className="text-body text-err">Couldn't load this project.</p>
            <Button variant="outline" onClick={reload} className="h-11 desk:h-8">
              Try again
            </Button>
          </div>
        )}
        {data && failedAt !== null && (
          <p role="status" className="pt-2 text-meta text-warn">
            Couldn't refresh. This is how it stood {ago(new Date(readAt).toISOString())}.
          </p>
        )}
        {empty && (
          <div className="pt-3">
            <EmptyState title="Nothing on the road yet">Steps show here once the project has them.</EmptyState>
          </div>
        )}
        {road && <Road key={slug} data={data} selected={top} dim={dim.step} mark={extras?.mark} onOpen={open} />}
        {data?.map && (
          <div className={road ? undefined : "pt-4"}>
            <PartMap
              data={data}
              map={data.map}
              selected={top?.kind === "part" ? top.id : null}
              dim={dim.part}
              mark={extras?.mark}
              onOpen={(id) => open({ kind: "part", id })}
            />
          </div>
        )}
        {(loose > 0 || finished > 0) && (
          <div className="mt-4 flex flex-wrap gap-2">
            {loose > 0 && (
              <Button variant="outline" onClick={() => open({ kind: "loose" })} className={MORE_CLASS}>
                {isMarked(data!, { kind: "loose" }) && <Dot said className="absolute -top-1 -right-1" />}
                {count(loose, "card")} not planned yet
              </Button>
            )}
            {finished > 0 && (
              <Button variant="outline" onClick={() => open({ kind: "earlier" })} className={MORE_CLASS}>
                {isMarked(data!, { kind: "earlier" }) && movedAt(data!, { kind: "earlier" }).length > 0 && (
                  <Dot said className="absolute -top-1 -right-1" />
                )}
                {finished} finished
              </Button>
            )}
          </div>
        )}
        {data?.map && <MapKey data={data} extra={extras?.entry} />}
      </div>
      <MapPanel
        data={data}
        trail={trail}
        opener={opener}
        onGo={push}
        onBack={back}
        onClose={close}
        extras={extras?.panel}
        commentsPending={say.pending}
      />
      <DetailOnTopContext.Provider value>
        {data && <CardSheet view="work:projects" cards={null} onChanged={reload} />}
      </DetailOnTopContext.Provider>
    </>
  );
}
