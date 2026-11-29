import type { ScheduledIncome } from '../domain/scheduled-income';
import type { PaymentDue } from '../domain/payments-due';
import { isValidDate } from '../domain/dates';

function daysUntil(date: string, today: string): number {
  if (!isValidDate(date) || !isValidDate(today)) throw new Error('Choose a valid calendar date.');
  // Philippine calendar dates, compared as whole days without local-time or DST shifts.
  return (Date.parse(date+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/86400000;
}
export function nextScheduledIncome(schedules: readonly ScheduledIncome[]): ScheduledIncome | undefined {
  return schedules.filter(row=>!row.paused).sort((a,b)=>a.nextDate.localeCompare(b.nextDate)||a.name.localeCompare(b.name)||a.id.localeCompare(b.id))[0];
}
export function incomeTiming(date: string, today: string): string {
  const days=daysUntil(date,today);
  if(days===0)return 'Expected today';
  if(days===1)return 'Expected tomorrow';
  if(days===-1)return 'Expected yesterday. Confirm when received.';
  return days>0?'Expected in '+days+' days':'Expected '+(-days)+' days ago. Confirm when received.';
}
export function upcomingPayments(payments: readonly PaymentDue[]): PaymentDue[] {
  return payments.filter(row=>!row.completed).sort((a,b)=>a.dueDate.localeCompare(b.dueDate)||a.name.localeCompare(b.name)||a.id.localeCompare(b.id)).slice(0,3);
}
export function paymentTiming(date: string, today: string): string {
  const days=daysUntil(date,today);
  if(days===0)return 'Due today';
  if(days===1)return 'Due tomorrow';
  return days>0?'Due in '+days+' days':'Overdue by '+(-days)+((-days)===1?' day':' days');
}
