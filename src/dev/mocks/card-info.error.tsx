import { ErrorFixture } from "../cardFixture";

export default function Mock() {
  return <ErrorFixture name="InfoCard" isErrorText={"show_card failed: 422 stats has more than 4 items"} badProps={{ title: "Five stats", stats: Array.from({ length: 5 }, (_, i) => ({ label: `s${i}`, value: `${i}` })) }} />;
}
