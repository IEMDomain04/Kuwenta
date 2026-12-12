import { readGuidance, type Guidance } from '../domain/guidance';
import { legacyVisualizationOrder, validateHomeVisualizations, type HomeVisualization } from '../reporting/home-visualizations';
import { validatePaymentsDue, type PaymentDue } from '../domain/payments-due';
import { validateIncomeSchedules, type ScheduledIncome } from '../domain/scheduled-income';
import { validateDebtRecords } from '../domain/debts';
import { normalizeServiceExchanges, validateExchangeLinks } from '../domain/exchanges';
import { validateBudget, budgetReport } from '../domain/budgets';
import { calculateAccountSummary, calculateFinanceSummary, calculateGoalProgress } from '../domain/calculations';
import { isUtcTimestamp } from '../domain/dates';
import type { Account, Transaction, SavingsGoal, Budget, Debt, DebtPayment, DebtAddition } from '../domain/types';
import { validateAccount, validateManualRecord, validateGoal } from '../domain/validation';

export type BackupPreferences = { version: 1 | 2; displayName?: string; homeVisualizations?: HomeVisualization[]; guidance?: Guidance };
function validatePreferences(value: unknown): BackupPreferences {
  const row = object(value, ['version', 'displayName', 'homeVisualizations', 'guidance']);
  if ((row.version !== 1 && row.version !== 2) || row.displayName !== undefined && (typeof row.displayName !== 'string' || row.displayName.length > 50 || /[\u0000-\u001f\u007f]/.test(row.displayName))) throw new Error('Invalid backup preferences.');
  return { version: 2, ...(typeof row.displayName === 'string' ? { displayName: row.displayName } : {}), ...(row.homeVisualizations === undefined ? {} : { homeVisualizations: row.version === 1 ? legacyVisualizationOrder(row.homeVisualizations) : validateHomeVisualizations(row.homeVisualizations) }), ...(row.guidance === undefined ? {} : { guidance: readGuidance(row.guidance) }) };
}
export type FinanceBackup = {
  format: 'kuwenta-finance';
  version: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19;
  currency: 'PHP';
  timezone: 'Asia/Manila';
  exportedAt: string;
  accounts: Account[];
  transactions: Transaction[];
  goals?: SavingsGoal[];
  budgets?: Budget[];
  debts?: Debt[];
  debtPayments?: DebtPayment[];
  debtAdditions?: DebtAddition[];
  scheduledIncome?: ScheduledIncome[];
  paymentsDue?: PaymentDue[];
  preferences?: BackupPreferences;
};

function object(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Backup must contain valid objects.');
  }
  const row = value as Record<string, unknown>;
  if (Object.keys(row).some((key) => !keys.includes(key) && row[key] !== undefined)) {
    throw new Error('Backup contains unsupported fields.');
  }
  return row;
}

function strings(row: Record<string, unknown>, keys: readonly string[]): void {
  if (keys.some((key) => typeof row[key] !== 'string')) {
    throw new Error('Backup contains missing or invalid text fields.');
  }
}

