import { BacklogPage } from "@/features/backlog/BacklogPage";

import { MockApi, type MockSetup } from "./parked/MockApi";

const SETUP: MockSetup = { board: "mixed" };

export default function Mock() {
  return (
    <MockApi setup={SETUP}>
      <BacklogPage notReadyOpen />
    </MockApi>
  );
}
