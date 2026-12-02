import { ErrorFixture } from "../cardFixture";

export default function Mock() {
  return <ErrorFixture name="JobsWidget" isErrorText={"Sazed /jobs failed: 500 Internal Server Error"} badProps={{ jobs: [{ job_id: 7 }] }} />;
}
