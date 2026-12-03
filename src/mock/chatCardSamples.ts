// Made-up data only: this repo is public, so no live service, sender, payee or place names.
import { calendarLong, calendarReal, tasksLong, tasksReal } from "./calendarTaskSamples";

const LONG = "A very long line that keeps going and never stops ".repeat(6).trim();
const day = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const ago = (seconds: number) => new Date(Date.now() - seconds * 1000).toISOString();

const service = (id: string, group: string, up: boolean | null = true) => ({ id, name: id.replace(/-/g, " "), up, group });

const homelab = {
  summary: { up: 9, down: 1, unknown: 0 },
  last_cycle_at: ago(90),
  services: [
    ...["agent-api", "gateway", "console", "notes"].map((id) => service(id, "sazed")),
    ...["media-server", "photo-library", "recipe-box"].map((id) => service(id, "apps")),
    { ...service("request-portal", "apps", false), detail: "HTTP 502", since: ago(12 * 60) },
    ...["dns-filter", "backup"].map((id) => service(id, "infra")),
  ],
};

const message = (n: number, sender: string, subject: string) => ({ id: `mail-${n}`, sender, subject, snippet: "", date: ago(n * 600) });

export type ChatBlock = { component: string; props: Record<string, unknown> };

export const chatCardsReal: ChatBlock[] = [
  { component: "CalendarWidget", props: calendarReal },
  { component: "TaskWidget", props: tasksReal },
  {
    component: "EmailBadge",
    props: { count: 5, messages: [message(1, "Sample Bank <alerts@example.com>", "Your statement is ready"), message(2, "A. Friend <friend@example.com>", "Dinner on Friday?")] },
  },
  {
    component: "FinanceWidget",
    props: {
      upcoming: [
        { name: "Rent", amount: 1450, frequency: "monthly", due_date: day(0), category: "housing" },
        { name: "Phone plan", amount: 35.99, frequency: "monthly", due_date: day(1), category: "bills" },
        { name: "Streaming service", amount: 11.99, frequency: "monthly", due_date: day(5), category: "fun" },
      ],
    },
  },
  { component: "HomelabWidget", props: homelab },
  {
    component: "ConfirmCard",
    props: {
      tool: "send_email",
      title: "Send this email?",
      details: [
        { label: "To", value: "friend@example.com" },
        { label: "Subject", value: "Re: Dinner on Friday?" },
      ],
      expires_at: null,
    },
  },
  { component: "UpcomingWidget", props: { events: calendarReal.events } },
];

export const chatCardsLong: ChatBlock[] = [
  { component: "CalendarWidget", props: calendarLong },
  { component: "TaskWidget", props: tasksLong },
  {
    component: "EmailBadge",
    props: { count: 240, messages: [message(1, `${LONG} <long@example.com>`, LONG), message(2, "noreply@example.com", LONG)] },
  },
  {
    component: "FinanceWidget",
    props: { upcoming: Array.from({ length: 12 }, (_, i) => ({ name: `${LONG} ${i + 1}`, amount: 123456.78, frequency: "monthly", due_date: day(i), category: "bills" })) },
  },
  { component: "HomelabWidget", props: { ...homelab, services: homelab.services.map((s) => ({ ...s, name: `${s.name} ${LONG}` })) } },
  {
    component: "ConfirmCard",
    props: { tool: "send_email", title: LONG, details: [{ label: "Body", value: LONG.repeat(17).slice(0, 5000) }, { label: LONG, value: "short" }], expires_at: ago(60) },
  },
];
