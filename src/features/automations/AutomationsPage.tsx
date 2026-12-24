import { useCallback, useEffect, useState } from "react";
import { listAutomations, type Automation } from "@/api/automations";
import { errorText } from "@/api/homelab";
import { EmptyState, ListSection, Note, Page, PageBody } from "@/components/system";
import { Button } from "@/components/ui/button";
import { ToolsRow } from "@/components/shell/ToolsRow";
import { useNavStore } from "@/store/navStore";
import { AutomationList } from "./AutomationList";
import { AutomationSheet } from "./AutomationSheet";

const REFRESH_MS = 30_000;

function openAutomation(id: string) {
  useNavStore.getState().openItem({ kind: "automation", id });
}

export function AutomationsPage() {
  const [items, setItems] = useState<Automation[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const navItem = useNavStore((s) => s.open["agents:automations"]);
  const openId = navItem?.kind === "automation" ? navItem.id : null;

  useEffect(() => {
    if (openId) setCreating(false);
  }, [openId]);

  const load = useCallback(async () => {
    try {
      setItems(await listAutomations());
      setError(null);
    } catch (err) {
      setError(errorText(err));
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(() => {
      if (!document.hidden) load();
    }, REFRESH_MS);
    return () => clearInterval(id);
  }, [load]);

  function startCreate() {
    useNavStore.getState().closeItem("automation");
    setCreating(true);
  }

  function close() {
    if (openId) useNavStore.getState().closeItem("automation");
    else setCreating(false);
  }

  function keep(target: string) {
    if (target === "new") startCreate();
    else openAutomation(target);
  }

  return (
    <Page>
      <PageBody className="max-w-3xl gap-4">
        <div className="contents [&>div]:mb-0">
          <ToolsRow action={{ label: "New automation", onClick: startCreate }} />
        </div>

        {error && (
          <Note tone="err" role="alert" lead="Couldn't load automations.">
            <span className="[overflow-wrap:anywhere]">{error}</span>
            {items && " This is the last list that loaded."}
            <Button variant="outline" className="mt-2 flex h-11 desk:h-7" onClick={load}>
              Try again
            </Button>
          </Note>
        )}

        {!items && !error && <LoadingList />}

        {items && items.length === 0 && (
          <EmptyState title="No automations yet">
            Scheduled runs show up here. Ask Sazed something like “every weekday at 8, give me a two-line brief of my
            day”, or tap New automation to set one up.
          </EmptyState>
        )}

        {items && items.length > 0 && <AutomationList items={items} openId={openId} onOpen={openAutomation} />}
      </PageBody>

      <AutomationSheet
        target={openId ?? (creating ? "new" : null)}
        onClose={close}
        onKeep={keep}
        onChanged={load}
      />
    </Page>
  );
}

function LoadingList() {
  return (
    <div role="status">
      <span className="sr-only">Loading automations</span>
      <div aria-hidden="true" className="animate-pulse motion-reduce:animate-none">
        <ListSection>
          {["w-32", "w-52", "w-40"].map((width) => (
            <div key={width} className="flex flex-col gap-2 px-3 py-3 md:px-4">
              <span className={`h-3.5 rounded bg-raised ${width}`} />
              <span className="h-3 w-44 rounded bg-raised" />
              <span className="h-3 w-24 rounded bg-raised" />
            </div>
          ))}
        </ListSection>
      </div>
    </div>
  );
}
