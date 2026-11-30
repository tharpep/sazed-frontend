import type { MonthLine as Month } from "@/api/finance";
import { Button } from "@/components/ui/button";
import { Amount, useMask } from "./Masked";
import { monthName } from "./model";

interface MonthLineProps {
  month: Month;
  onTypeMoneyIn: () => void;
}

export function MonthLine({ month, onTypeMoneyIn }: MonthLineProps) {
  const { masked } = useMask();
  const name = monthName(month.month);
  const hasIn = month.money_in > 0;
  const share = hasIn ? Math.min(100, (month.money_out / month.money_in) * 100) : 0;

  return (
    <div className="flex flex-col gap-2">
      <p className="flex flex-wrap items-center gap-x-1 text-meta text-ink-2">
        {hasIn ? (
          <>
            <span className="md:hidden">{name}:</span>
            <Amount value={month.money_in} className="text-meta" />
            <span>in ·</span>
            <Amount value={month.money_out} className="text-meta" />
            <span>
              out
              {month.unknown_out > 0 && `, ${month.unknown_out} amount not known yet`}
            </span>
          </>
        ) : (
          <>
            <span className="md:hidden">{name}: no money in typed yet ·</span>
            <span className="hidden md:inline">No money in typed yet ·</span>
            <Amount value={month.money_out} className="text-meta" />
            <span>out</span>
            <Button variant="outline" className="ml-2 h-11 text-meta md:h-8" onClick={onTypeMoneyIn}>
              Type money in
            </Button>
          </>
        )}
      </p>
      {hasIn && !masked && (
        <div className="h-1.5 w-full rounded-full bg-line">
          <div className="h-full rounded-full bg-ink-2" style={{ width: `${share}%` }} />
        </div>
      )}
    </div>
  );
}
