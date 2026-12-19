import { useState } from "react";
import { Layers } from "lucide-react";

import { ListMore } from "@/components/system";
import { Button } from "@/components/ui/button";
import { cardsIn } from "./work-fit/data";
import { DesktopChrome, FitMock, PhoneChrome, PhoneTitle, WORK_TABS, type FitMeta } from "./work-fit/frame";
import {
  CardRow,
  DesktopBoard,
  Group,
  GroupHead,
  NowList,
  ProjectCentre,
  ProjectLadder,
  ProjectPhoneBody,
  ProjectPhoneHeader,
  ProjectSide,
  StageBandAndNext,
  ThreePanes,
  inFlightAcross,
} from "./work-fit/parts";

type View = "projects" | "board" | "plans";

const META: FitMeta = {
  id: "h",
  name: "Hybrid",
  idea: "what is in flight across projects on top, A's project ladder under it; the Board is B's Now list.",
  borrows: "A's ladder rows and project view, B's stage list and band, desktop Home's three panes.",
};

function InFlight({ onMore }: { onMore: () => void }) {
  const all = inFlightAcross();
  const shown = all.slice(0, 3);
  return (
    <div className="flex flex-col gap-2">
      <GroupHead title="In flight" count={all.length} />
      <Group>
        {shown.map((c) => (
          <CardRow key={c.id} card={c} />
        ))}
        <ListMore count={all.length - shown.length} onClick={onMore} />
      </Group>
    </div>
  );
}

function Phone() {
  const [view, setView] = useState<View>("projects");
  const [open, setOpen] = useState<string | null>(null);
  return (
    <PhoneChrome
      header={open ? <ProjectPhoneHeader slug={open} onBack={() => setOpen(null)} /> : <PhoneTitle title="Work" />}
      tabs={WORK_TABS}
      view={view}
      onView={(v) => {
        setView(v);
        setOpen(null);
      }}
    >
      {open ? (
        <ProjectPhoneBody key={open} slug={open} />
      ) : view === "projects" ? (
        <div className="flex flex-col gap-3 px-4 pt-2">
          <InFlight onMore={() => setView("board")} />
          <ProjectLadder onOpen={setOpen} />
        </div>
      ) : (
        <div className="px-4 pt-2">
          <NowList />
        </div>
      )}
    </PhoneChrome>
  );
}

function AllWorkSide() {
  const done = cardsIn("done");
  return (
    <div className="flex flex-col gap-4 px-3 py-4">
      <section className="flex flex-col gap-1.5">
        <h3 className="px-1 text-meta text-muted">Inbox · {cardsIn("inbox").length} to triage</h3>
        <Group>
          {cardsIn("inbox")
            .slice(0, 4)
            .map((c) => (
              <CardRow key={c.id} card={c} />
            ))}
        </Group>
      </section>
      <section className="flex flex-col gap-1.5">
        <h3 className="px-1 text-meta text-muted">Done in the last 14 days · {done.length}</h3>
        <Group>
          {done.map((c) => (
            <div key={c.id} className="flex gap-2 px-3 py-2">
              <span className="line-clamp-2 min-w-0 flex-1 text-meta text-ink">{c.title}</span>
              <span className="font-mono text-caption text-muted">{c.age}</span>
            </div>
          ))}
        </Group>
      </section>
    </div>
  );
}

function Desktop() {
  const [view, setView] = useState<View>("projects");
  const [selected, setSelected] = useState<string | null>(null);
  const left = (
    <div className="flex flex-col gap-2">
      <Button
        variant="ghost"
        aria-current={selected === null ? "true" : undefined}
        onClick={() => setSelected(null)}
        className="h-auto min-h-11 justify-start gap-3 rounded-lg border border-line bg-surface px-3 font-normal aria-[current=true]:bg-raised"
      >
        <Layers className="text-muted" aria-hidden="true" />
        <span className="flex-1 text-left text-body font-medium text-ink">All work, by stage</span>
        <span className="font-mono text-caption text-warn">{cardsIn("needs_me").length}</span>
        <span className="font-mono text-caption text-muted">{cardsIn("doing").length} doing</span>
      </Button>
      <ProjectLadder onOpen={setSelected} selected={selected} />
    </div>
  );
  return (
    <DesktopChrome tabs={WORK_TABS} view={view} onView={setView} action="New project">
      {view === "board" ? (
        <DesktopBoard />
      ) : (
        <ThreePanes
          left={left}
          centre={
            selected ? (
              <ProjectCentre key={selected} slug={selected} />
            ) : (
              <div className="flex h-full min-h-0 flex-col">
                <StageBandAndNext />
              </div>
            )
          }
          right={selected ? <ProjectSide slug={selected} /> : <AllWorkSide />}
        />
      )}
    </DesktopChrome>
  );
}

export default function Mock() {
  return <FitMock meta={META} phone={<Phone />} desktop={<Desktop />} />;
}
