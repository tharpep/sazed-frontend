import { TilesPhone } from "./home-fit/TilesPhone";
import { HomeFitMock } from "./home-fit/HomeFitMock";

export default function Mock() {
  return <HomeFitMock variant="tiles" name="tiles, number tiles" phone={<TilesPhone />} />;
}
