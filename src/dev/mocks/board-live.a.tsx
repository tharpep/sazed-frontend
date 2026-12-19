import { useSearchParams } from "react-router-dom";

import { BesideBoard, FrameMock, FullBoard, PhoneBoard } from "./board-live/frame";

export default function Mock() {
  const [search] = useSearchParams();
  if (!search.has("bare")) return <FrameMock />;
  const view = search.get("view");
  if (view === "beside") return <BesideBoard />;
  if (view === "full") return <FullBoard />;
  return (
    <div className="h-dvh overflow-hidden bg-bg text-ink">
      <PhoneBoard />
    </div>
  );
}
