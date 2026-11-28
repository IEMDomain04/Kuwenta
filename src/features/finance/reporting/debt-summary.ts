import { debtProgress } from '../domain/debts';
import type { Debt, DebtPayment, DebtAddition } from '../domain/types';
export function debtSummary(debts: readonly Debt[], payments: readonly DebtPayment[], additions: readonly DebtAddition[], today: string) {
  const current=debts.filter(row=>row.transactionDate<=today);
  const paid=payments.filter(row=>row.transactionDate<=today), added=additions.filter(row=>row.transactionDate<=today);
  return (['owed','owe'] as const).map(kind=>{
    let total=0n, repaid=0n;
    for(const debt of current.filter(row=>row.kind===kind)) { const progress=debtProgress(debt,paid,added); total+=BigInt(progress.totalBorrowed); repaid+=BigInt(progress.paid); }
    if(total>BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('Debt totals exceed the supported range.');
    return {kind,total:Number(total),paid:Number(repaid),remaining:Number(total-repaid)};
  });
}
