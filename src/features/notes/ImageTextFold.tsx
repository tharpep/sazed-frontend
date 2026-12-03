import { Fold } from "@/components/system";
import { Button } from "@/components/ui/button";

interface Props {
  text: string;
  canAdd: boolean;
  busy: boolean;
  onAdd: () => void;
}

/** The text Sazed read in a note's images, with a button that copies it into the note. */
export function ImageTextFold({ text, canAdd, busy, onAdd }: Props) {
  return (
    <Fold title="Text in the image">
      <div className="flex flex-col gap-2">
        <p className="text-body break-words whitespace-pre-line text-ink-2">{text}</p>
        {canAdd && (
          <Button variant="outline" disabled={busy} className="min-h-11 self-start desk:min-h-0" onClick={onAdd}>
            Add to the note
          </Button>
        )}
      </div>
    </Fold>
  );
}
