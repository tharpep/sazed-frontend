import { useState } from "react";

import { addSnapshot, correctSnapshot, type AccountView } from "@/api/finance";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FinanceSheet } from "./FinanceSheet";
import { parseAmount, shortDate, SOURCE_LABEL } from "./model";
import type { SheetTarget } from "./openSheet";

const CONTROL_CLASS = "h-11 w-full md:h-8";
const SHEET_BUTTON_CLASS = "h-11 text-meta md:h-8";

type ManualTarget = Extract<SheetTarget, { kind: "manual" | "correct" }>;

interface Form {
  accountId: string;
  amount: string;
  asOf: string;
  note: string;
}

function targetKey(target: ManualTarget | null): string | null {
  if (!target) return null;
  return target.kind === "manual" ? `manual:${target.id ?? ""}` : `correct:${target.snapshotId}`;
}

function initialForm(target: ManualTarget, accounts: AccountView[], today: string): Form {
  if (target.kind === "manual") {
    return { accountId: target.id ?? accounts[0]?.id ?? "", amount: "", asOf: today, note: "" };
  }
  const figure = accounts.find((a) => a.id === target.accountId)?.figure;
  const asOf = figure?.snapshot_id === target.snapshotId ? figure.as_of : today;
  return { accountId: target.accountId, amount: "", asOf, note: "" };
}

interface ManualSheetProps {
  target: ManualTarget | null;
  accounts: AccountView[];
  today: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}

export function ManualSheet({ target, accounts, today, open, onOpenChange, onSaved }: ManualSheetProps) {
  const [form, setForm] = useState<Form>({ accountId: "", amount: "", asOf: today, note: "" });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [openedFor, setOpenedFor] = useState<string | null>(null);
  const opening = open ? targetKey(target) : null;
  if (openedFor !== opening) {
    setOpenedFor(opening);
    if (opening && target) {
      setForm(initialForm(target, accounts, today));
      setError(null);
      setSaving(false);
    }
  }

  const correcting = target?.kind === "correct";
  const account = accounts.find((a) => a.id === form.accountId) ?? accounts[0];
  const figure = account?.figure ?? null;
  const value = parseAmount(form.amount);
  const items = accounts.map((a) => ({ value: a.id, label: a.name }));

  const save = async () => {
    if (!target || value === null) return;
    const input = { value, ...(form.asOf ? { as_of: form.asOf } : {}), ...(form.note.trim() ? { note: form.note.trim() } : {}) };
    setSaving(true);
    setError(null);
    try {
      if (target.kind === "correct") await correctSnapshot(target.snapshotId, input);
      else await addSnapshot(form.accountId, input);
      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
    } finally {
      setSaving(false);
    }
  };

  let title = "Type a figure";
  let subtitle: string | undefined;
  if (correcting) {
    title = "Correct this figure";
    subtitle = account?.name;
  } else if (figure) {
    title = "Edit by hand";
    subtitle = `Last: ${SOURCE_LABEL[figure.source_kind].toLowerCase()}, ${shortDate(figure.as_of)}`;
  }

  return (
    <FinanceSheet
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      subtitle={subtitle}
      footer={
        <>
          <Button className={SHEET_BUTTON_CLASS} disabled={value === null || saving} onClick={save}>
            Save
          </Button>
          <Button variant="outline" className={SHEET_BUTTON_CLASS} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
        </>
      }
    >
      {!correcting && (
        <Field>
          <FieldLabel htmlFor="manual-account">Account</FieldLabel>
          <Select items={items} value={form.accountId} onValueChange={(v) => v && setForm({ ...form, accountId: v })}>
            <SelectTrigger id="manual-account" className={CONTROL_CLASS}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {items.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      )}
      <Field>
        <FieldLabel htmlFor="manual-amount">{account?.owed ? "Balance owed" : "Balance"}</FieldLabel>
        <div className="relative">
          <Input
            id="manual-amount"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
            className={`${CONTROL_CLASS} pr-12 font-mono tabular-nums`}
          />
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-caption text-muted-foreground">USD</span>
        </div>
      </Field>
      <Field>
        <FieldLabel htmlFor="manual-asof">As of</FieldLabel>
        <Input
          id="manual-asof"
          type="date"
          value={form.asOf}
          max={today}
          onChange={(e) => setForm({ ...form, asOf: e.target.value })}
          className={CONTROL_CLASS}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="manual-note">Note</FieldLabel>
        <Input
          id="manual-note"
          placeholder="Optional"
          value={form.note}
          onChange={(e) => setForm({ ...form, note: e.target.value })}
          className={CONTROL_CLASS}
        />
      </Field>
      <p className="text-meta text-muted-foreground">Your figure holds until one dated after it arrives.</p>
      {error && <p className="text-meta text-destructive">{error}</p>}
    </FinanceSheet>
  );
}
