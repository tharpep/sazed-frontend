import { useState } from "react";

import { addMoneyIn } from "@/api/finance";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { FinanceSheet } from "./FinanceSheet";
import { parseAmount } from "./model";

const CONTROL_CLASS = "h-11 w-full md:h-8";
const SHEET_BUTTON_CLASS = "h-11 text-meta md:h-8";

interface Form {
  amount: string;
  label: string;
  receivedOn: string;
  note: string;
}

const blank = (today: string): Form => ({
  amount: "",
  label: "",
  receivedOn: today,
  note: "",
});

interface MoneyInSheetProps {
  today: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}

export function MoneyInSheet({ today, open, onOpenChange, onSaved }: MoneyInSheetProps) {
  const [form, setForm] = useState<Form>(() => blank(today));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [wasOpen, setWasOpen] = useState(false);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) {
      setForm(blank(today));
      setError(null);
      setSaving(false);
    }
  }

  const amount = parseAmount(form.amount);
  const label = form.label.trim();
  const ready = amount !== null && label !== "";

  const save = async () => {
    if (amount === null || label === "") return;
    setSaving(true);
    setError(null);
    try {
      await addMoneyIn({
        amount,
        label,
        ...(form.receivedOn ? { received_on: form.receivedOn } : {}),
        ...(form.note.trim() ? { note: form.note.trim() } : {}),
      });
      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <FinanceSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Type money in"
      footer={
        <>
          <Button className={SHEET_BUTTON_CLASS} disabled={!ready || saving} onClick={save}>
            Save
          </Button>
          <Button variant="outline" className={SHEET_BUTTON_CLASS} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
        </>
      }
    >
      <Field>
        <FieldLabel htmlFor="money-amount">Amount</FieldLabel>
        <div className="relative">
          <Input
            id="money-amount"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
            className={`${CONTROL_CLASS} pr-12 font-mono tabular-nums`}
          />
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-caption text-muted-foreground">
            USD
          </span>
        </div>
      </Field>
      <Field>
        <FieldLabel htmlFor="money-label">Label</FieldLabel>
        <Input
          id="money-label"
          autoComplete="off"
          placeholder="Paycheck"
          value={form.label}
          onChange={(e) => setForm({ ...form, label: e.target.value })}
          className={CONTROL_CLASS}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="money-received">Received on</FieldLabel>
        <Input
          id="money-received"
          type="date"
          value={form.receivedOn}
          max={today}
          onChange={(e) => setForm({ ...form, receivedOn: e.target.value })}
          className={CONTROL_CLASS}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="money-note">Note</FieldLabel>
        <Input
          id="money-note"
          placeholder="Optional"
          value={form.note}
          onChange={(e) => setForm({ ...form, note: e.target.value })}
          className={CONTROL_CLASS}
        />
      </Field>
      {error && <p className="text-meta text-destructive">{error}</p>}
    </FinanceSheet>
  );
}
