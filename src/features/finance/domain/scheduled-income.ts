import { CATEGORIES } from './types';
import { isValidDate } from './dates';

export type ScheduledIncome = {
  id: string; name: string; amount: number; category: string; accountId: string;
  dayOfMonth: number; nextDate: string; paused: boolean;
};
export function validateScheduledIncome(value: unknown): asserts value is ScheduledIncome {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Choose a valid income schedule.');
  const row = value as ScheduledIncome;
  if (Object.keys(row).some(key => !['id','name','amount','category','accountId','dayOfMonth','nextDate','paused'].includes(key))) throw new Error('Unsupported income schedule field.');
  if (typeof row.id !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(row.id)) throw new Error('Invalid income schedule ID.');
  if (typeof row.name !== 'string' || !row.name.trim() || row.name.length > 100) throw new Error('Enter an income name, up to 100 characters.');
  if (!Number.isSafeInteger(row.amount) || row.amount <= 0) throw new Error('Enter an amount greater than zero.');
  if (!(CATEGORIES.INCOME as readonly string[]).includes(row.category)) throw new Error('Choose an income category.');
  if (typeof row.accountId !== 'string' || !row.accountId.trim()) throw new Error('Choose a receiving account.');
  if (!Number.isInteger(row.dayOfMonth) || row.dayOfMonth < 1 || row.dayOfMonth > 31) throw new Error('Choose a payday from 1 to 31.');
  if (!isValidDate(row.nextDate) || row.nextDate !== monthlyPayday(row.nextDate.slice(0,7), row.dayOfMonth)) throw new Error('Choose a valid next payday.');
  if (typeof row.paused !== 'boolean') throw new Error('Choose whether the schedule is paused.');
}
export function validateIncomeSchedules(value: unknown): ScheduledIncome[] {
  if (!Array.isArray(value)) throw new Error('Invalid income schedules.');
  const ids = new Set<string>();
  return value.map(row => {
    validateScheduledIncome(row);
    if (ids.has(row.id)) throw new Error('Duplicate income schedule.');
    ids.add(row.id); return { ...row };
  });
}
/** Paydays 29-31 use the last day in shorter months, preserving the original payday. */
export function monthlyPayday(month: string, day: number): string {
  if (!/^\d{4}-\d{2}$/.test(month) || !Number.isInteger(day) || day < 1 || day > 31) throw new Error('Choose a valid payday.');
  const last = new Date(month + '-01T12:00:00Z');
  last.setUTCMonth(last.getUTCMonth()+1,0);
  const date = month + '-' + String(Math.min(day,last.getUTCDate())).padStart(2,'0');
  if (!isValidDate(date)) throw new Error('Choose a valid payday.');
  return date;
}
export function followingPayday(date: string, day: number): string {
  if (!isValidDate(date)) throw new Error('Choose a valid payday.');
  const next = new Date(date.slice(0,7)+'-01T12:00:00Z');
  next.setUTCMonth(next.getUTCMonth()+1);
  return monthlyPayday(next.toISOString().slice(0,7),day);
}
export function firstPayday(today: string, day: number): string {
  if (!isValidDate(today)) throw new Error('Choose a valid date.');
  const date = monthlyPayday(today.slice(0,7),day);
  return date < today ? followingPayday(date,day) : date;
}
