import { backInHistory, withoutEntry } from "@/nav/history";
import { useNavStore, type ItemsByView } from "@/store/navStore";

const KEY = "agents:runs";
const LIST = "merge:list";

export const listItems = (list: boolean): ItemsByView => (list ? { [KEY]: { kind: "job", id: LIST } } : {});

const write = (list: boolean) => useNavStore.setState({ open: listItems(list) });

export const useListOpen = () => useNavStore((s) => s.open[KEY]?.id === LIST);

export const openList = () => write(true);
export const swapToList = () => withoutEntry(openList);
export const closeList = () => backInHistory(() => write(false));
export const openCard = (id: string) => useNavStore.getState().openSheet({ kind: "backlog", id: id.replace(/^item:/, "") });
