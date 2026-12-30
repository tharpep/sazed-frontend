import { useCallback, useEffect, useRef, useState } from "react";
import { Pencil } from "lucide-react";

import { EmptyState, Page, PageBody } from "@/components/system";
import { Button } from "@/components/ui/button";
import { errorText } from "@/api/homelab";
import { getProject, listProjects, type Project } from "@/api/projects";
import { DetailOnTopContext } from "@/components/shell/detailSlot";
import { ToolsRow } from "@/components/shell/ToolsRow";
import { useNavStore } from "@/store/navStore";
import { CardSheet, openCardSheet } from "@/features/backlog/CardSheet";
import { cardRef } from "@/features/backlog/stages";
import { ProjectPlans } from "@/features/plans/ProjectPlans";
import { useIsMobile } from "@/hooks/useIsMobile";
import { ListFailed, ListLoading, ListSummary } from "./list/ListStates";
import { groupProjects, summaryLine } from "./list/model";
import { ProjectList } from "./list/ProjectList";
import type { MapExtras } from "./map/extras";
import { ProjectMapPage } from "./map/ProjectMapPage";
import { useVisit } from "./map/useVisit";
import { ProjectDispatchRuns } from "./ProjectDispatchRuns";
import { NewProjectForm } from "./NewProjectForm";
import { ProjectEditor } from "./ProjectEditor";
import { useProjectTitles } from "./useProjectTitles";
import { ProjectWidget } from "@/widgets/ProjectWidget";

const REFRESH_MS = 10_000;

export function ProjectsPage({ mapExtras }: { mapExtras?: MapExtras }) {
  const navProject = useNavStore((s) => s.open["work:projects"]);
  const slug = navProject?.kind === "project" ? navProject.id : null;
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [readAt, setReadAt] = useState(0);
  const [, setFailedAt] = useState(0);
  const phone = useIsMobile();
  const visit = useVisit(slug);
  // Tied to the project it was started on, so a project opened from a link or the palette opens
  // read-only even while another was being edited.
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const editing = slug !== null && editingSlug === slug;
  const [listsSlug, setListsSlug] = useState<string | null>(null);
  const [mapless, setMapless] = useState<string | null>(null);
  const unmapped = slug !== null && mapless === slug;
  const drawn = slug !== null && !editing && listsSlug !== slug && !unmapped;
  const [creating, setCreating] = useState(false);
  const [creatingOn, setCreatingOn] = useState(slug);
  if (creatingOn !== slug) {
    setCreatingOn(slug);
    setCreating(false);
    setMapless(null);
    setError(null);
  }
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    try {
      if (slug) {
        const next = await getProject(slug);
        if (id === requestId.current) setProject(next);
      } else {
        const next = await listProjects();
        if (id === requestId.current) {
          setProjects(next);
          setReadAt(Date.now());
        }
      }
      if (id === requestId.current) setError(null);
    } catch (err) {
      if (id === requestId.current) {
        setError(errorText(err));
        setFailedAt(Date.now());
      }
    }
  }, [slug]);

  // Previous data stays on screen while a refetch runs, so a poll never flashes a spinner.
  useEffect(() => {
    let running = false;
    const run = async () => {
      running = true;
      await load();
      running = false;
    };
    run();
    // Never skip a project's own poll: its request has no timeout, so one hang would end them all.
    const tick = () => !document.hidden && (slug || !running) && run();
    const id = setInterval(tick, REFRESH_MS);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("focus", tick);
    };
  }, [load, slug]);

  function open(next: string, edit = false) {
    setProject(null);
    setEditingSlug(edit ? next : null);
    useNavStore.getState().openItem({ kind: "project", id: next });
  }

  function back() {
    setEditingSlug(null);
    useNavStore.getState().closeItem("project");
  }

  const shown = project && project.slug === slug ? project : null;
  const affectedBy = shown?.affected_by ?? [];
  const titles = useProjectTitles(affectedBy.length > 0);

  if (drawn)
    return (
      <Page key="map">
        <PageBody className="max-w-none gap-0 pt-3.5 md:px-7 md:pt-3.5">
          <ProjectMapPage
            key={slug}
            slug={slug}
            visit={visit}
            onBack={back}
            onLists={() => setListsSlug(slug)}
            onEdit={() => setEditingSlug(slug)}
            onNoMap={() => setMapless(slug)}
            extras={mapExtras}
          />
        </PageBody>
      </Page>
    );

  if (!slug) {
    const grouped = projects && groupProjects(projects);
    const listed = grouped !== null && Object.values(grouped).some((g) => g.length > 0);
    return (
      <Page key="list">
        <PageBody className="max-w-[90rem] gap-0 pt-3.5 md:px-7 md:pt-3.5">
          <h2 className="sr-only">Projects</h2>
          <div className="[&>div]:mb-0 [&>div]:min-h-11">
            <ToolsRow
              picker={<ListSummary text={grouped && summaryLine(grouped)} staleSince={projects && error ? readAt : null} />}
              action={creating ? undefined : { label: "New project", onClick: () => setCreating(true) }}
            />
          </div>
          {creating && (
            <div className="mt-2">
              <NewProjectForm
                onCancel={() => setCreating(false)}
                onCreated={(p) => {
                  setCreating(false);
                  open(p.slug, true);
                }}
              />
            </div>
          )}
          {grouped === null ? (
            error ? (
              <ListFailed
                onRetry={() => {
                  setError(null);
                  load();
                }}
              />
            ) : (
              <ListLoading />
            )
          ) : listed ? (
            <ProjectList grouped={grouped} phone={phone} onOpen={(s) => open(s)} />
          ) : (
            <EmptyState title="No projects yet">Projects group a plan's workstreams and their cards.</EmptyState>
          )}
        </PageBody>
        <DetailOnTopContext.Provider value>
          <CardSheet view="work:projects" cards={null} onChanged={load} />
        </DetailOnTopContext.Provider>
      </Page>
    );
  }

  return (
    <Page key="lists">
      <PageBody>
        <ToolsRow
          picker={
            !editing &&
            !unmapped && (
              <Button variant="outline" onClick={() => setListsSlug(null)} className="h-11 text-meta font-normal desk:h-7">
                As map
              </Button>
            )
          }
          action={shown && !editing ? { label: "Edit", icon: Pencil, onClick: () => setEditingSlug(slug) } : undefined}
        />
        {error && <p className="text-meta text-err">Couldn't load projects: {error}</p>}
        {shown ? (
          editing ? (
            <ProjectEditor project={shown} onChanged={load} onDone={() => setEditingSlug(null)} />
          ) : (
            <>
              <ProjectWidget
                {...shown}
                affectedBy={affectedBy.map((a) => ({ ...a, id: cardRef(a.id), home: titles.get(a.home) ?? a.home }))}
                onBack={back}
                onOpenCard={openCardSheet}
              />
              <ProjectPlans project={shown.slug} />
              <ProjectDispatchRuns runs={shown.dispatch_runs ?? []} />
              <CardSheet view="work:projects" cards={shown.workstreams.flatMap((w) => w.cards ?? [])} onChanged={load} />
            </>
          )
        ) : (
          !error && <p className="text-meta text-muted-foreground">Loading…</p>
        )}
        {error && (
          <button
            type="button"
            onClick={back}
            className="inline-flex min-h-11 items-center self-start text-meta text-primary hover:underline sm:min-h-0"
          >
            Back to projects
          </button>
        )}
      </PageBody>
    </Page>
  );
}
