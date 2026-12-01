import { gatewayFetch } from "./client";

export type AccountGroup = "cash" | "investment" | "card" | "loan";
export type SourceKind = "entry" | "edit" | "screenshot" | "statement_email" | "due_email" | "balance_email" | "plaid";
export type Cadence = "monthly" | "annual" | "weekly" | "biweekly";
export type DueKind = "charge" | "statement" | "loan";

export interface Figure {
  snapshot_id: string;
  value: number;
  as_of: string;
  source_kind: SourceKind;
  entered_by: string;
  age_days: number;
}

export interface AccountView {
  id: string;
  name: string;
  ending: string | null;
  institution: string | null;
  group: AccountGroup;
  owed: boolean;
  credit_limit: number | null;
  statement_close_day: number | null;
  statement_due_day: number | null;
  feed_cadence_days: number | null;
  feed_note: string | null;
  active: boolean;
  figure: Figure | null;
  stale: boolean;
  history: { date: string; value: number }[];
}

export interface DueView {
  id: string;
  charge_id: string | null;
  account_id: string | null;
  name: string;
  kind: DueKind;
  due_date: string;
  amount: number | null;
  approx: boolean;
  statement_balance: number | null;
  minimum_due: number | null;
  scheduled_amount: number | null;
  scheduled_on: string | null;
  autopay: boolean;
  source_kind: string;
  cadence: Cadence | null;
  category: string;
}

export interface NetWorthPoint {
  date: string;
  value: number;
  accounts: number;
  joined: string[];
}

export interface MonthLine {
  month: string;
  money_in: number;
  expected_in: number;
  money_out: number;
  unknown_out: number;
}

export interface Overview {
  today: string;
  accounts: AccountView[];
  net_worth: { value: number; accounts: number; series: NetWorthPoint[] };
  dues: DueView[];
  month: MonthLine;
}

export interface Snapshot {
  id: string;
  account_id: string;
  value: number;
  as_of: string;
  source_kind: SourceKind;
  source_ref: string | null;
  entered_by: string;
  confidence: string | null;
  note: string | null;
  superseded_by: string | null;
  rejected_at: string | null;
  created_at: string;
}

export interface RecurringCharge {
  id: string;
  name: string;
  amount: number | null;
  approx: boolean;
  cadence: Cadence;
  billing_day: number | null;
  next_date: string | null;
  category: string;
  kind: "subscription" | "bill" | "loan";
  account_id: string | null;
  autopay: boolean;
  notes: string | null;
  active: boolean;
}

export interface AccountDetail {
  account: AccountView;
  trail: Snapshot[];
  history: { date: string; value: number }[];
  dues: DueView[];
  charges: RecurringCharge[];
}

export interface DueDetail {
  due: DueView;
  history: DueView[];
}

export interface MoneyIn {
  id: string;
  received_on: string;
  amount: number;
  label: string;
  account_id: string | null;
  note: string | null;
}

export interface SnapshotInput {
  value: number;
  as_of?: string;
  note?: string;
}

export interface SavedSnapshot {
  snapshot: Snapshot;
  account: AccountView;
}

export interface CorrectedSnapshot extends SavedSnapshot {
  rejected: Snapshot;
}

export interface MoneyInInput {
  amount: number;
  label: string;
  received_on?: string;
  note?: string;
}

export async function fetchOverview(days = 30): Promise<Overview> {
  return gatewayFetch(`/finance/overview?days=${days}`) as Promise<Overview>;
}

export async function fetchAccount(id: string): Promise<AccountDetail> {
  return gatewayFetch(`/finance/accounts/${encodeURIComponent(id)}`) as Promise<AccountDetail>;
}

export async function fetchDue(id: string): Promise<DueDetail> {
  return gatewayFetch(`/finance/dues/${encodeURIComponent(id)}`) as Promise<DueDetail>;
}

export async function addSnapshot(accountId: string, input: SnapshotInput): Promise<SavedSnapshot> {
  return gatewayFetch(`/finance/accounts/${encodeURIComponent(accountId)}/snapshots`, {
    method: "POST",
    body: JSON.stringify(input),
  }) as Promise<SavedSnapshot>;
}

export async function correctSnapshot(snapshotId: string, input: SnapshotInput): Promise<CorrectedSnapshot> {
  return gatewayFetch(`/finance/snapshots/${encodeURIComponent(snapshotId)}/correct`, {
    method: "POST",
    body: JSON.stringify(input),
  }) as Promise<CorrectedSnapshot>;
}

export async function addMoneyIn(input: MoneyInInput): Promise<MoneyIn> {
  return gatewayFetch("/finance/money-in", { method: "POST", body: JSON.stringify(input) }) as Promise<MoneyIn>;
}
