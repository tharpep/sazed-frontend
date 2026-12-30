import { NotesPage } from "@/features/notes/NotesPage";

import { ReturnMock } from "./return/ReturnMock";

export default function Mock() {
  return (
    <ReturnMock>
      <NotesPage />
    </ReturnMock>
  );
}
