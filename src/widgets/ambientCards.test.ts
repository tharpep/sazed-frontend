import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { WIDGET_CATALOG } from "./catalog";
import { EmailBadge } from "./EmailBadge";
import { FinanceWidget } from "./FinanceWidget";
import { WidgetRenderer } from "./WidgetRenderer";

const event = { id: "e1", title: "Dentist", start: "2026-12-04T15:00:00Z", end: "2026-12-04T16:00:00Z", all_day: false };

describe("cut cards", () => {
  it.each(["UpcomingWidget", "ClockWidget", "WeatherWidget", "GitHubWidget"])("%s left the catalog", (name) => {
    expect(Object.keys(WIDGET_CATALOG)).not.toContain(name);
  });

  it("draw a stored UpcomingWidget block as the one-line fallback instead of throwing", () => {
    const html = renderToStaticMarkup(createElement(WidgetRenderer, { name: "UpcomingWidget", props: { events: [event] } }));
    expect(html).toContain("Couldn&#x27;t show the UpcomingWidget card: not in the widget catalog");
    expect(html).not.toContain("Dentist");
  });

  it("validate an empty props object like any other payload, with no self-fetch", () => {
    const html = renderToStaticMarkup(createElement(WidgetRenderer, { name: "EmailBadge", props: {} }));
    expect(html).toContain("Couldn&#x27;t show the EmailBadge card: count");
  });
});

describe("EmailBadge", () => {
  const msg = (n: number) => ({ id: `m${n}`, subject: `Subject ${n}`, sender: `Sender ${n} <s${n}@example.com>`, snippet: "", date: "" });

  it("show two rows and count the rest of the unread", () => {
    const html = renderToStaticMarkup(createElement(EmailBadge, { count: 9, messages: [msg(1), msg(2), msg(3)] }));
    expect(html).toContain("Sender 1");
    expect(html).not.toContain("Sender 3");
    expect(html).toContain("+7 more");
  });

  it("read as clear with nothing unread", () => {
    expect(renderToStaticMarkup(createElement(EmailBadge, { count: 0, messages: [] }))).toContain("Inbox clear");
  });
});

describe("FinanceWidget", () => {
  const now = new Date(2026, 11, 3, 9).getTime();
  const pay = (name: string, due_date: string) => ({ name, amount: 12.5, frequency: "monthly", due_date, category: "bills" });

  it("show two payments with their day and count the rest", () => {
    const html = renderToStaticMarkup(
      createElement(FinanceWidget, { now, upcoming: [pay("Rent", "2026-12-03"), pay("Phone", "2026-12-04"), pay("Gym", "2026-12-09")] })
    );
    expect(html).toContain("Today");
    expect(html).toContain("Tomorrow");
    expect(html).toContain("$12.5");
    expect(html).not.toContain("Gym");
    expect(html).toContain("+1 more");
  });

  it("say nothing is due on an empty list", () => {
    expect(renderToStaticMarkup(createElement(FinanceWidget, { now, upcoming: [] }))).toContain("Nothing due this week");
  });
});
