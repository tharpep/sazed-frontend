import { CardAnswer, CardFrame, CardHeader, MoreLine, Num } from "./card/frame";
import { openLink } from "./card/links";
import { Square, Squares, TONE_TEXT, type Tone } from "./card/marks";
import { plural, secondsSince, span } from "./card/units";

interface HomelabService {
  id: string;
  name: string;
  up?: boolean | null;
  in_maintenance?: boolean | null;
  group?: string | null;
  container?: number | null;
  lifecycle?: string | null;
  detail?: string | null;
  since?: string | null;
  open_url?: string | null;
}

interface HomelabWidgetProps {
  summary: { up: number; down: number; unknown: number };
  services: HomelabService[];
  last_cycle_at?: string | null;
}

const GROUP_ORDER = ["sazed", "apps", "infra"];
const GROUP_ROWS = 3;
const SQUARES_PER_GROUP = 20;
const DOWN_ROWS = 2;

type State = "up" | "down" | "maintenance" | "planned" | "unknown";

const SQUARE: Record<State, Tone | "none"> = { up: "ok", down: "err", maintenance: "warn", planned: "none", unknown: "none" };

export function serviceState(s: HomelabService): State {
  if (s.lifecycle === "planned") return "planned";
  if (s.in_maintenance) return "maintenance";
  if (s.up === false) return "down";
  return s.up ? "up" : "unknown";
}

/** Services by group in the console's order (sazed, apps, infra, then the rest by name). */
export function serviceGroups(services: readonly HomelabService[]): [string, HomelabService[]][] {
  const groups = new Map<string, HomelabService[]>();
  for (const s of services) {
    const g = s.group || "other";
    groups.set(g, [...(groups.get(g) ?? []), s]);
  }
  const rank = (g: string) => (GROUP_ORDER.includes(g) ? GROUP_ORDER.indexOf(g) : GROUP_ORDER.length);
  return [...groups].sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b));
}

/** A group's squares in order, or, when cut, its problems first so a cut never hides one. */
function squaresOf(list: HomelabService[]): HomelabService[] {
  if (list.length <= SQUARES_PER_GROUP) return list;
  const rank = (s: HomelabService) => (serviceState(s) === "up" ? 1 : 0);
  return [...list].sort((a, b) => rank(a) - rank(b)).slice(0, SQUARES_PER_GROUP);
}

const hasProblem = (list: HomelabService[]) => list.some((s) => ["down", "maintenance"].includes(serviceState(s)));

/** The groups that fit, those with a problem first, drawn in their usual order. */
export function keptGroups(groups: [string, HomelabService[]][]): [string, HomelabService[]][] {
  const kept = [...groups].sort((a, b) => Number(hasProblem(b[1])) - Number(hasProblem(a[1]))).slice(0, GROUP_ROWS);
  return groups.filter((g) => kept.includes(g));
}

/** The answer line: what is down, else how many are up, with the counts that qualify it. */
export function homelabAnswer({ summary, services }: HomelabWidgetProps): { text: string; tail: string | undefined; tone: Tone | null } {
  const states = services.map(serviceState);
  const count = (st: State) => states.filter((x) => x === st).length;
  const down = services.filter((s) => serviceState(s) === "down");
  const live = services.length ? services.length - count("planned") : summary.up + summary.down + summary.unknown;
  const up = services.length ? count("up") : summary.up;
  const downCount = services.length ? down.length : summary.down;
  const extras = [
    count("maintenance") && `${count("maintenance")} in maintenance`,
    count("unknown") && `${count("unknown")} unknown`,
    count("planned") && `${count("planned")} planned`,
  ].filter(Boolean);
  if (!live) return { text: "No services reported", tail: undefined, tone: null };
  if (!downCount) {
    const text = up === live ? `All ${plural(live, "service", "services")} up` : `${up} of ${live} services up`;
    return { text, tail: extras.join(" · ") || undefined, tone: null };
  }
  const text = downCount === 1 && down[0] ? `${down[0].name} is down` : `${downCount} services down`;
  return { text, tail: [`${up} of ${live} up`, ...extras].join(" · "), tone: "err" };
}

/** Is everything up: one square per service by group, and each down service spelled out with a console link. */
export function HomelabWidget(props: HomelabWidgetProps) {
  const { services, last_cycle_at } = props;
  const answer = homelabAnswer(props);
  const groups = serviceGroups(services);
  const shownGroups = keptGroups(groups);
  const hiddenGroups = groups.filter((g) => !shownGroups.includes(g));
  const down = services.filter((s) => serviceState(s) === "down");
  const checked = secondsSince(last_cycle_at);

  return (
    <CardFrame>
      <CardHeader right={checked != null ? `checked ${span(checked)} ago` : undefined}>Homelab</CardHeader>
      <CardAnswer className={answer.tone ? TONE_TEXT[answer.tone] : undefined} tail={answer.tail}>
        {answer.text}
      </CardAnswer>

      {shownGroups.length > 0 && (
        <div className="grid grid-cols-[minmax(0,auto)_minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-1.5">
          {shownGroups.map(([group, list]) => {
            const live = list.filter((s) => serviceState(s) !== "planned");
            const extra = list.length - SQUARES_PER_GROUP;
            return (
              <div key={group} className="contents">
                <span className="max-w-20 truncate text-caption text-card-ink-3">{group}</span>
                <Squares>
                  {squaresOf(list).map((s) => (
                    <Square key={s.id} tone={SQUARE[serviceState(s)]} title={`${s.name}: ${serviceState(s)}`} />
                  ))}
                  {extra > 0 && <span className="text-caption leading-3.5 text-card-ink-3">+{extra}</span>}
                </Squares>
                <Num className="text-card-ink-3">
                  {live.filter((s) => serviceState(s) === "up").length}/{live.length}
                </Num>
              </div>
            );
          })}
        </div>
      )}
      {hiddenGroups.length > 0 && (
        <MoreLine className="truncate">
          +{plural(hiddenGroups.length, "more group", "more groups")}:{" "}
          {hiddenGroups.map(([g, list]) => `${g} ${list.filter((s) => serviceState(s) === "up").length}/${list.filter((s) => serviceState(s) !== "planned").length}`).join(", ")}
        </MoreLine>
      )}

      {down.slice(0, DOWN_ROWS).map((s) => (
        <DownRow key={s.id} service={s} />
      ))}
      {down.length > DOWN_ROWS && <MoreLine>+{down.length - DOWN_ROWS} more down</MoreLine>}
    </CardFrame>
  );
}

function DownRow({ service: s }: { service: HomelabService }) {
  const since = secondsSince(s.since);
  const link = s.open_url ? openLink("Open", s.open_url, "service", s.id) : null;
  const facts = [s.detail, s.container != null && `CT ${s.container}`, since != null && `down ${span(since)}`].filter(Boolean).join(" · ");
  return (
    <div className="mt-2 flex min-w-0 items-center gap-2.5 rounded-lg bg-card-err-tint px-2.5 py-1.5">
      <span className="line-clamp-2 min-w-0 flex-1 [overflow-wrap:anywhere]">
        <b className="font-semibold text-card-err-on-tint">{s.name}</b>
        {facts && <span className="text-caption text-card-ink-2"> {facts}</span>}
      </span>
      {link?.safe && (
        <a
          href={link.href}
          target="_blank"
          rel="noreferrer"
          className="relative flex-none text-meta text-card-info no-underline after:absolute after:-inset-x-2 after:-inset-y-3.5 after:content-[''] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-card-info-fill"
        >
          Open in console
        </a>
      )}
    </div>
  );
}
