import { BacklogPage } from "@/features/backlog/BacklogPage";

import { MockApi, type MockSetup } from "./parked/MockApi";

const SETUP: MockSetup = { board: "noneReady" };

export default function Mock() {
  return (
    <MockApi setup={SETUP}>
      <BacklogPage />
    </MockApi>
  );
}
