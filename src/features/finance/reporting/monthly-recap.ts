import { calculateFinanceSummary, calculateGoalProgress } from '../domain/calculations';
import { isValidDate, isValidMonth, philippineDateTime, readableReportingMonth } from '../domain/dates';
import { formatMoney } from '../domain/money';
import type { Account, Debt, DebtPayment, SavingsGoal, Transaction } from '../domain/types';
import { adjacentMonth, spendingByCategory } from './reporting';

export function defaultRecapMonth(today: string): string {
  if (!isValidDate(today)) throw new Error('Choose a valid date.');
  return today.startsWith('1900-01') ? '1900-01' : adjacentMonth(today.slice(0, 7), -1);
}
function sumAmounts(rows: readonly { amount: number }[]): number {
  let total = 0n;
  for (const row of rows) {
    if (!Number.isSafeInteger(row.amount) || row.amount <= 0) throw new Error('Invalid recorded amount.');
    total += BigInt(row.amount);
  }
  if (total > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('Total exceeds the supported range.');
  return Number(total);
}
/** Read-only recap. Future records never affect a completed month's results. */
export function monthlyRecap(accounts: readonly Account[], transactions: readonly Transaction[], goals: readonly SavingsGoal[], debts: readonly Debt[], payments: readonly DebtPayment[], month: string, today: string) {
  if (!isValidMonth(month) || !isValidDate(today) || month > today.slice(0, 7)) throw new Error('Choose this month or an earlier month.');
  const start = month + '-01';
  const last = new Date(month + '-01T12:00:00Z');
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  const end = month === today.slice(0, 7) ? today : last.toISOString().slice(0, 10);
  const throughEnd = transactions.filter(row => row.transactionDate <= end);
  const rows = throughEnd.filter(row => row.transactionDate >= start);
  const summary = calculateFinanceSummary(accounts, throughEnd, month);
  const byId = new Map(transactions.map(row => [row.id, row]));
  // Service exchange losses are spending, but are not bank fees.
  const fees = sumAmounts(rows.filter(row => row.type === 'EXPENSE' && row.category === 'Fees' &&
    (!row.exchangeParentId || byId.get(row.exchangeParentId)?.exchange?.kind !== 'Service sale')));
  const debtById = new Map(debts.map(debt => [debt.id, debt]));
  const paid = payments.filter(row => row.transactionDate >= start && row.transactionDate <= end &&
    debtById.has(row.debtId) && debtById.get(row.debtId)!.transactionDate <= end);
  const goalProgress = goals.filter(goal => philippineDateTime(new Date(goal.createdAt)).transactionDate <= end)
    .map(goal => ({ id: goal.id, name: goal.name, target: goal.targetAmount, ...calculateGoalProgress(goal, accounts, throughEnd) }));
  const categories = spendingByCategory(rows, month);
  // The transfer itself is not an income/expense entry; its fee or earnings is counted once.
  const incomeCount = rows.filter(row => row.type === 'INCOME').length;
  const expenseCount = rows.filter(row => row.type === 'EXPENSE').length;
  return { month, monthLabel: readableReportingMonth(month), start, end,
    periodLabel: month === today.slice(0, 7) ? 'Month so far' : 'Monthly recap',
    income: summary.monthlyIncome, expenses: summary.monthlyExpenses,
    difference: summary.monthlyIncome - summary.monthlyExpenses, fees,
    incomeCount, expenseCount, categoryCount: categories.length,
    topCategory: categories[0] ?? null, topCategories: categories.slice(0, 4),
    repaid: sumAmounts(paid.filter(row => debtById.get(row.debtId)!.kind === 'owe')),
    receivedBack: sumAmounts(paid.filter(row => debtById.get(row.debtId)!.kind === 'owed')),
    goals: goalProgress, hasActivity: rows.length > 0 || paid.length > 0,
  };
}
export type MonthlyRecap = ReturnType<typeof monthlyRecap>;
export type RecapShareOptions = { income: boolean; expenses: boolean; amounts: boolean; category: boolean; counts?: boolean };
export const DEFAULT_RECAP_SHARE_OPTIONS: RecapShareOptions = { income: true, expenses: true, amounts: false, category: false, counts: false };
/** Explicit whitelist: never pass private records, balances or names to the image renderer. */
export function shareableRecap(recap: MonthlyRecap, options: RecapShareOptions) {
  const amount = (value: number) => options.amounts ? formatMoney(value) : '\u2022\u2022\u2022\u2022';
  return { monthLabel: recap.monthLabel, periodLabel: recap.periodLabel,
    income: options.income ? amount(recap.income) : undefined,
    expenses: options.expenses ? amount(recap.expenses) : undefined,
    counts: options.counts ? {
      income: options.income ? recap.incomeCount : undefined,
      expenses: options.expenses ? recap.expenseCount : undefined,
      categories: options.expenses ? recap.categoryCount : undefined,
    } : undefined,
    category: options.category && recap.topCategory ? {
      label: recap.topCategory.category, amount: amount(recap.topCategory.amount),
    } : undefined,
  };
}
export type ShareableRecap = ReturnType<typeof shareableRecap>;

/** Fixed export sizes; previews use the same ratio and layout as the saved PNG. */
export const RECAP_IMAGE_FORMATS = {
  post: { label: 'Post', width: 1080, height: 1350 },
  story: { label: 'Story', width: 1080, height: 1920 },
} as const;
export type RecapImageFormat = keyof typeof RECAP_IMAGE_FORMATS;
