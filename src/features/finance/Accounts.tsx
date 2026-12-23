import type { AccountView } from "@/api/finance";
import { ListRow, ListSection, SectionHead } from "@/components/system";
import { Button } from "@/components/ui/button";
import { Amount } from "./Masked";
import { ageLong, ageShort, splitAccounts } from "./model";
import { Spark, StaleRing } from "./parts";
import { useOpenSheet } from "./openSheet";

function AccountRow({ account }: { account: AccountView }) {
  const { figure } = account;
  const openSheet = useOpenSheet();
  if (!figure) {
    return (
      <ListRow
        title={account.name}
        description="No figure yet"
        detail={
          <span className="flex flex-wrap gap-2 pt-1.5">
            <Button
              variant="outline"
              className="h-11 text-meta md:h-8"
              onClick={() => openSheet({ kind: "manual", id: account.id })}
            >
              Type it in
            </Button>
          </span>
        }
        value={<span className="text-muted-foreground">—</span>}
      />
    );
  }
  return (
    <ListRow
      leading={account.stale ? <StaleRing /> : undefined}
      title={account.name}
      onClick={() => openSheet({ kind: "account", id: account.id })}
      description={
        <span className={account.stale ? "text-warn" : undefined}>
          <span className="md:hidden">{ageShort(figure)}</span>
          <span className="hidden md:inline">{ageLong(figure)}</span>
        </span>
      }
      value={
        <span className="flex items-center gap-2 pt-0.5 md:gap-3">
          <Spark points={account.history} />
          <Amount plain value={figure.value} className="text-right text-ink md:min-w-24" />
        </span>
      }
    />
  );
}

export function Accounts({ accounts }: { accounts: AccountView[] }) {
  const { held, owed } = splitAccounts(accounts);
  return (
    <section className="flex flex-col gap-3">
      <SectionHead title="Accounts" count={accounts.length} />
      {held.length > 0 && (
        <ListSection>
          {held.map((a) => (
            <AccountRow key={a.id} account={a} />
          ))}
        </ListSection>
      )}
      {owed.length > 0 && (
        <ListSection title="Owed">
          {owed.map((a) => (
            <AccountRow key={a.id} account={a} />
          ))}
        </ListSection>
      )}
    </section>
  );
}
