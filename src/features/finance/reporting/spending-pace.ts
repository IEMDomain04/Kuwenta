import { isValidDate } from '../domain/dates';
import type { Transaction } from '../domain/types';

const DAY = 86400000;
const shift = (date: string, days: number) => new Date(Date.parse(date + 'T00:00:00Z') + days * DAY).toISOString().slice(0, 10);
/** Match elapsed calendar days; missing expense records are never presented as verified zero spending. */
export function spendingPace(transactions: readonly Transaction[], start: string, end: string, today: string, period: 'week' | 'month') {
  if (![start, end, today].every(isValidDate) || start > end) throw new Error('Choose a valid spending period.');
  const through = end < today ? end : today;
  let count = Math.max(0, Math.round((Date.parse(through) - Date.parse(start)) / DAY) + 1);
  const previousMonth = new Date(start.slice(0, 7) + '-01T00:00:00Z'); previousMonth.setUTCMonth(previousMonth.getUTCMonth() - 1);
  const previousStart = period === 'week' ? shift(start, -7) : previousMonth.toISOString().slice(0, 10);
  const supported = previousStart >= '1900-01-01';
  if (period === 'month' && supported) {
    const last = new Date(previousStart + 'T00:00:00Z'); last.setUTCMonth(last.getUTCMonth() + 1, 0);
    count = Math.min(count, last.getUTCDate());
  }
  const currentEnd = count ? shift(start, count - 1) : start;
  const previousEnd = count ? shift(previousStart, count - 1) : previousStart;
  const amounts = new Map<string, number>();
  let hasCurrent = false, hasPrevious = false;
  for (const row of transactions) {
    if (row.type !== 'EXPENSE' || row.transactionDate > today) continue;
    if (count && row.transactionDate >= start && row.transactionDate <= currentEnd) hasCurrent = true;
    else if (supported && count && row.transactionDate >= previousStart && row.transactionDate <= previousEnd) hasPrevious = true;
    else continue;
    const amount = (amounts.get(row.transactionDate) ?? 0) + row.amount;
    if (!Number.isSafeInteger(amount)) throw new Error('Spending exceeds the supported range.');
    amounts.set(row.transactionDate, amount);
  }
  let current = 0, previous = 0;
  const points = Array.from({ length: count }, (_, index) => {
    const date = shift(start, index), previousDate = shift(previousStart, index);
    const daily = amounts.get(date) ?? 0;
    current += daily; previous += amounts.get(previousDate) ?? 0;
    if (!Number.isSafeInteger(current) || !Number.isSafeInteger(previous)) throw new Error('Spending exceeds the supported range.');
    return { date, previousDate, daily, current, previous };
  });
  return { start, end: currentEnd, previousStart, previousEnd, points, current, previous, hasCurrent, hasPrevious, comparable: hasCurrent && hasPrevious };
}
