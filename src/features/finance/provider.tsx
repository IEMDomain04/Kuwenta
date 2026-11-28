import type { PaymentDue } from './domain/payments-due';
import { listPaymentsDue, savePaymentDue, deletePaymentDue, processPaymentDue } from './storage/payments-due';
import type { ScheduledIncome } from './domain/scheduled-income';
import { listScheduledIncome, saveScheduledIncome, deleteScheduledIncome, processScheduledIncome } from './storage/scheduled-income';
import { loadTrackerSetup, saveTrackerSetup as saveTrackerSetupRecord, type TrackerSetup } from './storage/tracker-setup';
import { FinanceNotice, type FinanceNoticeData } from './components/shared/finance-notice';
import { listDebts, listDebtPayments, createDebt, recordDebtPayment, removeDebtRecord, listDebtAdditions, recordDebtAddition, correctDebtAmount, removeDebtAddition } from './storage/debts';
import { validateDebtRecords } from './domain/debts';
import type { Debt, DebtPayment, DebtAddition } from './domain/types';
import type { AccountBalanceChange } from './storage/accounts';
import { loadHomeVisualizations, saveHomeVisualizations as saveHomeVisualizationsRecord, type HomeVisualization } from './reporting/home-visualizations';
import { Image } from 'expo-image';
import { syncWidgets } from './integrations/widgets';
import { syncNotifications, observeNotificationTaps } from './integrations/notifications';
import { formatMoney } from './domain/money';
import { router, useRootNavigationState } from 'expo-router';
import { renewBudgets, saveBudgetOrder as saveBudgetOrderRecord, saveBudget as saveBudgetRecord, deleteBudget, copyPreviousBudgets } from './storage/budgets';
import { CashSetup } from './components/shared/cash-setup';
import { useTheme } from '@/hooks/use-theme';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, KeyboardAvoidingView, Platform } from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { calculateFinanceSummary, calculateCurrentMoney } from './domain/calculations';
import { isValidMonth, philippineDateTime } from './domain/dates';
import { BackupImportPreview } from './components/backup/backup-import-preview';
import { openFinanceDatabase, recoverFinanceDatabase, DatabaseRecoveryError } from './storage/database';
import { listGoals, saveGoal as saveGoalRecord, deleteGoal } from './storage/goals';
import { saveAccountOrder as saveAccountOrderRecord, deleteAccount, saveDisplayName as saveDisplayNameRecord, completeCashSetup, listAccounts, saveAccount as saveAccountRecords, updateOpeningBalance } from './storage/accounts';
import { resetFinancialData, restoreBackup as restoreBackupRecords } from './storage/backup';
import { serializeBackup, type FinanceBackup } from './backup/backup';
import { saveAccountWithBalance, createExternalTransfer, updateExternalTransfer, adjustAccountBalance, createTransactionId, createTransaction, updateTransaction, deleteTransaction, listTransactions } from './storage/transactions';
import type { Account, Transaction, TransactionDraft, SavingsGoal, Budget } from './domain/types';
import { FinanceScreen, ActionButton } from './components/shared/ui';

