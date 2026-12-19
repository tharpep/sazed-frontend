import { Fragment, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { Ellipsis, Plus, Search, Settings, StickyNote } from "lucide-react";

import { HUB_ICON, PHONE_BAR } from "@/components/shell/hubMeta";
import { Segmented } from "@/components/system";
import { Button } from "@/components/ui/button";
import { HUB_VIEWS } from "@/nav/hubViews";

export const PHONE = { width: 412, height: 915 };

export interface FitMeta {
  id: "a" | "b" | "c" | "h";
  name: string;
  idea: string;
  borrows: string;
}

type Frame = "phone" | "desktop";

export function FitMock({ meta, phone, desktop }: { meta: FitMeta; phone: ReactNode; desktop: ReactNode }) {
  const [search, setSearch] = useSearchParams();
  if (search.has("bare")) return <div className="h-dvh overflow-hidden bg-bg text-ink">{phone}</div>;

  const frame: Frame = search.get("fit") === "desktop" ? "desktop" : "phone";
  const setFrame = (next: Frame) => {
    const params = new URLSearchParams(search);
    params.set("fit", next);
    setSearch(params, { replace: true });
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-none items-center gap-4 border-b border-line px-4 py-2 md:px-6">
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-body font-medium text-ink">
            {meta.id.toUpperCase()}, {meta.name}: <span className="font-normal text-ink-2">{meta.idea}</span>
          </span>
          <span className="truncate text-caption text-muted">Borrows: {meta.borrows}</span>
        </div>
        <Segmented
          label="Frame"
          value={frame}
          onChange={setFrame}
          options={[
            { value: "phone", label: "Phone" },
            { value: "desktop", label: "Desktop" },
          ]}
        />
      </div>
      {frame === "phone" ? (
        <div className="flex min-h-0 flex-1 justify-center overflow-auto bg-sidebar p-4">
          <iframe
            title={`Work, variant ${meta.id}, on a phone`}
            src={`/dev/mocks/work-fit/${meta.id}?bare`}
            style={{ width: PHONE.width, height: PHONE.height }}
            className="flex-none rounded-xl border border-line bg-bg"
          />
        </div>
      ) : (
        <div className="min-h-0 flex-1">{desktop}</div>
      )}
    </div>
  );
}

export interface ViewTab<T extends string> {
  value: T;
  label: string;
  inert?: boolean;
}

const ICON_BUTTON = "size-11 flex-none rounded-[10px] p-0 text-ink-2 hover:bg-raised hover:text-ink [&_svg:not([class*='size-'])]:size-5";

export function PhoneIcon({ label, onClick, children }: { label: string; onClick?: () => void; children: ReactNode }) {
  return (
    <Button variant="ghost" aria-label={label} className={ICON_BUTTON} onClick={onClick}>
      {children}
    </Button>
  );
}

export function PhoneTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <>
      <h1 className="min-w-0 flex-1 truncate pl-3 text-title font-semibold text-ink">{title}</h1>
      {children}
      <PhoneIcon label="Search">
        <Search aria-hidden="true" />
      </PhoneIcon>
    </>
  );
}

const STRIP_TAB =
  "h-auto min-h-11 min-w-max shrink-0 grow basis-0 rounded-full px-3 text-meta font-normal text-ink-2 hover:bg-transparent hover:text-ink active:not-aria-[haspopup]:translate-y-0 aria-selected:bg-raised aria-selected:font-medium aria-selected:text-ink";

const BAR_SLOT =
  "h-auto min-h-14 min-w-0 flex-col content-center gap-0.5 rounded-none px-0 text-caption font-normal whitespace-nowrap text-muted hover:bg-transparent hover:text-ink aria-[current=page]:font-medium aria-[current=page]:text-ink";
const BAR_PILL = "relative grid h-[26px] w-12 place-items-center rounded-[13px] in-aria-[current=page]:bg-raised [&_svg]:size-5";

interface PhoneChromeProps<T extends string> {
  header: ReactNode;
  tabs: ViewTab<T>[];
  view: T;
  onView: (view: T) => void;
  overlay?: ReactNode;
  children: ReactNode;
}

export function PhoneChrome<T extends string>({ header, tabs, view, onView, overlay, children }: PhoneChromeProps<T>) {
  return (
    <div className="flex h-dvh flex-col bg-bg text-ink">
      <header className="flex h-(--phone-head-h) flex-none items-center gap-0.5 border-b border-line bg-bg pr-1 pl-1">{header}</header>
      <div className="relative min-h-0 flex-1">
        <div className="h-full overflow-y-auto pb-[calc(var(--view-strip-h)+72px)]">{children}</div>
        <Button
          aria-label="Capture"
          className="absolute right-4 bottom-[calc(var(--view-strip-h)+16px)] z-(--z-bar) size-14 rounded-full p-0 shadow-floating [&_svg:not([class*='size-'])]:size-6"
        >
          <Plus aria-hidden="true" />
        </Button>
        <div className="absolute inset-x-0 bottom-0 z-(--z-bar) flex h-(--view-strip-h) items-center bg-bg px-3">
          <div role="tablist" aria-label="Work views" className="flex w-full overflow-x-auto rounded-full border border-line bg-surface p-1">
            {tabs.map((t) => (
              <Button
                key={t.value}
                variant="ghost"
                role="tab"
                aria-selected={t.value === view}
                className={STRIP_TAB}
                onClick={() => !t.inert && onView(t.value)}
              >
                {t.label}
              </Button>
            ))}
          </div>
        </div>
        {overlay}
      </div>
      <nav aria-label="Hubs" className="grid flex-none grid-cols-5 border-t border-line bg-surface">
        {PHONE_BAR.map(({ id, label, icon: Icon }) => (
          <Button key={id} variant="ghost" aria-current={id === "board" ? "page" : undefined} className={BAR_SLOT}>
            <span className={BAR_PILL}>
              <Icon aria-hidden="true" />
              {id === "home" && <b className="absolute -top-0.5 right-0.5 font-mono text-caption leading-none font-medium text-warn">2</b>}
            </span>
            {label}
          </Button>
        ))}
        <Button variant="ghost" className={BAR_SLOT}>
          <span className={BAR_PILL}>
            <Ellipsis aria-hidden="true" />
          </span>
          More
        </Button>
      </nav>
    </div>
  );
}

