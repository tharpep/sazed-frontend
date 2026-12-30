import { RunningMock } from "./running/RunningMock";
import { RunningPanel } from "./running/RunningPanel";

export default function Mock() {
  return (
    <RunningMock>
      <RunningPanel />
    </RunningMock>
  );
}
