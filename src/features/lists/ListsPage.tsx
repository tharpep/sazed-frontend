import { useEffect, useState } from "react";
import { Plus } from "lucide-react";

import type { List } from "@/api/lists";
import { ToolsRow } from "@/components/shell/ToolsRow";
import { EmptyState, Fold, Note } from "@/components/system";
import { Button } from "@/components/ui/button";
import { useNavStore } from "@/store/navStore";

import { noticeOf, standing, summary, titleOf } from "./model";
import { NewList } from "./NewList";
import { NoticeCard } from "./NoticeCard";
import { OneList } from "./OneList";
import { Problem } from "./panels";
import { change, loadLists, openList, startList, stopMaking, useLists } from "./store";
import { useListsFeed } from "./useListsFeed";
import { Picture } from "./views";

const TAP = "h-11 desk:h-8";

function ListFrame({ list, onOpen }: { list: List; onOpen: () => void }) {
  const shown = standing(list);
  const pictured = shown.filter((i) => i.picture);
  return (
    <Button
      variant="ghost"
      onClick={onOpen}
      className="h-auto w-full flex-col items-stretch justify-start gap-3 rounded-lg border border-line bg-surface p-3 text-left font-normal whitespace-normal hover:bg-raised/60 md:p-4"
    >
      <span className="flex flex-col gap-0.5">
        <span className="text-title font-medium text-ink">{list.name}</span>
        <span className="text-meta text-ink-2">{summary(list, true)}</span>
      </span>
      {pictured.length > 0 ? (
        <span className="grid grid-cols-4 gap-2">
          {pictured.slice(-4).map((item) => (
            <Picture key={item.id} item={item} className="h-14 w-full rounded-md desk:h-20" />
          ))}
        </span>
      ) : (
        <span className="line-clamp-2 text-meta text-muted-foreground empty:hidden">{shown.map(titleOf).join(", ")}</span>
      )}
    </Button>
  );
}

function Loading() {
  return (
    <div role="status" aria-label="Loading your lists" className="grid gap-4 desk:grid-cols-2">
      {[0, 1, 2, 3].map((n) => (
        <div key={n} className="h-36 animate-pulse rounded-lg border border-line bg-surface motion-reduce:animate-none" />
      ))}
    </div>
  );
}

function Failed() {
  const [trying, setTrying] = useState(false);
  const again = async () => {
    setTrying(true);
    await loadLists();
    setTrying(false);
  };
  return (
    <div className="flex flex-col items-start gap-3">
      <Note tone="err" lead="Couldn't load your lists." role="alert">
        Nothing is lost. They live in your notes.
      </Note>
      <Button variant="outline" disabled={trying} className={TAP} onClick={() => void again()}>
        {trying ? "Trying…" : "Try again"}
      </Button>
    </div>
  );
}

function PutAway({ lists }: { lists: List[] }) {
  return (
    <Fold title="Put away" summary={lists.length}>
      {lists.map((l) => (
        <div key={l.id} className="flex min-h-11 items-center justify-between gap-3 desk:min-h-9">
          <span className="min-w-0 text-body text-ink-2 [overflow-wrap:anywhere]">{l.name}</span>
          <Button variant="ghost" aria-label={`Bring back ${l.name}`} className={TAP} onClick={() => void change(l.id, { do: "setup", away: false })}>
            Bring back
          </Button>
        </div>
      ))}
    </Fold>
  );
}

function NotHere({ onBack }: { onBack: () => void }) {
  const [looked, setLooked] = useState(false);
  const failed = useLists((s) => s.failed);
  useEffect(() => void loadLists().then(() => setLooked(true)), []);
  if (!looked) return <Loading />;
  return failed ? <Failed /> : <EmptyState title="That list isn't here" action={{ label: "See your lists", onClick: onBack }} />;
}

export function ListsPage() {
  useListsFeed();
  const { data, failed, problem, making } = useLists();
  const asked = useNavStore((s) => s.open["library:lists"]);
  const openId = asked?.kind === "list" ? asked.id : null;
  const list = data?.lists.find((l) => l.id === openId);
  const here = data?.lists.filter((l) => !l.away) ?? [];
  const away = data?.lists.filter((l) => l.away) ?? [];
  const notice = data && noticeOf(data, Date.now());
  useEffect(() => stopMaking, []);
  const back = () => useNavStore.getState().closeItem("list");
  const made = (id: string | null) => {
    stopMaking();
    if (id) openList(id);
  };
  const body = () => {
    if (!data) return failed ? <Failed /> : <Loading />;
    if (list) return <OneList key={list.id} list={list} lists={here} problem={problem} onBack={back} />;
    if (openId) return <NotHere key={openId} onBack={back} />;
    if (making) return <NewList problem={problem} onDone={made} />;
    return (
      <div className="flex flex-col gap-4">
        {problem && <Problem text={problem} />}
        {failed && <p className="text-meta text-warn">Couldn't refresh. These are your lists as they last loaded.</p>}
        {notice && <NoticeCard key={notice.at} notice={notice} lists={here} />}
        {here.length === 0 ? (
          <EmptyState title="No lists yet" action={{ label: "New list", onClick: startList }}>
            Name one and add a few links. Sazed works out the facts to compare, and later links find it by themselves.
          </EmptyState>
        ) : (
          <ul className="grid items-start gap-4 desk:grid-cols-2">
            {here.map((l) => (
              <li key={l.id}>
                <ListFrame list={l} onOpen={() => openList(l.id)} />
              </li>
            ))}
          </ul>
        )}
        {away.length > 0 && <PutAway lists={away} />}
      </div>
    );
  };
  return (
    <div className="h-full overflow-y-auto bg-bg">
      <div className="flex w-full flex-col px-4 py-4 pb-[calc(2rem+var(--view-strip-space,0px)+var(--capture-space,0px))] md:px-8">
        {data && !openId && !making && <ToolsRow action={{ label: "New list", icon: Plus, onClick: startList }} />}
        {body()}
      </div>
    </div>
  );
}
