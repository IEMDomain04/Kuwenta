import { calculateFinanceSummary } from '../domain/calculations';
import { isValidMonth, philippineDateTime, readableReportingMonth } from '../domain/dates';
import { formatMoney } from '../domain/money';
import type { Account, Transaction } from '../domain/types';
import type { FinancialInsight } from './insight-details';
import { adjacentMonth, spendingByCategory } from './reporting';

/** Compare recorded income and spending; never treat missing records as zero activity. */
export function monthlyInsights(accounts: readonly Account[], transactions: readonly Transaction[], now: Date, selectedMonth?: string): FinancialInsight[] {
  const today = philippineDateTime(now).transactionDate;
  const month = selectedMonth ?? today.slice(0, 7);
  if (!isValidMonth(month) || month > today.slice(0, 7)) throw new Error('Choose a current or past month.');
  if (month === '1900-01') return [];
  const previous = adjacentMonth(month, -1);
  const completed = month < today.slice(0, 7);
  const daysIn = (key: string) => new Date(Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5)), 0)).getUTCDate();
  const elapsed = Math.min(Number(today.slice(8)), daysIn(previous));
  const days = (key: string) => completed ? daysIn(key) : elapsed;
  const label = (key: string) => readableReportingMonth(key).replace(' ' + key.slice(0, 4), ' 1-' + days(key) + ', ' + key.slice(0, 4));
  const recorded = transactions.filter(row => row.transactionDate <= today);
  const current = recorded.filter(row => row.transactionDate.slice(0, 7) === month && Number(row.transactionDate.slice(8)) <= days(month));
  const prior = recorded.filter(row => row.transactionDate.slice(0, 7) === previous && Number(row.transactionDate.slice(8)) <= days(previous));
  const result: FinancialInsight[] = [];
  const money = (amount: number) => formatMoney(amount, true);
  const currentTotals = calculateFinanceSummary(accounts, current, month);
  const priorTotals = calculateFinanceSummary(accounts, prior, previous);
  for (const type of ['EXPENSE', 'INCOME'] as const) {
    const hasCurrent = current.some(row => row.type === type), hasPrior = prior.some(row => row.type === type);
    if (!hasCurrent && !hasPrior) continue;
    const spending = type === 'EXPENSE';
    // Income comparisons appear only for a recorded increase in comparable periods.
    if (!spending && (!hasCurrent || !hasPrior)) continue;
    const subject = spending ? 'spending' : 'income';
    const action = { label: spending ? 'Review expenses' : 'Review income', pathname: '/(tabs)/transactions' as const, month, params: { type } };
    if (!hasCurrent || !hasPrior) {
      const message = 'Not enough recorded ' + subject + ' to compare ' + readableReportingMonth(month) + ' with ' + readableReportingMonth(previous) + '.';
      result.push({ message, title: 'More records needed to compare ' + subject, summary: message, icon: 'bulb-outline', accent: 'textSecondary',
        meaning: 'One of these periods has no recorded ' + (spending ? 'expenses' : 'income') + '. This does not mean no money was spent or received.',
        calculation: 'A comparison needs recorded ' + subject + ' in both periods. We do not treat missing records as zero.',
        figures: [{ label: label(month), value: hasCurrent ? money(spending ? currentTotals.monthlyExpenses : currentTotals.monthlyIncome) : 'No records' },
          { label: label(previous), value: hasPrior ? money(spending ? priorTotals.monthlyExpenses : priorTotals.monthlyIncome) : 'No records' }], action });
      continue;
    }
    const amount = spending ? currentTotals.monthlyExpenses : currentTotals.monthlyIncome;
    const before = spending ? priorTotals.monthlyExpenses : priorTotals.monthlyIncome;
    const difference = amount - before;
    if (!spending && difference <= 0) continue;
    const direction = difference > 0 ? 'more' : 'less';
    let message: string;
    if (!difference) message = 'Your recorded ' + subject + (completed ? ' in ' + readableReportingMonth(month) : ' so far this month') + ' matched ' + (completed ? readableReportingMonth(previous) : 'the same days last month') + '.';
    else if (completed) message = readableReportingMonth(month) + ' ' + subject + ' was ' + money(Math.abs(difference)) + (difference > 0 ? ' higher' : ' lower') + ' than ' + readableReportingMonth(previous) + '.';
    else if (spending) message = 'You spent ' + money(Math.abs(difference)) + ' ' + direction + (elapsed === Number(today.slice(8)) ? ' so far this month than by the same date last month.' : ' over the first ' + elapsed + ' days of this month than over the same days last month.');
    else message = 'You recorded ' + money(Math.abs(difference)) + ' ' + direction + ' income ' + (elapsed === Number(today.slice(8)) ? 'this month so far.' : 'over the first ' + elapsed + ' days compared with the same days last month.');
    message += '\n' + label(month) + ': ' + money(amount) + ' | ' + label(previous) + ': ' + money(before);
    const figures = [{ label: label(month), value: money(amount) }, { label: label(previous), value: money(before) }];
    let meaning = spending ? 'This shows the change in your recorded spending. Spending more or less does not by itself mean there is a problem.' : 'This shows the change in recorded income, not a prediction of future income.';
    if (spending) {
      const amounts = new Map(spendingByCategory(current, month).map(row => [row.category, row.amount]));
      const earlier = new Map(spendingByCategory(prior, previous).map(row => [row.category, row.amount]));
      const changes = [...new Set([...amounts.keys(), ...earlier.keys()])].map(category => ({ category, change: (amounts.get(category) ?? 0) - (earlier.get(category) ?? 0) }))
        .filter(row => row.change !== 0).sort((a, b) => Math.abs(b.change) - Math.abs(a.change) || a.category.localeCompare(b.category));
      const largest = changes[0];
      if (largest) {
        const tied = changes.filter(row => Math.abs(row.change) === Math.abs(largest.change)).length > 1;
        meaning += ' ' + largest.category + (largest.change > 0 ? ' increased by ' : ' decreased by ') + money(Math.abs(largest.change)) + (tied ? ', tied for the largest category change.' : ', the largest category change.');
        figures.push({ label: largest.category + ' change', value: money(Math.abs(largest.change)) + (largest.change > 0 ? ' more' : ' less') });
      }
    }
    result.push({ message, title: difference ? money(Math.abs(difference)) + ' ' + direction + (spending ? ' spent' : ' income') : 'Recorded ' + subject + ' stayed the same',
      accent: !difference ? 'textSecondary' : spending && difference > 0 ? 'warning' : 'income',
      summary: completed ? 'Compared with the previous full month.' : 'Compared with the same number of days last month.',
      icon: difference > 0 ? 'trending-up-outline' : difference < 0 ? 'trending-down-outline' : 'bar-chart-outline', meaning,
      calculation: (completed ? 'We compare complete calendar months, which can have different numbers of days. ' : 'We compare the same number of days, limited by the shorter month. ') + (spending ? 'Only recorded expenses count, including fees. Transfers and debt repayments are excluded.' : 'Only recorded income counts. Transfers, borrowed money and balance corrections are excluded.') + ' Missing records can affect these totals.',
      visual: { kind: 'comparison', current: amount, previous: before, currentLabel: label(month), previousLabel: label(previous) },
      figures, action });
  }
  return result;
}
