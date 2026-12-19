import { useState } from "react";

import { OPEN_DEFAULT } from "./work-fit/data";
import { DesktopChrome, FitMock, PhoneChrome, PhoneTitle, WORK_TABS, type FitMeta } from "./work-fit/frame";
import {
  DesktopBoard,
  PhoneBoard,
  ProjectCentre,
  ProjectLadder,
  ProjectPhoneBody,
  ProjectPhoneHeader,
  ProjectSide,
  ThreePanes,
} from "./work-fit/parts";

type View = "projects" | "board" | "plans";

const META: FitMeta = {
  id: "a",
  name: "Ladder",
  idea: "projects first: two-line rows with a ring, the open project shows only its current step.",
  borrows: "Things 3's two-line rows and progress pies, Linear's one-row project header, desktop Home's three panes.",
};

function Phone() {
  const [view, setView] = useState<View>("projects");
  const [open, setOpen] = useState<string | null>(null);
  const header = open ? <ProjectPhoneHeader slug={open} onBack={() => setOpen(null)} /> : <PhoneTitle title="Work" />;
  return (
    <PhoneChrome
      header={header}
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
        <div className="px-4 pt-1">
          <ProjectLadder onOpen={setOpen} />
        </div>
      ) : (
        <PhoneBoard />
      )}
    </PhoneChrome>
  );
}

function Desktop() {
  const [view, setView] = useState<View>("projects");
  const [selected, setSelected] = useState(OPEN_DEFAULT);
  return (
    <DesktopChrome tabs={WORK_TABS} view={view} onView={setView} action="New project">
      {view === "projects" ? (
        <ThreePanes
          left={<ProjectLadder onOpen={setSelected} selected={selected} />}
          centre={<ProjectCentre key={selected} slug={selected} />}
          right={<ProjectSide slug={selected} />}
        />
      ) : (
        <DesktopBoard />
      )}
    </DesktopChrome>
  );
}

export default function Mock() {
  return <FitMock meta={META} phone={<Phone />} desktop={<Desktop />} />;
}