/** Validate the complete payload before a future restore writes anything. */
function validateBackup(value: unknown): FinanceBackup {
  const root = object(value, ['format', 'version', 'currency', 'timezone', 'exportedAt', 'accounts', 'transactions', 'goals', 'budgets', 'debts', 'debtPayments', 'debtAdditions', 'scheduledIncome', 'paymentsDue', 'preferences']);
  if (root.format !== 'kuwenta-finance' || (root.version !== 1 && root.version !== 2 && root.version !== 3 && root.version !== 4 && root.version !== 5 && root.version !== 6 && root.version !== 7 && root.version !== 8 && root.version !== 9 && root.version !== 10 && root.version !== 11 && root.version !== 12 && root.version !== 13 && root.version !== 14 && root.version !== 15 && root.version !== 16 && root.version !== 17 && root.version !== 18 && root.version !== 19)) {
    throw new Error('Unsupported backup format or version.');
  }
  if (root.currency !== 'PHP' || root.timezone !== 'Asia/Manila') {
    throw new Error('Backup currency or transaction timezone is incompatible.');
  }
  if (typeof root.exportedAt !== 'string' || !isUtcTimestamp(root.exportedAt)) {
    throw new Error('Backup export timestamp must be ISO UTC.');
  }
  if (!Array.isArray(root.accounts) || !root.accounts.length || !Array.isArray(root.transactions)) {
    throw new Error('Backup requires accounts and a transaction list.');
  }
  const accountIds = new Set<string>();
  const accounts = root.accounts.map((value) => {
    const row = object(value, ['id', 'name', 'currency', 'openingBalance', 'purpose', 'includedInAvailable', 'archived', 'color', 'icon']);
    strings(row, ['id', 'name', 'currency', 'purpose']);
    const account = { ...row } as Account;
    validateAccount(account);
    if (account.icon !== undefined && root.version !== 9 && root.version !== 10 && root.version !== 11 && root.version !== 12 && root.version !== 13 && root.version !== 14 && root.version !== 15 && root.version !== 16 && root.version !== 17 && root.version !== 18 && root.version !== 19) throw new Error('Account icons require backup version 9.');
    if (account.color !== undefined && root.version !== 8 && root.version !== 9 && root.version !== 10 && root.version !== 11 && root.version !== 12 && root.version !== 13 && root.version !== 14 && root.version !== 15 && root.version !== 16 && root.version !== 17 && root.version !== 18 && root.version !== 19) throw new Error('Account colors require backup version 8.');
    if (accountIds.has(account.id)) throw new Error('Backup contains duplicate account IDs.');
    accountIds.add(account.id);
    return account;
  });
  if (!accountIds.has('cash')) throw new Error('Backup must contain the Cash account.');
  if (root.version === 1 && (accounts.length !== 1 || accounts[0].id !== 'cash')) throw new Error('Version 1 backups support only Cash.');
  const ids = new Set<string>();
  let transactions = root.transactions.map((value) => {
    const row = object(value, [
      'id', 'type', 'amount', 'accountId', 'category', 'transactionDate',
      'transactionTime', 'notes', 'createdAt', 'updatedAt', 'adjustmentDirection', 'destinationAccountId', 'sourcePurpose', 'destinationPurpose', 'externalName', 'exchange', 'exchangeParentId',
    ]);
    strings(row, ['id', 'type', 'accountId', 'category', 'transactionDate', 'transactionTime', 'createdAt', 'updatedAt']);
    const transaction = { ...row } as Transaction;
    validateManualRecord(transaction);
    if ((transaction.exchange || transaction.exchangeParentId) && root.version !== 10 && root.version !== 11 && root.version !== 12 && root.version !== 13 && root.version !== 14 && root.version !== 15 && root.version !== 16 && root.version !== 17 && root.version !== 18 && root.version !== 19) throw new Error('Linked exchanges require backup version 10.');
    if (transaction.type === 'EXTERNAL' && root.version !== 7 && root.version !== 8 && root.version !== 9 && root.version !== 10 && root.version !== 11 && root.version !== 12 && root.version !== 13 && root.version !== 14 && root.version !== 15 && root.version !== 16 && root.version !== 17 && root.version !== 18 && root.version !== 19) throw new Error('External movements require backup version 7.');
    if (root.version !== 5 && root.version !== 6 && root.version !== 7 && root.version !== 8 && root.version !== 9 && root.version !== 10 && root.version !== 11 && root.version !== 12 && root.version !== 13 && root.version !== 14 && root.version !== 15 && root.version !== 16 && root.version !== 17 && root.version !== 18 && root.version !== 19 && (transaction.sourcePurpose !== undefined || transaction.destinationPurpose !== undefined)) throw new Error('Transfer purposes require backup version 5.');
    if ((root.version === 1 || root.version === 2) && transaction.type === 'ADJUSTMENT') throw new Error('Balance adjustments require backup version 3.');
    if ((root.version === 1 || root.version === 2 || root.version === 3) && transaction.type === 'TRANSFER') throw new Error('Transfers require backup version 4.');
    if (!accountIds.has(transaction.accountId) || transaction.type === 'TRANSFER' && !accountIds.has(transaction.destinationAccountId!)) throw new Error('Backup transaction references an unknown account.');
    if (ids.has(transaction.id)) throw new Error('Backup contains duplicate transaction IDs.');
    ids.add(transaction.id);
    return transaction;
  });

  validateExchangeLinks(transactions);
  transactions = normalizeServiceExchanges(transactions, accounts);
  if (root.goals !== undefined && ((root.version !== 5 && root.version !== 6 && root.version !== 7 && root.version !== 8 && root.version !== 9 && root.version !== 10 && root.version !== 11 && root.version !== 12 && root.version !== 13 && root.version !== 14 && root.version !== 15 && root.version !== 16 && root.version !== 17 && root.version !== 18 && root.version !== 19) || !Array.isArray(root.goals))) throw new Error('Goals require a valid version 5 backup.');
  const goalIds = new Set<string>();
  const goalAccounts = new Set<string>();
  const goals = ((root.goals ?? []) as unknown[]).map((value) => {
    const goal = { ...object(value, ['id', 'name', 'accountId', 'targetAmount', 'targetDate', 'createdAt', 'updatedAt']) } as SavingsGoal;
    validateGoal(goal, accounts);
    if (goalIds.has(goal.id) || goalAccounts.has(goal.accountId)) throw new Error('Duplicate goal or goal account.');
    goalIds.add(goal.id); goalAccounts.add(goal.accountId);
    calculateGoalProgress(goal, accounts, transactions);
    return goal;
  });
  if (root.budgets !== undefined && (root.version !== 6 && root.version !== 7 && root.version !== 8 && root.version !== 9 && root.version !== 10 && root.version !== 11 && root.version !== 12 && root.version !== 13 && root.version !== 14 && root.version !== 15 && root.version !== 16 && root.version !== 17 && root.version !== 18 && root.version !== 19 || !Array.isArray(root.budgets))) throw new Error('Budgets require backup version 6.');
  const budgetKeys = new Set<string>();
  const budgets = ((root.budgets ?? []) as unknown[]).map((value) => {
    const budget = { ...object(value, ['month', 'category', 'limitAmount', 'repeat']) } as Budget;
    validateBudget(budget);
    if (budget.month.startsWith('custom:') && root.version !== 19) throw new Error('Custom date budgets require backup version 19.');
    if (budget.repeat !== undefined && root.version !== 15 && root.version !== 16 && root.version !== 17 && root.version !== 18 && root.version !== 19) throw new Error('Budget renewal settings require backup version 15.');
    if (budget.month.includes(':') && root.version !== 9 && root.version !== 10 && root.version !== 11 && root.version !== 12 && root.version !== 13 && root.version !== 14 && root.version !== 15 && root.version !== 16 && root.version !== 17 && root.version !== 18 && root.version !== 19) throw new Error('Daily and weekly budgets require backup version 9.');
    const key = budget.month + ':' + budget.category;
    if (budgetKeys.has(key)) throw new Error('Duplicate category budget.');
    budgetKeys.add(key);
    return budget;
  });
  for (const month of new Set(budgets.map((row) => row.month))) budgetReport(budgets, transactions, month);
  if ((root.debts !== undefined || root.debtPayments !== undefined) && root.version !== 12 && root.version !== 13 && root.version !== 14 && root.version !== 15 && root.version !== 16 && root.version !== 17 && root.version !== 18 && root.version !== 19) throw new Error('Debt records require backup version 12.');
  if (root.version >= 12 && (!Array.isArray(root.debts) || !Array.isArray(root.debtPayments))) throw new Error('Debt backup records are missing.');
  const debts = ((root.debts ?? []) as unknown[]).map(value => ({ ...object(value, ['id','name','kind','amount','accountId','existing','transactionDate','transactionTime','dueDate','notes','createdAt','updatedAt']) }) as Debt);
  const debtPayments = ((root.debtPayments ?? []) as unknown[]).map(value => ({ ...object(value, ['id','debtId','accountId','amount','transactionDate','transactionTime','notes','createdAt']) }) as DebtPayment);
  if (root.version !== 13 && root.version !== 14 && root.version !== 15 && root.version !== 16 && root.version !== 17 && root.version !== 18 && root.version !== 19 && debts.some(row => row.existing !== undefined)) throw new Error('Existing debts require backup version 13.');
  if (root.debtAdditions !== undefined && (root.version !== 14 && root.version !== 15 && root.version !== 16 && root.version !== 17 && root.version !== 18 && root.version !== 19 || !Array.isArray(root.debtAdditions))) throw new Error('Additional borrowing requires backup version 14.');
  if (root.version >= 14 && !Array.isArray(root.debtAdditions)) throw new Error('Additional borrowing records are missing.');
  const debtAdditions = ((root.debtAdditions ?? []) as unknown[]).map(value => ({ ...object(value, ['id','debtId','accountId','existing','amount','transactionDate','transactionTime','notes','createdAt']) }) as DebtAddition);
  validateDebtRecords(debts, debtPayments, accounts, transactions, debtAdditions);
  if (root.scheduledIncome !== undefined && root.version !== 16 && root.version !== 17 && root.version !== 18 && root.version !== 19) throw new Error('Income schedules require backup version 16.');
  const scheduledIncome = validateIncomeSchedules(root.version >= 16 ? root.scheduledIncome : []);
  if(root.paymentsDue !== undefined && root.version !== 17 && root.version !== 18 && root.version !== 19) throw new Error('Payment plans require backup version 17.');
  const paymentsDue=validatePaymentsDue(root.version>=17?root.paymentsDue:[]);
  // Reject overflow in the resulting balance and in every reporting month's totals.
  calculateFinanceSummary(accounts, transactions, '1900-01');
  const months = new Map<string, Transaction[]>();
  for (const transaction of transactions) {
    const month = transaction.transactionDate.slice(0, 7);
    const rows = months.get(month) ?? [];
    rows.push(transaction);
    months.set(month, rows);
  }
  for (const [month, rows] of months) {
    calculateFinanceSummary(accounts.map((account) => ({ ...account, openingBalance: 0 })), rows, month);
  }
  return {
    format: 'kuwenta-finance', version: root.version, currency: 'PHP', timezone: 'Asia/Manila',
    ...(root.version >= 12 ? { debts, debtPayments } : {}),
    ...(root.version >= 14 ? { debtAdditions } : {}),
    ...(root.version >= 16 ? { scheduledIncome } : {}),
    ...(root.version >= 17 ? { paymentsDue } : {}),
    ...(root.version >= 18 ? { preferences: validatePreferences(root.preferences) } : {}),
    exportedAt: root.exportedAt, accounts, transactions, goals: root.version >= 5 ? goals : undefined, budgets: root.version >= 6 ? budgets : undefined,
  };
}

