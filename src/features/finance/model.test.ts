import { describe, expect, it } from "vitest";
import type { AccountGroup, AccountView, Cadence, DueKind, DueView, Figure, SourceKind } from "@/api/finance";
import {
  GROUP_LABEL,
  SHORT_SOURCE,
  SOURCE_LABEL,
  accountLabel,
  ageLong,
  ageShort,
  cadenceLabel,
  chartSeries,
  dueInDays,
  daysBetween,
  isYours,
  monthName,
  netWorthLine,
  parseAmount,
  shortDate,
  splitAccounts,
} from "./model";

function figure(source_kind: SourceKind, age_days: number, as_of = "2026-11-19"): Figure {
  return { snapshot_id: "s1", value: 100, as_of, source_kind, entered_by: "tester", age_days };
}

function account(id: string, group: AccountGroup, over: Partial<AccountView> = {}): AccountView {
  return {
    id,
    name: `Test ${id}`,
    ending: null,
    institution: null,
    group,
    owed: group === "card" || group === "loan",
    credit_limit: null,
    statement_close_day: null,
    statement_due_day: null,
    feed_cadence_days: null,
    feed_note: null,
    active: true,
    figure: figure("entry", 0),
    stale: false,
    history: [],
    ...over,
  };
}

function due(kind: DueKind, cadence: Cadence | null, due_date = "2026-12-05"): DueView {
  return {
    id: "d1",
    charge_id: null,
    account_id: null,
    name: "Test due",
    kind,
    due_date,
    amount: null,
    approx: false,
    statement_balance: null,
    minimum_due: null,
    scheduled_amount: null,
    scheduled_on: null,
    autopay: false,
    source_kind: "entry",
    cadence,
    category: "test",
  };
}

describe("labels", () => {
  it("names every source in full and short form", () => {
    expect(SOURCE_LABEL).toEqual({
      entry: "Your entry",
      edit: "Your edit",
      screenshot: "Screenshot",
      statement_email: "Statement email",
      due_email: "Due reminder email",
      balance_email: "Weekly balance email",
      plaid: "Plaid via Claude",
    });
    expect(SHORT_SOURCE).toEqual({
      ...SOURCE_LABEL,
      statement_email: "Statement",
      balance_email: "Weekly email",
      plaid: "Plaid",
    });
  });

  it("names every group", () => {
    expect(GROUP_LABEL).toEqual({
      cash: "Cash",
      investment: "Investments",
      card: "Credit card",
      loan: "Loan",
    });
  });
});

describe("isYours", () => {
  it("is true for entry and edit only", () => {
    expect(isYours(figure("entry", 0))).toBe(true);
    expect(isYours(figure("edit", 0))).toBe(true);
    expect(isYours(figure("screenshot", 0))).toBe(false);
    expect(isYours(figure("balance_email", 0))).toBe(false);
    expect(isYours(figure("plaid", 0))).toBe(false);
    expect(isYours(null)).toBe(false);
  });
});

describe("dates", () => {
  it("formats a short date", () => {
    expect(shortDate("2026-11-19")).toBe("19 Nov");
    expect(shortDate("2027-01-02")).toBe("2 Jan");
  });

  it("counts whole days across a month end and a year end", () => {
    expect(daysBetween("2026-11-30", "2026-12-01")).toBe(1);
    expect(daysBetween("2026-12-31", "2027-01-01")).toBe(1);
    expect(daysBetween("2026-11-19", "2026-11-19")).toBe(0);
    expect(daysBetween("2026-12-01", "2026-11-30")).toBe(-1);
    expect(daysBetween("2026-03-01", "2026-04-01")).toBe(31);
  });

  it("is not moved by a daylight saving change", () => {
    expect(daysBetween("2026-03-07", "2026-03-09")).toBe(2);
    expect(daysBetween("2026-10-31", "2026-11-02")).toBe(2);
  });

  it("counts days until a due date", () => {
    expect(dueInDays(due("charge", "monthly", "2026-12-05"), "2026-11-30")).toBe(5);
    expect(dueInDays(due("charge", "monthly", "2026-11-28"), "2026-11-30")).toBe(-2);
  });

  it("reads a month name", () => {
    expect(monthName("2027-02")).toBe("February");
    expect(monthName("2026-12")).toBe("December");
  });
});

describe("age lines", () => {
  it("shortens an age", () => {
    expect(ageShort(figure("entry", 0))).toBe("Your entry · today");
    expect(ageShort(figure("statement_email", 3))).toBe("Statement · 3 d");
    expect(ageShort(figure("balance_email", 1))).toBe("Weekly email · 1 d");
    expect(ageShort(figure("plaid", 2))).toBe("Plaid · 2 d");
  });

  it("spells out an age in the singular and the plural", () => {
    expect(ageLong(figure("entry", 0))).toBe("Your entry · today");
    expect(ageLong(figure("screenshot", 1, "2026-11-18"))).toBe("Screenshot · 18 Nov, 1 day ago");
    expect(ageLong(figure("balance_email", 11))).toBe("Weekly balance email · 19 Nov, 11 days ago");
    expect(ageLong(figure("plaid", 0))).toBe("Plaid via Claude · today");
    expect(ageLong(figure("plaid", 2))).toBe("Plaid via Claude · 19 Nov, 2 days ago");
  });
});

