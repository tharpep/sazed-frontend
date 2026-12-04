import { HybridPhone } from "./home-fit/HybridPhone";
import { HomeFitMock } from "./home-fit/HomeFitMock";

export default function Mock() {
  return <HomeFitMock variant="hybrid" name="hybrid, the proposal" phone={<HybridPhone />} />;
}
