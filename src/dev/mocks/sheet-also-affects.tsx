import { BacklogPage } from "@/features/backlog/BacklogPage";

import { MockApi, type MockSetup } from "./parked/MockApi";

const SETUP: MockSetup = { open: { "work:board": { kind: "backlog", id: "affects-1" } } };

export default function Mock() {
  return (
    <MockApi setup={SETUP}>
      <BacklogPage />
    </MockApi>
  );
}
