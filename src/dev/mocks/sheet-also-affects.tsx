import { useMemo } from "react";

import { BacklogSheet } from "@/features/backlog/BacklogSheet";

import { mockSheetItem, SHEET_ALSO_AFFECTS } from "./parked/fixtures";
import { NextBoard } from "./parked/NextBoard";

const noop = () => undefined;

export default function Mock() {
  const item = useMemo(mockSheetItem, []);
  return (
    <>
      <NextBoard foldOpen={false} />
      <BacklogSheet
        item={item}
        rankedCount={6}
        alsoAffects={SHEET_ALSO_AFFECTS}
        onClose={noop}
        onChanged={noop}
        onOpenJob={noop}
        onCardChanged={noop}
      />
    </>
  );
}
