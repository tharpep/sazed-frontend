import { useMemo } from "react";

import { Page, PageBody } from "@/components/system";
import { ProjectWidget } from "@/widgets/ProjectWidget";

import { mockProjectDetail } from "./parked/fixtures";

const noop = () => undefined;

export default function Mock() {
  const { affected_by, ...project } = useMemo(mockProjectDetail, []);
  return (
    <Page>
      <PageBody>
        <ProjectWidget {...project} affectedBy={affected_by} onBack={noop} onOpenCard={noop} />
      </PageBody>
    </Page>
  );
}
