import { HomeFitMock } from "./home-fit/HomeFitMock";
import { WatchPhone } from "./home-fit/WatchPhone";

export default function Mock() {
  return <HomeFitMock variant="watch" name="watch and capture, no approvals" phone={<WatchPhone />} />;
}
