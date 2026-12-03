import { ErrorFixture } from "../cardFixture";

export default function Mock() {
  return <ErrorFixture name="TaskWidget" isErrorText={"tasks_list failed: unknown list \"Groceries\""} badProps={{ tasks: [{ id: "x", title: "No status" }] }} />;
}
