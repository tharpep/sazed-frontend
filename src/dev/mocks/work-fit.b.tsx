import { useState } from "react";
import { ChevronLeft, Pencil } from "lucide-react";

import { DesktopChrome, FitMock, PhoneChrome, PhoneIcon, PhoneSheet, PhoneTitle, type FitMeta, type ViewTab } from "./work-fit/frame";
import { projectTitle } from "./work-fit/data";
import {
  DesktopStages,
  NowList,
  PhoneBoard,
  ProjectCentre,
  ProjectChips,
  ProjectLadder,
  ProjectPhoneBody,
  ProjectSide,
} from "./work-fit/parts";

type View = "now" | "projects" | "plans";

const TABS: ViewTab<View>[] = [
  { value: "now", label: "Now" },
  { value: "projects", label: "Projects" },
  { value: "plans", label: "Plans", inert: true },
];

const META: FitMeta = {
  id: "b",
  name: "Stages",
  idea: "work across projects first: one Now list by stage, projects as chips on top; Projects and Board merge.",
  borrows: "Basecamp's card table (in-flight band, Inbox and Done as edge strips), Todoist's one-column phone board, Things 3's rings.",
};

function Phone() {
  const [view, setView] = useState<View>("now");
  const [open, setOpen] = useState<string | null>(null);
  const [inbox, setInbox] = useState(false);
  const sheet = open && (
    <PhoneSheet onClose={() => setOpen(null)}>
      <div className="flex items-center gap-0.5 px-1">
        <PhoneIcon label="Close project" onClick={() => setOpen(null)}>
          <ChevronLeft aria-hidden="true" />
        </PhoneIcon>
        <h2 className="min-w-0 flex-1 truncate text-title font-semibold text-ink">{projectTitle(open)}</h2>
        <PhoneIcon label="Edit project">
          <Pencil aria-hidden="true" />
        </PhoneIcon>
      </div>
      <ProjectPhoneBody key={open} slug={open} />
    </PhoneSheet>
  );
  return (
    <PhoneChrome
      header={
        inbox ? (
          <>
            <PhoneIcon label="Back to Now" onClick={() => setInbox(false)}>
              <ChevronLeft aria-hidden="true" />
            </PhoneIcon>
            <h1 className="min-w-0 flex-1 truncate text-title font-semibold text-ink">Board</h1>
          </>
        ) : (
          <PhoneTitle title="Work" />
        )
      }
      tabs={TABS}
      view={view}
      onView={(v) => {
        setView(v);
        setInbox(false);
      }}
      overlay={sheet}
    >
      {inbox ? (
        <PhoneBoard />
      ) : view === "now" ? (
        <div className="flex flex-col gap-2 px-4 pt-2">
          <ProjectChips onOpen={setOpen} onQuiet={() => setView("projects")} />
          <NowList onInbox={() => setInbox(true)} />
        </div>
      ) : (
        <div className="px-4 pt-1">
          <ProjectLadder onOpen={setOpen} />
        </div>
      )}
    </PhoneChrome>
  );
}

function Desktop() {
  const [view, setView] = useState<View>("now");
  const [open, setOpen] = useState<string | null>(null);
  return (
    <DesktopChrome
      tabs={TABS}
      view={view}
      onView={(v) => {
        setView(v);
        setOpen(null);
      }}
      action="New card"
    >
      {open ? (
        <>
          <section aria-label="Project" className="min-w-0 flex-1 overflow-y-auto">
            <ProjectCentre key={open} slug={open} onBack={() => setOpen(null)} />
          </section>
          <aside className="w-[300px] flex-none overflow-y-auto border-l border-line">
            <ProjectSide slug={open} />
          </aside>
        </>
      ) : view === "now" ? (
        <DesktopStages header={<ProjectChips onOpen={setOpen} />} />
      ) : (
        <div className="min-w-0 flex-1 overflow-y-auto p-6">
          <div className="max-w-[640px]">
            <ProjectLadder onOpen={setOpen} />
          </div>
        </div>
      )}
    </DesktopChrome>
  );
}

export default function Mock() {
  return <FitMock meta={META} phone={<Phone />} desktop={<Desktop />} />;
}
