import { ListRow, ListSection, Note, Page, PageBody } from "@/components/system";

const DISPLAY = [
  ["presence", "1. Presence light", "Sazed is a light with a look for listening, thinking and speaking, captions under it, the clock in the corner."],
  ["thread", "2. Thread on the wall", "The last turns of the one conversation are the resting screen, with a While you were out marker."],
  ["ambient", "3. Ambient cards and a voice sheet", "Today's screen plus a From Sazed card; talking raises a sheet from the bottom."],
  ["hybrid", "4. Hybrid", "The thread at rest, an edge glow for each state, today's calendar one swipe up."],
];

// A full load: a client-side move between two mocks never commits under the shared MockPage.
const open = (path: string) => window.location.assign(path);

const CHAT = [
  ["thread", "1. One thread, no list", "Opens straight on the single conversation with day dividers and no New chat."],
  ["tasks", "2. Thread and a Tasks rail", "Jobs, questions and approvals beside the thread; each change posts into it."],
  ["briefs", "3. Stream with briefs", "Sazed's own messages as cards under While you were away, and a mic in the typing box."],
  ["hybrid", "4. Hybrid", "All three together, with old sessions kept as a read-only archive."],
];

export default function Mock() {
  return (
    <Page>
      <PageBody className="flex flex-col gap-6">
        <Note lead="Living Sazed mockups.">
          Canned data only; no real page changed. Display mockups have a state switcher and are sized for the Pixel 4 XL (412 by 869, and
          869 by 412). Chat mockups show desktop here and a phone through the Phone frame.
        </Note>
        <ListSection title="Display">
          {DISPLAY.map(([id, title, description]) => (
            <ListRow key={id} flush wrap title={title} description={description} onClick={() => open(`/dev/mocks/living-display/${id}`)} />
          ))}
        </ListSection>
        <ListSection title="Chat">
          {CHAT.map(([id, title, description]) => (
            <ListRow key={id} flush wrap title={title} description={description} onClick={() => open(`/dev/mocks/living-chat/${id}`)} />
          ))}
        </ListSection>
      </PageBody>
    </Page>
  );
}
