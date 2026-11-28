import type { Transaction } from '../domain/types';
export function dailyCashFlow(transactions: readonly Transaction[], start: string, end: string) {
  const totals = new Map<string, { income: number; expenses: number }>();
  for (const row of transactions) {
    if ((row.type !== 'INCOME' && row.type !== 'EXPENSE') || row.transactionDate < start || row.transactionDate > end) continue;
    const day = totals.get(row.transactionDate) ?? { income: 0, expenses: 0 };
    const field = row.type === 'INCOME' ? 'income' : 'expenses';
    if (!Number.isSafeInteger(row.amount) || row.amount <= 0 || !Number.isSafeInteger(day[field] + row.amount)) throw new Error('Daily activity exceeds the supported range.');
    day[field] += row.amount; totals.set(row.transactionDate, day);
  }
  const days = [];
  for (let cursor = new Date(start + 'T12:00:00Z'); cursor.toISOString().slice(0,10) <= end; cursor.setUTCDate(cursor.getUTCDate()+1)) {
    const date = cursor.toISOString().slice(0,10);
    days.push({ date, ...(totals.get(date) ?? { income: 0, expenses: 0 }) });
    if (date === end) break;
  }
  return days;
}

/** Calendar-week totals within the selected month; partial edge weeks keep their exact dates. */
export function weeklyCashFlow(days: ReturnType<typeof dailyCashFlow>) {
  const groups: { date: string; end: string; income: number; expenses: number }[] = [];
  let lastWeek = '';
  for (const day of days) {
    const monday = new Date(day.date+'T12:00:00Z');
    monday.setUTCDate(monday.getUTCDate()-(monday.getUTCDay()+6)%7);
    const key = monday.toISOString().slice(0,10);
    if (key !== lastWeek) { groups.push({...day,end:day.date}); lastWeek=key; }
    else {
      const group=groups[groups.length-1];
      group.income+=day.income; group.expenses+=day.expenses; group.end=day.date;
      if (!Number.isSafeInteger(group.income) || !Number.isSafeInteger(group.expenses)) throw new Error('Weekly activity exceeds the supported range.');
    }
  }
  return groups;
}
