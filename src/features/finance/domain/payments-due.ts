import { CATEGORIES } from './types';
import { isValidDate } from './dates';
import { monthlyPayday } from './scheduled-income';

// Exchanges and debt repayments have their own flows; these plans record ordinary expenses.
export const PAYMENT_CATEGORIES = CATEGORIES.EXPENSE.filter(category => !['Cash-in (E-bank)','Cash-out (E-bank)','Service exchange'].includes(category));
export type PaymentDue = {
  id: string; name: string; amount: number; category: string; accountId: string;
  dueDate: string; frequency: 'once' | 'monthly'; dayOfMonth: number;
  completed?: 'paid' | 'skipped';
};
export function validatePaymentDue(value: unknown): asserts value is PaymentDue {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Choose a valid payment.');
  const row=value as PaymentDue;
  if(Object.keys(row).some(key=>!['id','name','amount','category','accountId','dueDate','frequency','dayOfMonth','completed'].includes(key))) throw new Error('Unsupported payment field.');
  if(typeof row.id!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(row.id)) throw new Error('Invalid payment ID.');
  if(typeof row.name!=='string'||!row.name.trim()||row.name.length>100) throw new Error('Enter a payment name, up to 100 characters.');
  if(!Number.isSafeInteger(row.amount)||row.amount<=0) throw new Error('Enter an amount greater than zero.');
  if(!(PAYMENT_CATEGORIES as readonly string[]).includes(row.category)) throw new Error('Choose an expense category. Use Debts to record debt repayments.');
  if(typeof row.accountId!=='string'||!row.accountId.trim()) throw new Error('Choose a paying account.');
  if(!isValidDate(row.dueDate)) throw new Error('Choose a valid due date.');
  if(row.frequency!=='once'&&row.frequency!=='monthly') throw new Error('Choose one-time or monthly.');
  if(!Number.isInteger(row.dayOfMonth)||row.dayOfMonth<1||row.dayOfMonth>31) throw new Error('Choose a valid payment day.');
  if(row.frequency==='monthly'&&row.dueDate!==monthlyPayday(row.dueDate.slice(0,7),row.dayOfMonth)) throw new Error('The due date must match the monthly payment day.');
  if(row.completed!==undefined&&(row.frequency!=='once'||!['paid','skipped'].includes(row.completed))) throw new Error('Invalid payment status.');
}
export function validatePaymentsDue(value: unknown): PaymentDue[] {
  if(!Array.isArray(value)) throw new Error('Invalid payments list.');
  const ids=new Set<string>();
  return value.map(row=>{validatePaymentDue(row);if(ids.has(row.id))throw new Error('Duplicate payment.');ids.add(row.id);return {...row};});
}
export function paymentStatus(payment: PaymentDue, today: string): string {
  return payment.completed==='paid'?'Paid':payment.completed==='skipped'?'Skipped':payment.dueDate<today?'Overdue':payment.dueDate===today?'Due today':'Upcoming';
}
