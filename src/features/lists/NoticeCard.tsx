import type { ReactNode } from "react";

import type { List } from "@/api/lists";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useNavStore } from "@/store/navStore";

import { siteOf, titleOf, type Notice } from "./model";
import { answer, change, openList, takeBack } from "./store";
import { aboutItem, PickList, Picture } from "./views";

const TAP = "h-11 desk:h-8";

function Frame({ picture, title, about, children }: { picture: ReactNode; title: string; about: string; children?: ReactNode }) {
  return (
    <div role="status" className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-2 desk:flex-row desk:items-center desk:gap-3">
      <span className="flex min-w-0 flex-1 items-center gap-3">
        {picture}
        <span className="flex min-w-0 flex-col">
          <span className="line-clamp-2 text-body font-medium text-ink">{title}</span>
          <span className="truncate text-meta text-ink-2">{about}</span>
        </span>
      </span>
      {children}
    </div>
  );
}

const PICTURE = "h-14 w-20 shrink-0 rounded-md";

export function NoticeCard({ notice, lists }: { notice: Notice; lists: List[] }) {
  if (notice.kind === "reading")
    return <Frame picture={<span aria-hidden="true" className={cn(PICTURE, "animate-pulse bg-raised motion-reduce:animate-none")} />} title="Reading the page…" about={siteOf(notice.reading) ?? ""} />;
  if (notice.kind === "ask") {
    const { ask } = notice;
    const likely = lists.filter((l) => ask.lists.includes(l.id)).slice(0, 2);
    const others = lists.filter((l) => !likely.includes(l));
    return (
      <Frame picture={<Picture item={ask} className={PICTURE} />} title={titleOf(ask)} about={siteOf(ask) ?? ""}>
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-meta text-ink-2 phone:flex-1">Which list?</span>
          <Button variant="ghost" className={cn(TAP, "desk:order-last")} onClick={() => void answer(ask.note, null)}>
            None
          </Button>
          <span aria-hidden="true" className="w-full desk:hidden" />
          {likely.map((l) => (
            <Button key={l.id} variant="outline" className={cn(TAP, "max-w-full")} onClick={() => void answer(ask.note, l.id)}>
              <span className="truncate">{l.name}</span>
            </Button>
          ))}
          {others.length > 0 && <PickList label="Another" lists={others} onPick={(id) => void answer(ask.note, id)} />}
        </span>
      </Frame>
    );
  }
  if (notice.kind === "started") {
    const { list, count } = notice;
    return (
      <Frame picture={<Picture item={list.items.find((i) => i.picture) ?? list.items[0]} className={PICTURE} />} title={`Started a list: ${list.name}`} about={`From ${count} links you saved`}>
        <span className="flex items-center justify-end gap-2">
          <Button variant="ghost" className={TAP} onClick={() => void takeBack(list.id)}>
            Undo
          </Button>
          <Button variant="ghost" className={cn(TAP, "text-primary")} onClick={() => openList(list.id)}>
            Open
          </Button>
        </span>
      </Frame>
    );
  }
  const { list, item } = notice;
  const open = () => {
    const nav = useNavStore.getState();
    nav.openItem({ kind: "list", id: list.id });
    nav.setPanel([`item:${item.id}`]);
    void change(list.id, { do: "seen" });
  };
  return (
    <Frame picture={<Picture item={item} className={PICTURE} />} title={titleOf(item)} about={aboutItem(list, item) || (siteOf(item) ?? "")}>
      <span className="flex min-w-0 items-center gap-2">
        <PickList label={`On ${list.name}`} lists={lists} current={list.id} onPick={(to) => to !== list.id && void change(list.id, { do: "move", item: item.id, to })} />
        <Button variant="ghost" className={cn(TAP, "ml-auto")} onClick={() => void change(list.id, { do: "back", item: item.id })}>
          Undo
        </Button>
        <Button variant="ghost" className={cn(TAP, "text-primary")} onClick={open}>
          Open
        </Button>
      </span>
    </Frame>
  );
}