type Snapshot = { paymentsDue: PaymentDue[]; scheduledIncome: ScheduledIncome[]; trackerSetup: TrackerSetup | null; currentDate: string; debtAdditions: DebtAddition[]; debts: Debt[]; debtPayments: DebtPayment[]; homeVisualizations: HomeVisualization[]; displayName?: string; budgets: Budget[]; needsCashSetup: boolean; lastEntryAccount?: string; goals: SavingsGoal[]; accounts: Account[]; account: Account; transactions: Transaction[]; month: string; summary: ReturnType<typeof calculateFinanceSummary> };
type Actions = {
  savePaymentPlan: (payment: PaymentDue, creating: boolean) => Promise<void>;
  removePaymentPlan: (id: string) => Promise<void>;
  payPlannedPayment: (id: string, expectedDate: string, paid?: {amount:number;accountId:string;date:string;time:string}) => Promise<void>;
  saveIncomeSchedule: (schedule: ScheduledIncome, creating: boolean) => Promise<void>;
  removeIncomeSchedule: (id: string) => Promise<void>;
  receiveScheduledIncome: (id: string, expectedDate: string, received?: { amount: number; accountId: string; date: string; time: string }) => Promise<void>;
  saveTrackerSetup: (state: TrackerSetup) => Promise<void>;
  addDebtAmount: (addition: DebtAddition) => Promise<void>;
  correctDebtAmount: (id: string, amount: number, expectedAmount: number) => Promise<void>;
  removeDebtAddition: (id: string) => Promise<void>;
  addDebt: (debt: Debt) => Promise<void>;
  payDebt: (payment: DebtPayment) => Promise<void>;
  removeDebt: (id: string, repayment?: boolean) => Promise<void>;
  saveHomeVisualizations: (selected: HomeVisualization[]) => Promise<void>;
  saveBudgetOrder: (month: string, categories: readonly string[]) => Promise<void>;
  recoverBackup: (backup: FinanceBackup) => Promise<void>;
  saveAccountOrder: (ids: readonly string[]) => Promise<void>;
  saveDisplayName: (name: string) => Promise<void>;
  saveExternal: (record: Transaction, editing?: boolean) => Promise<void>;
  removeExternal: (id: string) => Promise<void>;
  saveBudget: (budget: Budget, creating: boolean, original?: Pick<Budget, 'month' | 'category'>) => Promise<void>;
  removeBudget: (month: string, category: string) => Promise<void>;
  copyBudgets: (month: string) => Promise<void>;
  removeAccount: (id: string) => Promise<void>;
  completeSetup: (cents: number, displayName?: string, accountName?: string, balanceProvided?: boolean) => Promise<void>;
  resetData: () => Promise<void>;
  saveGoal: (goal: SavingsGoal, creating: boolean, newAccount?: Account) => Promise<void>;
  removeGoal: (id: string) => Promise<void>;
  adjustBalance: (id: string, accountId: string, target: number, expected: number) => Promise<void>;
  restoreBackup: (backup: FinanceBackup) => Promise<void>;
  getBackupJson: () => Promise<string>;
  refresh: () => Promise<void>;
  saveAccount: (account: Account, creating: boolean, balanceChange?: AccountBalanceChange) => Promise<void>;
  saveOpeningBalance: (amount: number) => Promise<void>;
  newSubmissionId: () => Promise<string>;
  saveTransaction: (id: string, draft: TransactionDraft, editing: boolean) => Promise<void>;
  removeTransaction: (id: string) => Promise<void>;
};
export type FinanceState = Snapshot & Actions & { showNotice: (message: string, error?: boolean) => void; busy: boolean; currentMonth: string; setMonth: (month: string) => void };
const Context = createContext<FinanceState | null>(null);

