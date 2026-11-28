import type { FinanceDatabase } from './database';
import { validatePaymentsDue, validatePaymentDue, type PaymentDue } from '../domain/payments-due';
import { followingPayday } from '../domain/scheduled-income';
import { philippineDateTime, isValidDate } from '../domain/dates';
import { listAccounts } from './accounts';
import { listTransactions, getTransaction } from './transactions';
import { calculateFinanceSummary } from '../domain/calculations';
import { validateDraft } from '../domain/validation';
import type { TransactionDraft } from '../domain/types';

export async function listPaymentsDue(db: FinanceDatabase): Promise<PaymentDue[]> {
  const saved=await db.getFirstAsync<{value:string}>("SELECT value FROM preferences WHERE key = 'paymentsDue'");
  return saved?validatePaymentsDue(JSON.parse(saved.value)):[];
}
export async function writePaymentsDue(db: FinanceDatabase, rows: readonly PaymentDue[]) {
  await db.runAsync("INSERT INTO preferences(key,value) VALUES ('paymentsDue',?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",JSON.stringify(validatePaymentsDue(rows)));
}
export async function savePaymentDue(db: FinanceDatabase, payment: PaymentDue, creating: boolean) {
  validatePaymentDue(payment);
  await db.withExclusiveTransactionAsync(async tx=>{
    const rows=await listPaymentsDue(tx), original=rows.find(row=>row.id===payment.id);
    if(creating?!!original:!original) throw new Error('This payment has changed. Reopen it and try again.');
    if(original?.completed!==payment.completed) throw new Error('Completed payments cannot be reopened by editing. Add a new payment instead.');
    const account=(await listAccounts(tx)).find(row=>row.id===payment.accountId);
    if(!account||account.archived) throw new Error('Choose an active paying account.');
    await writePaymentsDue(tx,creating?[...rows,payment]:rows.map(row=>row.id===payment.id?payment:row));
  });
}
export async function deletePaymentDue(db: FinanceDatabase, id: string) {
  await db.withExclusiveTransactionAsync(async tx=>{await writePaymentsDue(tx,(await listPaymentsDue(tx)).filter(row=>row.id!==id));});
}
/** Record the actual expense and advance/finish the expectation atomically. Paying early is allowed. */
export async function processPaymentDue(db: FinanceDatabase, id: string, expectedDate: string, paid?: {amount:number;accountId:string;date:string;time:string}, now=new Date()) {
  const today=philippineDateTime(now).transactionDate;
  await db.withExclusiveTransactionAsync(async tx=>{
    const rows=await listPaymentsDue(tx), payment=rows.find(row=>row.id===id);
    if(!payment||payment.completed||payment.dueDate!==expectedDate) throw new Error('This payment has changed or has already been handled.');
    if(paid){
      if(!isValidDate(paid.date)||paid.date>today) throw new Error('Choose the day you paid, no later than today.');
      const draft:TransactionDraft={type:'EXPENSE',category:payment.category,amount:paid.amount,accountId:paid.accountId,transactionDate:paid.date,transactionTime:paid.time,notes:payment.name};
      const accounts=await listAccounts(tx), account=accounts.find(row=>row.id===paid.accountId);
      if(!account) throw new Error('Choose an active paying account.');
      validateDraft(draft,account);
      const recordId='payment-'+payment.id+'-'+expectedDate;
      if(await getTransaction(tx,recordId)) throw new Error('This payment is already recorded.');
      const timestamp=now.toISOString();
      await tx.runAsync('INSERT INTO transactions(id,accountId,type,amount,category,transactionDate,transactionTime,notes,createdAt,updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?)',recordId,draft.accountId,draft.type,draft.amount,draft.category,draft.transactionDate,draft.transactionTime,draft.notes!,timestamp,timestamp);
      calculateFinanceSummary(accounts,await listTransactions(tx),paid.date.slice(0,7));
    }
    const next:PaymentDue=payment.frequency==='monthly'?{...payment,dueDate:followingPayday(payment.dueDate,payment.dayOfMonth)}:{...payment,completed:paid?'paid':'skipped'};
    await writePaymentsDue(tx,rows.map(row=>row.id===id?next:row));
  });
}
