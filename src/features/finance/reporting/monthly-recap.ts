import { calculateFinanceSummary, calculateGoalProgress } from '../domain/calculations';
import { isValidDate, isValidMonth, philippineDateTime, readableReportingMonth } from '../domain/dates';
import { formatMoney } from '../domain/money';
import { incomeCategory, type Account, type Debt, type DebtPayment, type SavingsGoal, type Transaction } from '../domain/types';
import { adjacentMonth, spendingByCategory } from './reporting';

export function defaultRecapMonth(today: string, available: readonly string[] = []): string {
  if (!isValidDate(today)) throw new Error('Choose a valid date.');
  const months = available.filter(month => isValidMonth(month) && month < today.slice(0, 7)).sort().reverse();
  if (months.length) return months.find(month => month < today.slice(0, 7)) ?? months[0];
  return today.startsWith('1900-01') ? '1900-01' : adjacentMonth(today.slice(0, 7), -1);
}
/** A completed calendar month with recorded income, spending or repayments is ready for a recap. */
export function recapMonths(transactions: readonly Transaction[], payments: readonly DebtPayment[], today: string): string[] {
  if (!isValidDate(today)) throw new Error('Choose a valid date.');
  const dates = [...transactions.filter(row => row.type === 'INCOME' || row.type === 'EXPENSE'), ...payments];
  return [...new Set(dates.filter(row => isValidDate(row.transactionDate) && row.transactionDate.slice(0, 7) < today.slice(0, 7))
    .map(row => row.transactionDate.slice(0, 7)))].sort().reverse();
}
export function recapPercentage(amount: number, total: number): string {
  if (!total || !amount) return '0%';
  const share = amount / total * 100;
  return share < 1 ? 'Less than 1%' : Math.round(share) + '%';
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
  const firstRecordedDate = [...transactions, ...payments]
    .map(row => row.transactionDate).filter(date => isValidDate(date) && date <= end).sort()[0];
  const recordedFrom = firstRecordedDate && firstRecordedDate > start ? firstRecordedDate : start;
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
  const incomeTotals = new Map<string, number>();
  for (const row of rows) if (row.type === 'INCOME') {
    const category = incomeCategory(row.category);
    incomeTotals.set(category, (incomeTotals.get(category) ?? 0) + row.amount);
  }
  const sources = [...incomeTotals].map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount || a.category.localeCompare(b.category));
  // The transfer itself is not an income/expense entry; its fee or earnings is counted once.
  const incomeCount = rows.filter(row => row.type === 'INCOME').length;
  const expenseCount = rows.filter(row => row.type === 'EXPENSE').length;
  return { month, monthLabel: readableReportingMonth(month), start, end, recordedFrom,
    periodLabel: month === today.slice(0, 7) ? 'Month so far' : 'Monthly recap',
    income: summary.monthlyIncome, expenses: summary.monthlyExpenses,
    difference: summary.monthlyIncome - summary.monthlyExpenses, fees,
    incomeCount, expenseCount, categoryCount: categories.length,
    topCategory: categories[0] ?? null, topCategories: categories.slice(0, 3), topIncomeSources: sources.slice(0, 3),
    repaid: sumAmounts(paid.filter(row => debtById.get(row.debtId)!.kind === 'owe')),
    receivedBack: sumAmounts(paid.filter(row => debtById.get(row.debtId)!.kind === 'owed')),
    goals: goalProgress, hasActivity: incomeCount > 0 || expenseCount > 0 || paid.length > 0,
  };
}
export type MonthlyRecap = ReturnType<typeof monthlyRecap>;
export type RecapShareOptions = { income: boolean; expenses: boolean; amounts: boolean; category: boolean; counts?: boolean; incomeSources?: boolean };
export const DEFAULT_RECAP_SHARE_OPTIONS: RecapShareOptions = { income: true, expenses: true, amounts: true, category: false, counts: false, incomeSources: false };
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
    incomeSources: options.incomeSources ? recap.topIncomeSources.map(row => ({ label: row.category, amount: amount(row.amount) })) : [],
    spendingCategories: options.category ? recap.topCategories.map(row => ({ label: row.category, amount: amount(row.amount) })) : [],

  };
}
export type ShareableRecap = ReturnType<typeof shareableRecap>;

/** Fixed export sizes; previews use the same ratio and layout as the saved PNG. */
export const RECAP_IMAGE_FORMATS = {
  post: { label: 'Post', width: 1080, height: 1350 },
  story: { label: 'Story', width: 1080, height: 1920 },
} as const;
export type RecapImageFormat = keyof typeof RECAP_IMAGE_FORMATS;

export type RecapInsight = { kind: 'income' | 'spending' | 'savings' | 'transfer'; title: string; detail: string };
/** Factual explanations from the same totals as the recap; no generated financial claims. */
export function monthlyRecapInsights(recap: MonthlyRecap): RecapInsight[] {
  if (!recap.hasActivity) return [];
  const insights: RecapInsight[] = [];
  const source = recap.topIncomeSources[0];
  if (source) insights.push({ kind: 'income', title: source.category + ' was your top income source',
    detail: formatMoney(source.amount) + ' recorded, or ' + recapPercentage(source.amount, recap.income).toLowerCase() + ' of your income.' });
  if (recap.topCategory) insights.push({ kind: 'spending', title: recap.topCategory.category + ' was your largest spending category',
    detail: formatMoney(recap.topCategory.amount) + ' recorded, or ' + recapPercentage(recap.topCategory.amount, recap.expenses).toLowerCase() + ' of your spending.' });
  if (recap.fees) insights.push({ kind: 'spending', title: 'Fees are part of your spending',
    detail: 'You recorded ' + formatMoney(recap.fees) + ' in fees. These are already included in your spending total.' });
  const reached = recap.goals.filter(goal => goal.achieved).length;
  if (reached) insights.push({ kind: 'savings', title: reached + (reached === 1 ? ' goal met its target' : ' goals met their targets'),
    detail: 'Based on balances at the end of this period and your current goal targets.' });
  if (recap.repaid || recap.receivedBack) insights.push({ kind: 'transfer', title: 'Repayments are separate',
    detail: 'You paid back ' + formatMoney(recap.repaid) + ' and received ' + formatMoney(recap.receivedBack) + ' back. These are not counted as income or spending.' });
  return insights;
}