export function FinanceProvider({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const loadedSnapshot = useRef<Snapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [restoreVersion, setRestoreVersion] = useState(0);
  // null follows the current PH month; explicit selections survive refreshes.
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const report = useMemo(() => {
    if (!snapshot) return null;
    try { return { summary: calculateFinanceSummary(snapshot.accounts, snapshot.transactions, selectedMonth ?? snapshot.month), error: '' }; }
    catch (cause) { return { summary: null, error: cause instanceof Error ? cause.message : 'Could not calculate this month.' }; }
  }, [snapshot, selectedMonth]);
  const [error, setError] = useState('');
  const [canRecover, setCanRecover] = useState(false);
  const [notice, setNotice] = useState<FinanceNoticeData | null>(null);
  const actions = useRef<Actions | null>(null);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice((current) => current === notice ? null : current), Math.max(0, (notice.expiresAt ?? Date.now() + 4000) - Date.now()));
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    let active = true;
    let connection: SQLiteDatabase | undefined;
    let locked = false;
    let running: Promise<unknown> = Promise.resolve();
    let recoveryAllowed = false;
    let loadedDate = '';
    async function load(baseline = false) {
      connection ??= await openFinanceDatabase();
      const accounts = await listAccounts(connection);
      const account = accounts.find((row) => row.id === 'cash');
      if (!account) throw new Error('Cash account is missing.');
      const transactions = await listTransactions(connection);
      const lastEntryAccount = (await connection.getFirstAsync<{ value: string }>("SELECT value FROM preferences WHERE key = 'lastEntryAccount'"))?.value;
      const displayName = (await connection.getFirstAsync<{ value: string }>("SELECT value FROM preferences WHERE key = 'displayName'"))?.value;
      const needsCashSetup = (await connection.getFirstAsync<{ value: string }>("SELECT value FROM preferences WHERE key = 'cashSetupComplete'"))?.value === '0';
      const homeVisualizations = await loadHomeVisualizations(connection);
      const goals = await listGoals(connection);
      const scheduledIncome = await listScheduledIncome(connection);
      const paymentsDue = await listPaymentsDue(connection);
      const currentDate = philippineDateTime().transactionDate;
      const budgets = await renewBudgets(connection, currentDate);
      const debts = await listDebts(connection), debtPayments = await listDebtPayments(connection), debtAdditions = await listDebtAdditions(connection);
      validateDebtRecords(debts, debtPayments, accounts, transactions, debtAdditions);
      const trackerSetup = await loadTrackerSetup(connection, [
        ...(transactions.some(row => row.type === 'INCOME' || row.type === 'EXPENSE' || row.type === 'TRANSFER') ? ['transaction' as const] : []),
        ...(budgets.length ? ['budget' as const] : []),
        ...(goals.length ? ['goal' as const] : []),
      ], !needsCashSetup && !transactions.length && !budgets.length && !goals.length && !debts.length);
      const month = currentDate.slice(0, 7);
      const summary = calculateFinanceSummary(accounts, transactions, month);
      void syncNotifications(budgets, transactions, baseline).catch(cause => console.warn('Could not sync Kuwenta notifications:', cause));
      try { await syncWidgets(summary.balance, calculateCurrentMoney(accounts, transactions).availableMoney, needsCashSetup); }
      catch (cause) { console.warn('Could not update Kuwenta widgets:', cause); }
      loadedDate = currentDate;
      if (active) {
        const next = { paymentsDue, scheduledIncome, trackerSetup, currentDate, debts, debtPayments, debtAdditions, homeVisualizations, displayName, budgets, needsCashSetup, lastEntryAccount, goals, accounts, account, transactions, month, summary };
        loadedSnapshot.current = next; setSnapshot(next); setError(''); setCanRecover(false); recoveryAllowed = false;
      }
    }
    async function refresh() {
      if (locked || !active) return;
      locked = true; setBusy(true);
      running = load().catch((cause: unknown) => {
        recoveryAllowed = cause instanceof DatabaseRecoveryError;
        if (active) { setError(cause instanceof Error ? cause.message : 'Could not load records.'); setCanRecover(recoveryAllowed); }
      }).finally(() => { locked = false; if (active) setBusy(false); });
      await running;
    }
    async function write(operation: (db: SQLiteDatabase) => Promise<unknown>, message: string | undefined, detail?: string, restoring = false, tone: 'success' | 'info' | 'income' | 'expense' | 'error' = 'success') {
      if (locked || !active || !connection) throw new Error('Please wait for records to finish loading.');
      locked = true; setBusy(true);
      const pending = (async () => {
        await operation(connection!);
        if (active && restoring) { setSnapshot(null); setSelectedMonth(null); setRestoreVersion((version) => version + 1); }
        if (active && message) setNotice({ message, detail, tone, expiresAt: Date.now() + 4000 });
        try { await load(restoring); }
        catch { if (active) setError(restoring ? 'Records replaced, but could not refresh. Tap Retry.' : 'Change saved, but records could not refresh. Tap Retry.'); }
      })();
      running = pending.catch(() => {});
      try { await pending; }
      catch (cause) { if (active) setNotice({ message: cause instanceof Error ? cause.message : 'Could not save changes.', tone: 'error', expiresAt: Date.now() + 7000 }); throw cause; }
      finally { locked = false; if (active) setBusy(false); }
    }
    actions.current = {
      savePaymentPlan: (payment,creating) => write(db=>savePaymentDue(db,payment,creating),'Payment plan saved.'),
      removePaymentPlan: id => write(db=>deletePaymentDue(db,id),'Payment plan deleted.'),
      payPlannedPayment: (id,date,paid) => write(db=>processPaymentDue(db,id,date,paid),paid?'Payment recorded.':'Payment skipped.'),
      saveIncomeSchedule: (schedule, creating) => write(db => saveScheduledIncome(db,schedule,creating),'Income schedule saved.'),
      removeIncomeSchedule: id => write(db => deleteScheduledIncome(db,id),'Income schedule deleted.'),
      receiveScheduledIncome: (id,date,received) => write(db => processScheduledIncome(db,id,date,received),received ? 'Income saved.' : 'Payday skipped.'),
      saveTrackerSetup: state => write(db => saveTrackerSetupRecord(db, state), undefined),
      saveHomeVisualizations: selected => write(async db => {
        await db.withExclusiveTransactionAsync(async transaction => {
          await saveHomeVisualizationsRecord(transaction, selected);
          await loadTrackerSetup(transaction, ['visuals']);
        });
      }, undefined),
      saveBudgetOrder: (month, categories) => write(db => saveBudgetOrderRecord(db, month, categories), undefined),
      recoverBackup: async backup => {
        if (locked || !active || connection || !recoveryAllowed) throw new Error('Recovery is not available. Tap Retry first.');
        locked = true; setBusy(true);
        const operation = (async () => { await recoverFinanceDatabase(backup); await load(true); })();
        running = operation.catch(() => {});
        try { await operation; }
        catch (cause) {
          recoveryAllowed = !connection;
          if (active) { setError(cause instanceof Error ? cause.message : 'Could not recover records.'); setCanRecover(recoveryAllowed); }
          throw cause;
        }
        finally { locked = false; if (active) setBusy(false); }
      },
      addDebtAmount: addition => write(db => recordDebtAddition(db,addition), 'Borrowed amount added.'),
      correctDebtAmount: (id,amount,expected) => write(db => correctDebtAmount(db,id,amount,expected), 'Original amount updated.'),
      removeDebtAddition: id => write(db => removeDebtAddition(db,id), 'Borrowing deleted.'),
      addDebt: debt => write(db => createDebt(db,debt), 'Debt recorded.'),
      payDebt: payment => write(db => recordDebtPayment(db,payment), 'Repayment recorded.'),
      removeDebt: (id,repayment) => write(db => removeDebtRecord(db,id,repayment), repayment ? 'Repayment deleted.' : 'Debt deleted.'),
      saveAccountOrder: (ids) => write(db => saveAccountOrderRecord(db, ids), undefined),
      saveDisplayName: (name) => write((db) => saveDisplayNameRecord(db, name), 'Name updated.'),
      removeExternal: (id) => write(db => deleteTransaction(db, id), 'External movement deleted.'),
      saveExternal: (record, editing) => write((db) => editing ? updateExternalTransfer(db, record.id, record) : createExternalTransfer(db, record.id, record), editing ? 'External movement updated' : 'External transfer saved', formatMoney(record.amount, true), false, 'info'),
      refresh,
      saveBudget: (budget, creating, original) => write((db) => saveBudgetRecord(db, budget, creating, original), 'Budget saved.'),
      removeBudget: (month, category) => write((db) => deleteBudget(db, month, category), 'Budget deleted.'),
      copyBudgets: (month) => write((db) => copyPreviousBudgets(db, month), 'Budgets copied.'),
      removeAccount: (id) => write((db) => deleteAccount(db, id), 'Account deleted.'),
      completeSetup: (cents, name, accountName, balanceProvided) => write((db) => completeCashSetup(db, cents, name, accountName, balanceProvided), 'Cash account ready.'),
      resetData: () => write((db) => resetFinancialData(db), 'Data reset.', undefined, true),
      saveGoal: (goal, creating, newAccount) => write((db) => saveGoalRecord(db, goal, creating, newAccount), creating ? 'Goal added.' : 'Goal updated.'),
      removeGoal: (id) => write((db) => deleteGoal(db, id), 'Goal removed.'),
      adjustBalance: (id, accountId, target, expected) => write((db) => adjustAccountBalance(db, id, accountId, target, expected), 'Balance adjusted.'),
      restoreBackup: (backup) => write((db) => restoreBackupRecords(db, backup), 'Backup restored.', undefined, true),
      getBackupJson: async () => {
        if (locked || !active || !connection) throw new Error('Please wait for records to finish loading.');
        // A validated, fully loaded snapshot avoids opening another SQLite transaction.
        const data = loadedSnapshot.current;
        if (!data) throw new Error('Please wait for records to finish loading.');
        return serializeBackup(data.accounts, data.transactions, new Date().toISOString(), data.goals, data.budgets, data.debts, data.debtPayments, data.debtAdditions, data.scheduledIncome, data.paymentsDue);
      },
      saveAccount: (account, creating, balanceChange) => write(async db => {
        await (balanceChange && !creating ? saveAccountWithBalance(db, account, balanceChange) : saveAccountRecords(db, account, creating));
        await loadTrackerSetup(db, ['accounts']);
      }, creating ? 'Account added.' : 'Account updated.'),
      saveOpeningBalance: (amount) => write((db) => updateOpeningBalance(db, amount), 'Opening balance saved.'),
      newSubmissionId: async () => {
        if (locked || !active || !connection) throw new Error('Please wait for records to finish loading.');
        return createTransactionId(connection);
      },
      saveTransaction: (id, draft, editing) => write((db) => editing ? updateTransaction(db, id, draft) : createTransaction(db, id, draft),
        editing ? 'Transaction updated' : (draft.type === 'TRANSFER' ? 'Transfer saved' : draft.type === 'INCOME' ? 'Income saved' : 'Expense saved'), formatMoney(draft.amount, true) + (draft.type === 'TRANSFER' ? '' : ' in ' + draft.category), false, draft.type === 'INCOME' ? 'income' : draft.type === 'EXPENSE' ? 'expense' : 'info'),
      removeTransaction: (id) => write((db) => deleteTransaction(db, id), 'Transaction removed.'),
    };
    void refresh();
    let timer: ReturnType<typeof setInterval> | undefined;
    function stopDateTimer() { if (timer) clearInterval(timer); timer = undefined; }
    function startDateTimer() {
      stopDateTimer();
      timer = setInterval(() => { if (loadedDate !== philippineDateTime().transactionDate) void refresh(); }, 60_000);
    }
    if (AppState.currentState === 'active') startDateTimer();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') { void refresh(); startDateTimer(); } else stopDateTimer();
    });
    return () => {
      active = false; subscription.remove(); stopDateTimer(); actions.current = null;
      void running.finally(async () => { await connection?.closeAsync(); }).catch(() => {});
    };
  }, []);
  if (!snapshot && (!error || (busy && !canRecover))) return <ThemedView accessibilityLabel="Opening Kuwenta" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.background }}>
    <Image source={require('../../../assets/images/kuwenta-app-icon.png')} contentFit="contain" accessible={false} style={{ width: 96, height: 96, borderRadius: 22 }} />
  </ThemedView>;
  if (!snapshot) return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}><FinanceScreen title="Kuwenta">
    <ThemedText accessibilityRole="alert">{error}</ThemedText>
    <ActionButton label="Retry" disabled={busy} onPress={() => { void actions.current?.refresh(); }} />
    {canRecover ? <BackupImportPreview recovery busy={busy} onRestore={backup => actions.current?.recoverBackup(backup) ?? Promise.reject(new Error('App is closing.'))} onNotice={message => setError(message)} /> : null}
  </FinanceScreen></KeyboardAvoidingView>;
  if (snapshot.needsCashSetup) return <CashSetup busy={busy} onComplete={(cents, name, accountName, balanceProvided) => actions.current?.completeSetup(cents, name, accountName, balanceProvided) ?? Promise.reject(new Error('App is closing.'))} />;
  if (!report?.summary) return <FinanceScreen title="Reporting error"><ThemedText accessibilityRole="alert">{report?.error}</ThemedText><ActionButton label="Current month" onPress={() => setSelectedMonth(null)} /></FinanceScreen>;
  const unavailable = () => Promise.reject(new Error('App is closing.'));
  return <Context.Provider value={{ ...snapshot, busy, month: selectedMonth ?? snapshot.month, currentMonth: snapshot.month, summary: report.summary,
    addDebtAmount: addition => actions.current?.addDebtAmount(addition) ?? unavailable(),
    correctDebtAmount: (id,amount,expected) => actions.current?.correctDebtAmount(id,amount,expected) ?? unavailable(),
    removeDebtAddition: id => actions.current?.removeDebtAddition(id) ?? unavailable(),
    addDebt: debt => actions.current?.addDebt(debt) ?? unavailable(),
    payDebt: payment => actions.current?.payDebt(payment) ?? unavailable(),
    removeDebt: (id,repayment) => actions.current?.removeDebt(id,repayment) ?? unavailable(),
    showNotice: (message, error = false) => setNotice({ message, tone: error ? 'error' : 'success', expiresAt: Date.now() + (error ? 7000 : 4000) }),
    saveTrackerSetup: state => actions.current?.saveTrackerSetup(state) ?? unavailable(),
    saveHomeVisualizations: selected => actions.current?.saveHomeVisualizations(selected) ?? unavailable(),
    saveBudgetOrder: (month, categories) => actions.current?.saveBudgetOrder(month, categories) ?? unavailable(),
    recoverBackup: backup => actions.current?.recoverBackup(backup) ?? unavailable(),
    saveAccountOrder: (ids) => actions.current?.saveAccountOrder(ids) ?? unavailable(),
    setMonth: (month) => { if (!isValidMonth(month)) throw new Error('Invalid reporting month.'); setSelectedMonth(month === snapshot.month ? null : month); },
    saveDisplayName: (name) => actions.current?.saveDisplayName(name) ?? unavailable(),
    saveExternal: (record, editing) => actions.current?.saveExternal(record, editing) ?? unavailable(),
    removeExternal: id => actions.current?.removeExternal(id) ?? unavailable(),
    saveBudget: (budget, creating, original) => actions.current?.saveBudget(budget, creating, original) ?? unavailable(),
    removeBudget: (month, category) => actions.current?.removeBudget(month, category) ?? unavailable(),
    copyBudgets: (month) => actions.current?.copyBudgets(month) ?? unavailable(),
    savePaymentPlan: (payment,creating) => actions.current?.savePaymentPlan(payment,creating) ?? unavailable(),
    removePaymentPlan: id => actions.current?.removePaymentPlan(id) ?? unavailable(),
    payPlannedPayment: (id,date,paid) => actions.current?.payPlannedPayment(id,date,paid) ?? unavailable(),
    saveIncomeSchedule: (schedule, creating) => actions.current?.saveIncomeSchedule(schedule,creating) ?? unavailable(),
    removeIncomeSchedule: id => actions.current?.removeIncomeSchedule(id) ?? unavailable(),
    receiveScheduledIncome: (id,date,received) => actions.current?.receiveScheduledIncome(id,date,received) ?? unavailable(),
    saveGoal: (goal, creating, newAccount) => actions.current?.saveGoal(goal, creating, newAccount) ?? unavailable(),
    removeAccount: (id) => actions.current?.removeAccount(id) ?? unavailable(),
    removeGoal: (id) => actions.current?.removeGoal(id) ?? unavailable(),
    adjustBalance: (id, accountId, target, expected) => actions.current?.adjustBalance(id, accountId, target, expected) ?? unavailable(),
    refresh: () => actions.current?.refresh() ?? Promise.resolve(),
    completeSetup: (cents, name, accountName, balanceProvided) => actions.current?.completeSetup(cents, name, accountName, balanceProvided) ?? unavailable(),
    resetData: () => actions.current?.resetData() ?? unavailable(),
    restoreBackup: (backup) => actions.current?.restoreBackup(backup) ?? unavailable(),
    getBackupJson: () => actions.current?.getBackupJson() ?? unavailable(),
    saveAccount: (account, creating, balanceChange) => actions.current?.saveAccount(account, creating, balanceChange) ?? unavailable(),
    saveOpeningBalance: (amount) => actions.current?.saveOpeningBalance(amount) ?? unavailable(),
    newSubmissionId: () => actions.current?.newSubmissionId() ?? unavailable(),
    saveTransaction: (id, draft, editing) => actions.current?.saveTransaction(id, draft, editing) ?? unavailable(),
    removeTransaction: (id) => actions.current?.removeTransaction(id) ?? unavailable(),
  }}><ThemedView key={restoreVersion} style={{ flex: 1 }}>
    {error ? <ThemedView style={{ padding: 16, gap: 8, backgroundColor: theme.errorSurface }}><ThemedText style={{ color: theme.error }} accessibilityRole="alert">{error}</ThemedText>
      <ActionButton label="Retry" disabled={busy} onPress={() => { void actions.current?.refresh(); }} /></ThemedView> : null}
    {children}
    <NotificationTapObserver />
    <FinanceNotice notice={notice} onDismiss={() => setNotice(null)} />
  </ThemedView></Context.Provider>;
}
export function useFinance(): FinanceState {
  const value = useContext(Context);
  if (!value) throw new Error('FinanceProvider is missing.');
  return value;
}

function NotificationTapObserver() {
  const navigation = useRootNavigationState();
  useEffect(() => {
    if (!navigation?.key) return;
    return observeNotificationTaps((screen, scope) => router.navigate(screen === 'budgets' ? { pathname: '/budgets', params: scope ? { scope } : {} } : '/'));
  }, [navigation?.key]);
  return null;
}
