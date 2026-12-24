import type { AutomationDetail } from "@/api/automations";

export const BLANK = { name: "", cron: "0 8 * * *", timezone: "America/New_York", prompt: "", notify: true, journal: false, skip: false, enabled: true };

export type AutomationForm = typeof BLANK;

export function toForm(d: AutomationDetail): AutomationForm {
  return {
    name: d.name,
    cron: d.trigger.cron,
    timezone: d.trigger.timezone,
    prompt: d.action.type === "sazed_prompt" ? d.action.prompt : "",
    notify: !!d.outputs.pushover,
    journal: !!d.outputs.journal,
    skip: d.outputs.skip_if_nothing,
    enabled: d.enabled,
  };
}

const asSent = (value: string | boolean) => (typeof value === "string" ? value.trim() : value);

export function hasEdits(form: AutomationForm, saved: AutomationForm): boolean {
  return (Object.keys(saved) as (keyof AutomationForm)[]).some((k) => asSent(form[k]) !== asSent(saved[k]));
}
