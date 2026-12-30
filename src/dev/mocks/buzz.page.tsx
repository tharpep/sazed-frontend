import { BuzzesPage } from "@/features/buzzes/BuzzesPage";

import { BuzzMock } from "./buzz/BuzzMock";

export default function Mock() {
  return (
    <BuzzMock>
      <BuzzesPage />
    </BuzzMock>
  );
}
