import type { FinanceDatabase } from './database';
import { validateIncomeSchedules, validateScheduledIncome, followingPayday, type ScheduledIncome } from '../domain/scheduled-income';
import { philippineDateTime, isValidDate } from '../domain/dates';
import { listAccounts } from './accounts';
import { listTransactions, getTransaction } from './transactions';
import { calculateFinanceSummary } from '../domain/calculations';
import { validateDraft } from '../domain/validation';
import type { TransactionDraft } from '../domain/types';

export async function listScheduledIncome(db: FinanceDatabase): Promise<ScheduledIncome[]> {
  const saved = await db.getFirstAsync<{ value: string }>("SELECT value FROM preferences WHERE key = 'scheduledIncome'");
  return saved ? validateIncomeSchedules(JSON.parse(saved.value)) : [];
}
export async function writeIncomeSchedules(db: FinanceDatabase, rows: readonly ScheduledIncome[]) {
  const value = JSON.stringify(validateIncomeSchedules(rows));
  await db.runAsync("INSERT INTO preferences(key,value) VALUES ('scheduledIncome',?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",value);
}
export async function saveScheduledIncome(db: FinanceDatabase, schedule: ScheduledIncome, creating: boolean) {
  validateScheduledIncome(schedule);
  await db.withExclusiveTransactionAsync(async tx => {
    const rows = await listScheduledIncome(tx);
    const original = rows.find(row => row.id === schedule.id);
    if (creating ? !!original : !original) throw new Error('This income schedule has changed. Reopen it and try again.');
    const accounts = await listAccounts(tx);
    if (!accounts.some(row => row.id === schedule.accountId && !row.archived)) throw new Error('Choose an active receiving account.');
    await writeIncomeSchedules(tx, creating ? [...rows,schedule] : rows.map(row => row.id === schedule.id ? schedule : row));
  });
}
export async function deleteScheduledIncome(db: FinanceDatabase, id: string) {
  await db.withExclusiveTransactionAsync(async tx => {
    await writeIncomeSchedules(tx,(await listScheduledIncome(tx)).filter(row => row.id !== id));
  });
}
/** Advance the payday and save actual income in the same transaction, preventing duplicates. */
export async function processScheduledIncome(db: FinanceDatabase, id: string, expectedDate: string, received?: { amount: number; accountId: string; date: string; time: string }, now = new Date()) {
  const today = philippineDateTime(now).transactionDate;
  await db.withExclusiveTransactionAsync(async tx => {
    const rows = await listScheduledIncome(tx);
    const schedule = rows.find(row => row.id === id);
    if (!schedule || schedule.paused || schedule.nextDate !== expectedDate || expectedDate > today) throw new Error('This payday is not ready or has already been handled.');
    const nextDate = followingPayday(schedule.nextDate,schedule.dayOfMonth);
    if (received) {
      if (!isValidDate(received.date) || received.date < expectedDate || received.date > today) throw new Error('Choose the day you received it, between the payday and today.');
      const draft: TransactionDraft = { type:'INCOME',category:schedule.category,amount:received.amount,accountId:received.accountId,transactionDate:received.date,transactionTime:received.time,notes:schedule.name };
      const accounts = await listAccounts(tx);
      const account = accounts.find(row => row.id === received.accountId);
      if (!account) throw new Error('Choose an active receiving account.');
      validateDraft(draft,account);
      const recordId = 'scheduled-' + schedule.id + '-' + expectedDate;
      if (await getTransaction(tx,recordId)) throw new Error('Income for this payday is already recorded.');
      const timestamp = now.toISOString();
      await tx.runAsync('INSERT INTO transactions(id,accountId,type,amount,category,transactionDate,transactionTime,notes,createdAt,updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?)',recordId,draft.accountId,draft.type,draft.amount,draft.category,draft.transactionDate,draft.transactionTime,draft.notes!,timestamp,timestamp);
      calculateFinanceSummary(accounts,await listTransactions(tx),received.date.slice(0,7));
    }
    await writeIncomeSchedules(tx,rows.map(row => row.id === id ? {...row,nextDate} : row));
  });
}
