import { ProjectsPage } from "@/features/projects/ProjectsPage";

import { MockApi, type MockSetup } from "./parked/MockApi";

const SETUP: MockSetup = { parked: "none" };

export default function Mock() {
  return (
    <MockApi setup={SETUP}>
      <ProjectsPage />
    </MockApi>
  );
}
