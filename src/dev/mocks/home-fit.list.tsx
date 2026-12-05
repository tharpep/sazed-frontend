import { ListPhone } from "./home-fit/ListPhone";
import { HomeFitMock } from "./home-fit/HomeFitMock";

export default function Mock() {
  return <HomeFitMock variant="list" name="list, after GitHub Mobile" phone={<ListPhone />} />;
}
