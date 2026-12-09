import { Page, PageBody } from "@/components/system";
import { ProjectsWidget } from "@/widgets/ProjectsWidget";

import { ACTIVE_PROJECTS, PARKED_PROJECTS, quietText } from "./fixtures";

const noop = () => undefined;

export function ProjectsList({ parkedOpen }: { parkedOpen: boolean }) {
  return (
    <Page>
      <PageBody>
        <ProjectsWidget
          projects={ACTIVE_PROJECTS}
          parked={PARKED_PROJECTS.map((project) => ({ project, quiet: quietText(project.last_activity_at) }))}
          parkedOpen={parkedOpen}
          onOpen={noop}
        />
      </PageBody>
    </Page>
  );
}
