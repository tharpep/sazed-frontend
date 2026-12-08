import { BriefPhone } from "./home-fit/BriefPhone";
import { HomeFitMock } from "./home-fit/HomeFitMock";

export default function Mock() {
  return <HomeFitMock variant="brief" name="brief, after Claude Duet" phone={<BriefPhone />} />;
}
