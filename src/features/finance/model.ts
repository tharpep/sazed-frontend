import type {
  AccountGroup,
  AccountView,
  DueView,
  Figure,
  NetWorthPoint,
  SourceKind,
} from "@/api/finance";

export const SOURCE_LABEL: Record<SourceKind, string> = {
  entry: "Your entry",
  edit: "Your edit",
  screenshot: "Screenshot",
  statement_email: "Statement email",
  due_email: "Due reminder email",
  balance_email: "Weekly balance email",
  plaid: "Plaid via Claude",
};

export const SHORT_SOURCE: Record<SourceKind, string> = {
  ...SOURCE_LABEL,
  statement_email: "Statement",
  balance_email: "Weekly email",
  plaid: "Plaid",
};

export const GROUP_LABEL: Record<AccountGroup, string> = {
  cash: "Cash",
  investment: "Investments",
  card: "Credit card",
  loan: "Loan",
};

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const CADENCE_LABEL = {
  monthly: "Monthly",
  annual: "Yearly",
  weekly: "Weekly",
  biweekly: "Every two weeks",
} as const;

const AMOUNT = /^\$?\s*(\d{1,3}(,\d{3})+|\d+)(\.\d{1,2})?$/;

export function isYours(figure: Figure | null): boolean {
  return figure !== null && (figure.source_kind === "entry" || figure.source_kind === "edit");
}

function parts(iso: string): [number, number, number] {
  const [y, m, d] = iso.split("-").map(Number);
  return [y, m, d];
}

export function shortDate(iso: string): string {
  const [, m, d] = parts(iso);
  return `${d} ${MONTHS[m - 1].slice(0, 3)}`;
}

export function daysBetween(from: string, to: string): number {
  const [fy, fm, fd] = parts(from);
  const [ty, tm, td] = parts(to);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000);
}

export function ageShort(figure: Figure): string {
  const source = SHORT_SOURCE[figure.source_kind];
  return figure.age_days === 0 ? `${source} · today` : `${source} · ${figure.age_days} d`;
}

export function ageLong(figure: Figure): string {
  const source = SOURCE_LABEL[figure.source_kind];
  if (figure.age_days === 0) return `${source} · today`;
  const unit = figure.age_days === 1 ? "day" : "days";
  return `${source} · ${shortDate(figure.as_of)}, ${figure.age_days} ${unit} ago`;
}

export function accountLabel(account: AccountView): string {
  const group = GROUP_LABEL[account.group];
  return account.ending ? `Ending ${account.ending} · ${group}` : group;
}

export function splitAccounts(accounts: AccountView[]): { held: AccountView[]; owed: AccountView[] } {
  const inGroup = (group: AccountGroup) =>
    accounts
      .filter((a) => a.group === group)
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base", numeric: true }));
  return {
    held: [...inGroup("investment"), ...inGroup("cash")],
    owed: [...inGroup("card"), ...inGroup("loan")],
  };
}

export function cadenceLabel(due: DueView): string {
  if (due.cadence) return CADENCE_LABEL[due.cadence];
  if (due.kind === "statement") return "Statement";
  if (due.kind === "loan") return "Loan";
  return "Once";
}

export function dueInDays(due: DueView, today: string): number {
  return daysBetween(today, due.due_date);
}

export function chartSeries(
  points: NetWorthPoint[],
): { date: string; value: number; accounts: number; joined?: string }[] {
  return points.map((p) => ({
    date: shortDate(p.date),
    value: p.value,
    accounts: p.accounts,
    ...(p.joined.length > 0 ? { joined: `${p.joined.join(", ")} added` } : {}),
  }));
}

function ageWord(days: number): string {
  return days === 0 ? "today" : `${days} d old`;
}

export function netWorthLine(accounts: AccountView[]): string {
  const total = accounts.length;
  if (total === 0) return "No accounts yet";
  const ages = accounts.flatMap((a) => (a.figure ? [a.figure.age_days] : []));
  if (ages.length < total) {
    return `${ages.length} of ${total} accounts · ${total - ages.length} without a figure`;
  }
  const youngest = Math.min(...ages);
  const oldest = Math.max(...ages);
  if (youngest === oldest) return `${total} accounts · ${ageWord(youngest)}`;
  return `${total} accounts · ${youngest === 0 ? "today" : youngest} to ${oldest} d old`;
}

export function parseAmount(text: string): number | null {
  const match = AMOUNT.exec(text.trim());
  if (!match) return null;
  return Number(text.trim().replace(/[$,\s]/g, ""));
}

export function monthName(month: string): string {
  return MONTHS[Number(month.split("-")[1]) - 1];
}
