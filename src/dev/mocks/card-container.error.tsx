import { ErrorFixture } from "../cardFixture";

export default function Mock() {
  return <ErrorFixture name="ContainerWidget" isErrorText={"Gateway /homelab/containers/999 failed: 404 Not Found"} badProps={{ vmid: "106", status: 1 }} />;
}
