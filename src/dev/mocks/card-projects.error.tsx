import { ErrorFixture } from "../cardFixture";

export default function Mock() {
  return (
    <ErrorFixture
      name="ProjectsWidget"
      isErrorText={"Sazed /board/projects failed: 502 Bad Gateway\n{\"detail\": \"upstream\"}"}
      badProps={{ projects: [{ slug: 7, title: null, steps: "none" }] }}
    />
  );
}
