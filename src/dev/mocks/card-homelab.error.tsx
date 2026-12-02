import { ErrorFixture } from "../cardFixture";

export default function Mock() {
  return <ErrorFixture name="HomelabWidget" isErrorText={"Gateway /homelab/services failed: 502 Bad Gateway"} badProps={{ summary: { up: "all" }, services: null }} />;
}
