import { ErrorFixture } from "../cardFixture";

export default function Mock() {
  return (
    <ErrorFixture
      name="StorageWidget"
      isErrorText={"Gateway /homelab/storage failed: 504 Gateway Timeout\nProxmox did not answer"}
      badProps={{ pools: [{ name: "local", total_bytes: "big" }] }}
    />
  );
}
