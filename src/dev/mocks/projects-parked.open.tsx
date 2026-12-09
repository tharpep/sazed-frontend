import { ProjectsPage } from "@/features/projects/ProjectsPage";

import { MockApi, type MockSetup } from "./parked/MockApi";

const SETUP: MockSetup = { parked: "some" };

export default function Mock() {
  return (
    <MockApi setup={SETUP}>
      <ProjectsPage parkedOpen />
    </MockApi>
  );
}
