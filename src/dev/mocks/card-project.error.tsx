import { ErrorFixture } from "../cardFixture";

export default function Mock() {
  return (
    <ErrorFixture
      name="ProjectWidget"
      isErrorText={"Sazed /board/projects/agent-stack failed: 404 Not Found\n{\"detail\": \"no such project\"}"}
      badProps={{ slug: "agent-stack", title: "Agent stack", steps: "none" }}
    />
  );
}