/** Internal plaintext payload only; file export and encryption are separate steps. */
export function serializeBackup(
  account: Account | readonly Account[],
  transactions: readonly Transaction[],
  exportedAt = new Date().toISOString(),
  goals: readonly SavingsGoal[] = [],
  budgets: readonly Budget[] = [],
  debts: readonly Debt[] = [],
  debtPayments: readonly DebtPayment[] = [],
  debtAdditions: readonly DebtAddition[] = [],
  scheduledIncome: readonly ScheduledIncome[] = [],
  paymentsDue: readonly PaymentDue[] = [],
  preferences?: BackupPreferences,
): string {
  const hasCustomDates = budgets.some(row => row.month.startsWith('custom:'));
  const exportPreferences = preferences ?? (hasCustomDates ? { version: 1 as const } : undefined);
  const accounts: readonly Account[] = Array.isArray(account) ? account : [account as Account];
  return JSON.stringify(validateBackup({
    format: 'kuwenta-finance', version: hasCustomDates ? 19 : exportPreferences ? 18 : paymentsDue.length ? 17 : scheduledIncome.length ? 16 : budgets.some(row => row.repeat !== undefined) ? 15 : debtAdditions.length ? 14 : debts.some(row => row.existing !== undefined) ? 13 : debts.length || debtPayments.length ? 12 : transactions.some(row=>row.exchange || row.exchangeParentId) ? 11 : accounts.some(row => row.icon !== undefined) || budgets.some(row => row.month.includes(':')) ? 9 : accounts.some(row => row.color !== undefined) ? 8 : transactions.some((row) => row.type === 'EXTERNAL') ? 7 : 6, currency: 'PHP', timezone: 'Asia/Manila',
    ...(exportPreferences ? { preferences: exportPreferences, debts, debtPayments, debtAdditions, scheduledIncome, paymentsDue } : {}),
    exportedAt, accounts, transactions, goals, budgets, ...(paymentsDue.length || scheduledIncome.length || debts.length || debtPayments.length || budgets.some(row => row.repeat !== undefined) ? { debts, debtPayments } : {}), ...(paymentsDue.length || scheduledIncome.length || debtAdditions.length || budgets.some(row => row.repeat !== undefined) ? { debtAdditions } : {}), ...(paymentsDue.length || scheduledIncome.length ? { scheduledIncome } : {}), ...(paymentsDue.length ? { paymentsDue } : {}),
  }), null, 2);
}

