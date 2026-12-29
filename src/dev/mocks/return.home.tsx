import { HomePage } from "@/features/home/HomePage";

import { ReturnMock } from "./return/ReturnMock";

export default function Mock() {
  return (
    <ReturnMock>
      <HomePage />
    </ReturnMock>
  );
}
