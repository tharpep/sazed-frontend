import { DisplayPage } from "@/features/display/DisplayPage";

import { ReturnMock } from "./return/ReturnMock";

export default function Mock() {
  return (
    <ReturnMock>
      <DisplayPage />
    </ReturnMock>
  );
}