export function parseBackup(json: string): FinanceBackup {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    throw new Error('Backup is not valid JSON.');
  }
  return validateBackup(value);
}

export function previewBackup(backup: FinanceBackup): {
  exportedAt: string;
  transactionCount: number;
  accountCount: number;
  incomeCount: number;
  expenseCount: number;
  adjustmentCount: number;
  externalCount: number;
  transferCount: number;
  paymentDueCount: number;
  scheduledIncomeCount: number;
  goalCount: number;
  debtCount: number;
  budgetCount: number;
  cashBalance: number;
} {
  const validated = validateBackup(backup);
  return {
    exportedAt: validated.exportedAt,
    paymentDueCount: validated.paymentsDue?.length ?? 0,
    scheduledIncomeCount: validated.scheduledIncome?.length ?? 0,
    goalCount: validated.goals?.length ?? 0,
    debtCount: validated.debts?.length ?? 0,
    budgetCount: validated.budgets?.length ?? 0,
    transactionCount: validated.transactions.length,
    accountCount: validated.accounts.length,
    incomeCount: validated.transactions.filter((row) => row.type === 'INCOME').length,
    expenseCount: validated.transactions.filter((row) => row.type === 'EXPENSE').length,
    transferCount: validated.transactions.filter((row) => row.type === 'TRANSFER').length,
    externalCount: validated.transactions.filter((row) => row.type === 'EXTERNAL').length,
    adjustmentCount: validated.transactions.filter((row) => row.type === 'ADJUSTMENT').length,
    cashBalance: calculateAccountSummary(validated.accounts.find((account) => account.id === 'cash')!, validated.transactions, '1900-01').balance,
  };
}

