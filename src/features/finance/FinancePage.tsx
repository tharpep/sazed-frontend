import { useCallback, useEffect, useState } from "react";

import { fetchOverview, type Overview } from "@/api/finance";
import { EmptyState, Note, Page, PageBody, SectionHead } from "@/components/system";
import { Button } from "@/components/ui/button";
import { Accounts } from "./Accounts";
import { AccountSheet } from "./AccountSheet";
import { BillSheet } from "./BillSheet";
import { DueSection, NextDueChip } from "./DueTimeline";
import { ManualSheet } from "./ManualSheet";
import { MaskProvider } from "./Masked";
import { MoneyInSheet } from "./MoneyInSheet";
import { MonthLine } from "./MonthLine";
import { monthName } from "./model";
import { NetWorth } from "./NetWorth";
import { OpenSheetContext, type SheetTarget } from "./openSheet";
import { Toolbar } from "./Toolbar";

const PHONE_DAYS = 14;
const PHONE_ROWS = 3;
const DESK_DAYS = 30;
const DESK_ROWS = 7;

function Body({ overview, onTypeMoneyIn }: { overview: Overview; onTypeMoneyIn: () => void }) {
  const { accounts, dues, today, month } = overview;
  if (accounts.length === 0) {
    return <EmptyState title="No accounts yet">Add them in chat, for example "add my checking account".</EmptyState>;
  }
  return (
    <div className="flex flex-col gap-5 md:grid md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] md:items-start md:gap-8">
      <div className="contents md:flex md:flex-col md:gap-5">
        <div className="order-1">
          <NetWorth overview={overview} />
          <div className="mt-3 md:hidden">
            <MonthLine month={month} onTypeMoneyIn={onTypeMoneyIn} />
          </div>
        </div>
        {dues.length > 0 && (
          <div className="order-2 flex md:hidden">
            <NextDueChip due={dues[0]} today={today} />
          </div>
        )}
        <div className="order-3">
          <Accounts accounts={accounts} />
        </div>
      </div>
      <div className="contents md:flex md:flex-col md:gap-5">
        <section className="hidden flex-col gap-3 md:flex">
          <SectionHead title={monthName(month.month)} />
          <MonthLine month={month} onTypeMoneyIn={onTypeMoneyIn} />
        </section>
        {dues.length > 0 && (
          <>
            <DueSection
              days={PHONE_DAYS}
              dues={dues}
              initial={PHONE_ROWS}
              today={today}
              className="order-4 flex md:hidden"
            />
            <DueSection days={DESK_DAYS} dues={dues} initial={DESK_ROWS} today={today} className="hidden md:flex" />
          </>
        )}
      </div>
    </div>
  );
}

function FinanceScreen() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [target, setTarget] = useState<SheetTarget | null>(null);
  const [open, setOpen] = useState(false);
  const [moneyOpen, setMoneyOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(() => {
    fetchOverview(DESK_DAYS).then(
      (next) => {
        setOverview(next);
        setError(null);
      },
      (err: unknown) => setError(err instanceof Error ? err.message : "Could not load")
    );
  }, []);

  useEffect(load, [load]);

  const openSheet = useCallback((next: SheetTarget) => {
    setTarget(next);
    setOpen(true);
  }, []);

  const saved = () => {
    load();
    setReloadKey((key) => key + 1);
  };

  const showing = (...kinds: SheetTarget["kind"][]) => open && target !== null && kinds.includes(target.kind);
  const manual = target?.kind === "manual" || target?.kind === "correct" ? target : null;

  return (
    <OpenSheetContext.Provider value={openSheet}>
      {error && (
        <Note tone="err" lead="Could not load Finance." role="alert" className="flex items-center gap-3">
          <span className="min-w-0 flex-1">{error}</span>
          <Button variant="outline" className="h-11 text-meta md:h-8" onClick={load}>
            Retry
          </Button>
        </Note>
      )}
      {overview ? (
        <>
          <Toolbar />
          <Body overview={overview} onTypeMoneyIn={() => setMoneyOpen(true)} />
          <AccountSheet
            accountId={target?.kind === "account" ? target.id : null}
            open={showing("account")}
            onOpenChange={setOpen}
            reloadKey={reloadKey}
          />
          <ManualSheet
            target={manual}
            accounts={overview.accounts}
            today={overview.today}
            open={showing("manual", "correct")}
            onOpenChange={setOpen}
            onSaved={saved}
          />
          <MoneyInSheet today={overview.today} open={moneyOpen} onOpenChange={setMoneyOpen} onSaved={load} />
          <BillSheet
            dueId={target?.kind === "bill" ? target.id : null}
            open={showing("bill")}
            onOpenChange={setOpen}
            today={overview.today}
          />
        </>
      ) : (
        !error && <p className="text-meta text-muted-foreground">Loading…</p>
      )}
    </OpenSheetContext.Provider>
  );
}

export function FinancePage() {
  return (
    <MaskProvider>
      <Page>
        <PageBody>
          <FinanceScreen />
        </PageBody>
      </Page>
    </MaskProvider>
  );
}
