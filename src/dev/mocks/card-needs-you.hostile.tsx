import { WidgetFixture } from "../cardFixture";
import { needsYouOversized } from "@/mock/cardSamples";

export default function Mock() {
  return <WidgetFixture name="NeedsYouWidget" props={{ ...needsYouOversized, question_total: 0, merge_total: 2, merge_reviewed: 80, working_total: 0 }} />;
}
