import { ErrorFixture } from "../cardFixture";

export default function Mock() {
  return <ErrorFixture name="JobWidget" isErrorText={"Sazed /jobs/{id} failed: 404 Job not found"} badProps={{ status: 1, kind: "code_task" }} />;
}
