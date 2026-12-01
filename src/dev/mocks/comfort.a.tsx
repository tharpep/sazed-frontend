import { ComfortMock } from "./comfort/ComfortMock";
import { VARIANTS } from "./comfort/model";

export default function Mock() {
  return <ComfortMock variant={VARIANTS.a} />;
}
