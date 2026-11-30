export interface SaverOptions {
  version: () => string;
  save: (text: string, version: string) => Promise<{ version: string }>;
  onSaved: (text: string, version: string) => void;
  onFailed: (err: unknown) => void;
  onBusy: (busy: boolean) => void;
}

export function makeSaver(options: SaverOptions): { push(text: string): void } {
  let busy = false;
  let failed = false;
  let waiting: string | null = null;

  async function run(first: string): Promise<void> {
    let text: string | null = first;
    while (text !== null) {
      let saved: { version: string };
      try {
        saved = await options.save(text, options.version());
      } catch (err) {
        failed = true;
        waiting = null;
        busy = false;
        options.onFailed(err);
        options.onBusy(false);
        return;
      }
      options.onSaved(text, saved.version);
      text = waiting;
      waiting = null;
    }
    busy = false;
    options.onBusy(false);
  }

  return {
    push(text: string): void {
      if (failed) return;
      if (busy) {
        waiting = text;
        return;
      }
      busy = true;
      options.onBusy(true);
      void run(text);
    },
  };
}