export function PhoneSheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  return (
    <div className="absolute inset-0 z-(--z-sheet) flex flex-col">
      <Button variant="ghost" aria-label="Close" onClick={onClose} className="h-6 flex-none rounded-none bg-ink/30 p-0 hover:bg-ink/30" />
      <div className="flex min-h-0 flex-1 flex-col rounded-t-xl border-t border-line bg-bg shadow-floating">
        <span className="mx-auto mt-1.5 h-1 w-9 flex-none rounded-full bg-line" aria-hidden="true" />
        <div className="min-h-0 flex-1 overflow-y-auto pb-6">{children}</div>
      </div>
    </div>
  );
}

const RAIL_ITEM =
  "relative grid h-auto w-14 flex-none justify-items-center gap-0.5 rounded-lg px-0 pt-1.5 pb-1 text-caption leading-[14px] font-normal text-muted hover:bg-transparent hover:text-ink aria-[current=page]:bg-surface aria-[current=page]:text-ink dark:aria-[current=page]:bg-raised [&_svg]:size-[18px]";

const TITLE_TAB = "h-auto rounded-md px-2.5 py-1 text-meta font-normal text-ink-2 hover:bg-transparent hover:text-ink aria-selected:bg-raised aria-selected:text-ink";

interface DesktopChromeProps<T extends string> {
  tabs: ViewTab<T>[];
  view: T;
  onView: (view: T) => void;
  action?: string;
  children: ReactNode;
}

export function DesktopChrome<T extends string>({ tabs, view, onView, action, children }: DesktopChromeProps<T>) {
  const entries = [
    ...HUB_VIEWS.map((h) => ({ key: h.id as string, label: h.label as string, Icon: HUB_ICON[h.id] })),
    { key: "notes", label: "Notes", Icon: StickyNote },
  ];
  return (
    <div className="flex h-full min-h-0 bg-sidebar text-ink">
      <nav aria-label="Hubs" className="flex w-(--rail-w) flex-none flex-col items-center gap-0.5 py-2">
        <span className="mt-1 mb-2 grid size-[22px] place-items-center rounded-md bg-ink text-caption font-semibold text-bg" aria-hidden="true">
          S
        </span>
        {entries.map(({ key, label, Icon }) => (
          <Fragment key={key}>
            {key === "notes" && <span className="my-1 h-px w-8 bg-line" aria-hidden="true" />}
            <Button variant="ghost" aria-current={key === "work" ? "page" : undefined} className={RAIL_ITEM}>
              <Icon aria-hidden="true" />
              <span className="max-w-full truncate px-0.5">{label}</span>
              {key === "home" && (
                <b className="absolute top-[3px] right-[7px] font-mono text-caption leading-[14px] font-medium text-warn">2</b>
              )}
            </Button>
          </Fragment>
        ))}
        <span className="flex-1" />
        <Button variant="ghost" className={RAIL_ITEM}>
          <Settings aria-hidden="true" />
          Settings
        </Button>
      </nav>
      <div className="my-2 mr-2 flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-line bg-bg">
        <header className="flex h-(--title-h) min-w-0 flex-none items-center gap-3 border-b border-line pr-3 pl-6">
          <h1 className="text-title font-semibold whitespace-nowrap text-ink">Work</h1>
          <div role="tablist" aria-label="Work views" className="flex gap-0.5 rounded-lg border border-line bg-surface p-0.5">
            {tabs.map((t) => (
              <Button
                key={t.value}
                variant="ghost"
                role="tab"
                aria-selected={t.value === view}
                className={TITLE_TAB}
                onClick={() => !t.inert && onView(t.value)}
              >
                {t.label}
              </Button>
            ))}
          </div>
          <span className="flex-1" />
          {action && (
            <Button variant="outline" size="sm" className="h-7 rounded-[7px] font-normal">
              {action}
            </Button>
          )}
          <Button variant="outline" size="sm" className="h-[30px] gap-1.5 rounded-lg">
            <Plus aria-hidden="true" />
            Capture
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-[30px] w-[168px] justify-start gap-2 rounded-lg pr-1.5 pl-2 font-normal text-muted hover:text-ink"
          >
            <Search aria-hidden="true" />
            <span className="flex-1 text-left">Search</span>
            <kbd className="rounded border border-line px-1 font-mono text-caption text-muted">Ctrl K</kbd>
          </Button>
        </header>
        <div className="flex min-h-0 flex-1 overflow-hidden">{children}</div>
      </div>
    </div>
  );
}

export const WORK_TABS: ViewTab<"projects" | "board" | "plans">[] = [
  { value: "projects", label: "Projects" },
  { value: "board", label: "Board" },
  { value: "plans", label: "Plans", inert: true },
];
