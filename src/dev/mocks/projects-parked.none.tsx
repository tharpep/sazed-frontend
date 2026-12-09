import { ProjectsPage } from "@/features/projects/ProjectsPage";

import { MockApi, type MockSetup } from "./parked/MockApi";

const SETUP: MockSetup = { parked: false };

export default function Mock() {
  return (
    <MockApi setup={SETUP}>
      <ProjectsPage />
    </MockApi>
  );
}
