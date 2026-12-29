import { ReturnsPage } from "@/features/returns/ReturnsPage";

import { ReturnMock } from "./return/ReturnMock";

export default function Mock() {
  return (
    <ReturnMock>
      <ReturnsPage />
    </ReturnMock>
  );
}
