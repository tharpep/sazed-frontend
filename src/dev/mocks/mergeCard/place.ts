import { backInHistory, withoutEntry } from "@/nav/history";
import { useNavStore, type ItemsByView } from "@/store/navStore";

const KEY = "agents:runs";
const LIST = "merge:list";
const CARD = "/card:";

export interface MergePlace {
  list: boolean;
  card: string | null;
}

export function placeItems({ list, card }: MergePlace): ItemsByView {
  if (!list && !card) return {};
  return { [KEY]: { kind: "job", id: `${list ? LIST : "merge:now"}${card ? CARD + card : ""}` } };
}

function read(id: string | undefined): MergePlace {
  const [where, card = null] = (id ?? "").split(CARD);
  return { list: where === LIST, card };
}

const placeNow = () => read(useNavStore.getState().open[KEY]?.id);
const write = (place: MergePlace) => useNavStore.setState({ open: placeItems(place) });

export const usePlace = () => read(useNavStore((s) => s.open[KEY]?.id));

export const openList = () => write({ list: true, card: null });
export const openCard = (card: string) => write({ ...placeNow(), card });
export const swapCard = (card: string) => withoutEntry(() => write({ ...placeNow(), card }));
export const swapToList = () => withoutEntry(openList);
export const closeCard = () => backInHistory(() => write({ ...placeNow(), card: null }));
export const closeList = () => backInHistory(() => write({ list: false, card: null }));