describe("accounts", () => {
  it("labels an account with an ending", () => {
    expect(accountLabel(account("a", "investment", { ending: "382" }))).toBe("Ending 382 · Investments");
  });

  it("labels an account with no ending by its group", () => {
    expect(accountLabel(account("a", "card"))).toBe("Credit card");
    expect(accountLabel(account("a", "cash", { ending: "" }))).toBe("Cash");
  });

  it("splits held from owed, investments before cash and cards before loans", () => {
    const input = [
      account("cash1", "cash"),
      account("loan1", "loan"),
      account("inv1", "investment"),
      account("card1", "card"),
      account("cash2", "cash"),
      account("card2", "card"),
      account("inv2", "investment"),
      account("loan2", "loan"),
    ];
    const { held, owed } = splitAccounts(input);
    expect(held.map((a) => a.id)).toEqual(["inv1", "inv2", "cash1", "cash2"]);
    expect(owed.map((a) => a.id)).toEqual(["card1", "card2", "loan1", "loan2"]);
  });

  it("sorts each group by name, ignoring case and reading digits as numbers", () => {
    const named = (id: string, group: AccountGroup, name: string) => account(id, group, { name });
    const { held, owed } = splitAccounts([
      named("a", "investment", "Acme Roth"),
      named("b", "investment", "Acme brokerage"),
      named("c", "cash", "Plan 10"),
      named("d", "cash", "Plan 9"),
      named("e", "card", "Zed card"),
      named("f", "card", "alpha card"),
    ]);
    expect(held.map((a) => a.id)).toEqual(["b", "a", "d", "c"]);
    expect(owed.map((a) => a.id)).toEqual(["f", "e"]);
  });

  it("returns empty groups for no accounts", () => {
    expect(splitAccounts([])).toEqual({ held: [], owed: [] });
  });
});

describe("cadenceLabel", () => {
  it("names each cadence", () => {
    expect(cadenceLabel(due("charge", "monthly"))).toBe("Monthly");
    expect(cadenceLabel(due("charge", "annual"))).toBe("Yearly");
    expect(cadenceLabel(due("charge", "weekly"))).toBe("Weekly");
    expect(cadenceLabel(due("charge", "biweekly"))).toBe("Every two weeks");
  });

  it("falls back on the kind when there is no cadence", () => {
    expect(cadenceLabel(due("statement", null))).toBe("Statement");
    expect(cadenceLabel(due("loan", null))).toBe("Loan");
    expect(cadenceLabel(due("charge", null))).toBe("Once");
  });

  it("prefers the cadence over the kind", () => {
    expect(cadenceLabel(due("statement", "monthly"))).toBe("Monthly");
  });
});

describe("chartSeries", () => {
  it("shortens dates and joins the names of new accounts", () => {
    const series = chartSeries([
      { date: "2026-11-01", value: 10, accounts: 2, joined: [] },
      { date: "2026-11-19", value: 30, accounts: 4, joined: ["Test A", "Test B"] },
      { date: "2026-11-20", value: 35, accounts: 5, joined: ["Test C"] },
    ]);
    expect(series).toEqual([
      { date: "1 Nov", value: 10, accounts: 2 },
      { date: "19 Nov", value: 30, accounts: 4, joined: "Test A, Test B added" },
      { date: "20 Nov", value: 35, accounts: 5, joined: "Test C added" },
    ]);
    expect("joined" in series[0]).toBe(false);
  });
});

describe("netWorthLine", () => {
  it("reads no accounts", () => {
    expect(netWorthLine([])).toBe("No accounts yet");
  });

  it("counts accounts without a figure", () => {
    const accounts = [
      account("a", "cash"),
      account("b", "cash", { figure: null }),
      account("c", "card", { figure: null }),
    ];
    expect(netWorthLine(accounts)).toBe("1 of 3 accounts · 2 without a figure");
  });

  it("gives the age range", () => {
    const accounts = [
      account("a", "cash", { figure: figure("entry", 0) }),
      account("b", "cash", { figure: figure("entry", 35) }),
      account("c", "cash", { figure: figure("entry", 12) }),
    ];
    expect(netWorthLine(accounts)).toBe("3 accounts · today to 35 d old");
  });

  it("gives a range with no account from today", () => {
    const accounts = [
      account("a", "cash", { figure: figure("entry", 2) }),
      account("b", "cash", { figure: figure("entry", 9) }),
    ];
    expect(netWorthLine(accounts)).toBe("2 accounts · 2 to 9 d old");
  });

  it("gives a single age", () => {
    const today = [account("a", "cash"), account("b", "cash")];
    expect(netWorthLine(today)).toBe("2 accounts · today");
    const older = [
      account("a", "cash", { figure: figure("entry", 7) }),
      account("b", "cash", { figure: figure("entry", 7) }),
    ];
    expect(netWorthLine(older)).toBe("2 accounts · 7 d old");
  });
});

describe("parseAmount", () => {
  it.each([
    ["2340", 2340],
    ["2,340", 2340],
    ["$2,340.50", 2340.5],
    ["  2340  ", 2340],
    ["  $2,340.5 ", 2340.5],
    ["0.99", 0.99],
    ["1,234,567", 1234567],
  ])("accepts %j", (text, value) => {
    expect(parseAmount(text)).toBe(value);
  });

  it.each(["", "   ", "-5", "1.234", "abc", "12,34", "$", "1.", ".5", "2340 dollars"])("rejects %j", (text) => {
    expect(parseAmount(text)).toBeNull();
  });
});
