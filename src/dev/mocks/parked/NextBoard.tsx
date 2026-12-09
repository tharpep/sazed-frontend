import { useMemo, useState } from "react";

import type { CardStage, ProjectCard } from "@/api/projects";
import { Page } from "@/components/system";
import { Column, StageBar, StageList } from "@/features/backlog/BacklogPage";
import { CardRow, CardTile, type CardView } from "@/features/backlog/BoardCards";
import { TYPE_LABEL, ageLabel } from "@/features/backlog/format";
import { STAGES, groupByStage } from "@/features/backlog/stages";
import type { BacklogType } from "@/api/backlog";

import { mockBoard, type TieredCard } from "./fixtures";
import { NotReadyFold } from "./NotReadyFold";

const noop = () => undefined;

function view(card: TieredCard): CardView {
  const type = card.item_type ? (TYPE_LABEL[card.item_type as BacklogType] ?? card.item_type) : null;
  return {
    key: card.id,
    title: card.title,
    next: card.next,
    meta: [type, card.repo, ageLabel(card.updated_at)].filter(Boolean).join(" · "),
    place: card.stage,
    rank: card.rank,
    failed: false,
    quiet: card.stage === "next" && !card.ready,
    onOpen: noop,
  };
}

export function NextBoard({ foldOpen }: { foldOpen: boolean }) {
  const board = useMemo(mockBoard, []);
  const groups = useMemo(() => groupByStage(board.cards as ProjectCard[], "all"), [board]);
  const [stage, setStage] = useState<CardStage>("next");
  const ready = new Set(board.next_ready);
  const next = groups.next as TieredCard[];
  const readyViews = next.filter((c) => ready.has(c.id)).map(view);
  const restViews = next.filter((c) => !ready.has(c.id)).map(view);
  const views = (id: CardStage) => (groups[id] as TieredCard[]).map(view);
  const count = (id: CardStage) => groups[id].length;

  return (
    <Page>
      <div className="hidden min-h-0 flex-1 gap-3 px-6 pt-3.5 pb-4 min-[1100px]:flex">
        {STAGES.map((s) => (
          <Column key={s.id} stage={s} count={count(s.id)}>
            {s.id === "next" ? (
              <>
                {readyViews.map((c) => (
                  <CardTile key={c.key} card={c} acting={false} />
                ))}
                <NotReadyFold count={restViews.length} defaultOpen={foldOpen}>
                  <div className="grid gap-1.5">
                    {restViews.map((c) => (
                      <CardTile key={c.key} card={c} acting={false} />
                    ))}
                  </div>
                </NotReadyFold>
              </>
            ) : (
              views(s.id).map((c) => <CardTile key={c.key} card={c} acting={false} />)
            )}
          </Column>
        ))}
      </div>
      <div className="flex min-h-0 flex-1 flex-col min-[1100px]:hidden">
        <StageBar groups={groups} value={stage} onPick={setStage} />
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-6 sm:px-6">
          <StageList
            stage={STAGES.find((s) => s.id === stage)!}
            count={count(stage)}
            cards={stage === "next" ? readyViews : views(stage)}
            acting={false}
            tail={
              stage === "next" ? (
                <NotReadyFold count={restViews.length} defaultOpen={foldOpen} className="pl-9">
                  <div className="divide-y divide-line">
                    {restViews.map((c) => (
                      <CardRow key={c.key} card={c} acting={false} />
                    ))}
                  </div>
                </NotReadyFold>
              ) : null
            }
          />
        </div>
      </div>
    </Page>
  );
}
