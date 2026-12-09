import { ProjectsPage } from "@/features/projects/ProjectsPage";

import { MockApi, type MockSetup } from "./parked/MockApi";

const SETUP: MockSetup = { open: { "work:projects": { kind: "project", id: "the-board" } } };

export default function Mock() {
  return (
    <MockApi setup={SETUP}>
      <ProjectsPage />
    </MockApi>
  );
}
