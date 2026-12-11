import { TransactionDateTime } from '../components/transactions/transaction-date-time';
import { ContextualTip } from '../components/shared/contextual-tip';
import { ThemedText } from "@/components/themed-text";
import { useAmountVisibility } from "@/hooks/amount-visibility";
import { useTheme } from "@/hooks/use-theme";
import { Ionicons } from "@react-native-vector-icons/ionicons";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  TextInput,
  View,
} from "react-native";
import { BudgetList } from "../components/budgets/budget-list";
import { BudgetPeriodPicker } from "../components/budgets/budget-period-picker";
import { BudgetUsage } from "../components/budgets/budget-usage";
import {
  CategoryIcon,
  categoryVisual,
} from "../components/shared/category-visual";
import {
  useConfirmation,
  type ConfirmationOptions,
} from "../components/shared/confirmation";
import { FieldError } from "../components/shared/field-error";
import { MoneyField } from "../components/shared/money-field";
import { SelectionSheet } from "../components/shared/selection-sheet";
import {
  ActionButton,
  BackButton,
  FinanceScreen,
  IconButton,
} from "../components/shared/ui";
import {
  budgetPeriodKey,
  budgetPeriodLabel,
  budgetPeriodRange,
  isBudgetPeriodKey,
  budgetPeriodState,
  type BudgetPeriod,
} from "../domain/budget-periods";
import {
  BUDGET_CATEGORIES,
  OVERALL_BUDGET,
  budgetGroups,
  budgetReport,
  mergeBudgetOrder,
  validateBudget,
} from "../domain/budgets";
import { calculateCurrentMoney } from "../domain/calculations";
import { philippineDateTime } from "../domain/dates";
import { formatEditableMoney } from "../domain/inputs";
import { formatMoney, moneyInput, parseMoney } from "../domain/money";
import { type Budget } from "../domain/types";
import { useFinance } from "../provider";

export default function BudgetsScreen() {
  const params = useLocalSearchParams<{
    add?: string;
    category?: string;
    scope?: string;
    history?: string;
  }>();
  const finance = useFinance();
  const theme = useTheme();
  const { formatAmount } = useAmountVisibility();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const confirmation = useConfirmation();
  const { budgets, transactions, busy } = finance;
  const initialScope =
    typeof params.scope === "string" && isBudgetPeriodKey(params.scope)
      ? params.scope
      : undefined;
  const [period, setPeriod] = useState<BudgetPeriod | "all">(() =>
    initialScope ? budgetPeriodRange(initialScope).period : "all",
  );
  useEffect(() => {
    if (initialScope) {
      const range = budgetPeriodRange(initialScope);
      setPeriod(range.period);
      if (range.period === "monthly") finance.setMonth(initialScope);
    }
  }, [initialScope]);
  const today = finance.currentDate ?? philippineDateTime().transactionDate;
  const [showHistory, setShowHistory] = useState(
    params.history === "1" ||
      Boolean(initialScope && budgetPeriodRange(initialScope).end < today),
  );
  const month = period === "custom" && initialScope && budgetPeriodRange(initialScope).period === "custom" ? initialScope : budgetPeriodKey(period === "all" ? "daily" : period, today);
  const groups = useMemo(() => {
    const groups = budgetGroups(
      budgets,
      transactions,
      period,
      today,
      showHistory,
    );
    return showHistory ? groups.filter((group) => group.end < today) : groups;
  }, [budgets, transactions, period, today, showHistory]);
  const report = useMemo(
    () => budgetReport(budgets, transactions, month),
    [budgets, transactions, month],
  );
  const available = useMemo(
    () => calculateCurrentMoney(finance.accounts, transactions).availableMoney,
    [finance.accounts, transactions],
  );
  const [editor, setEditor] = useState<{
    category: string;
    amount: string;
    creating: boolean;
    month: string;
    customStart?: string;
    customEnd?: string;
    original?: Budget;
  } | null>(null);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [unbudgetedOpen, setUnbudgetedOpen] = useState(false);
  function setError(message: string) {
    if (message) finance.showNotice(message, true);
  }
  const [rejected, setRejected] = useState(false);
  const [working, setWorking] = useState(false);
  const amountInput = useRef<TextInput>(null);
  const pending = useRef(false);
  const locked = busy || working;
  useEffect(() => {
    const listener = BackHandler.addEventListener(
      "hardwareBackPress",
      () => pending.current || locked,
    );
    return () => listener.remove();
  }, [locked]);
  useEffect(() => {
    const existing = budgets.find(
      (row) =>
        row.month === (initialScope ?? month) &&
        row.category === params.category,
    );
    const unusedCategory = BUDGET_CATEGORIES.find(
      (category) => !report.rows.some((row) => row.category === category),
    );
    setEditor((current) =>
      current?.creating && !existing && unusedCategory
        ? {
            ...current,
            category: report.rows.some(
              (row) => row.category === current.category,
            )
              ? unusedCategory
              : current.category,
          }
        : existing
          ? {
              month: existing.month,
              original: existing,
              category: existing.category,
              amount: formatEditableMoney(moneyInput(existing.limitAmount))!,
              creating: false,
            }
          : params.add === "1" && unusedCategory
            ? { category: unusedCategory, amount: "", creating: true, month }
            : null,
    );
    setCategoryOpen(false);
    setFieldErrors({});
    setError("");
    setRejected(false);
    // Route intent initializes the editor; saving does not reopen it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.add, params.category, initialScope]);
  useEffect(() => {
    setEditor((current) =>
      current?.creating && budgetPeriodRange(current.month).period !== "custom"
        ? {
            ...current,
            month: budgetPeriodKey(
              budgetPeriodRange(current.month).period,
              today,
            ),
          }
        : current,
    );
  }, [today]);
  async function perform(operation: () => Promise<void>) {
    setWorking(true);
    setError("");
    try {
      await operation();
      setEditor(null);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not update budgets.",
      );
    } finally {
      pending.current = false;
      setWorking(false);
    }
  }
  function confirm(
    title: string,
    message: string,
    operation: () => Promise<void>,
    destructive = false,
    summary: ConfirmationOptions = {},
  ) {
    if (locked || pending.current) return;
    pending.current = true;
    Keyboard.dismiss();
    confirmation.alert(
      title,
      message,
      [
        {
          text: "Cancel",
          style: "cancel",
          onPress: () => {
            pending.current = false;
          },
        },
        {
          text: destructive ? "Delete" : "Confirm",
          style: destructive ? "destructive" : "default",
          onPress: () => {
            void perform(operation);
          },
        },
      ],
      { ...summary, icon: destructive ? "trash-outline" : "pie-chart-outline" },
    );
  }
  function save() {
    if (!editor || locked || pending.current || rejected) return;
    let budget: Budget;
    const invalidDates = budgetPeriodRange(editor.month).period === 'custom' && (editor.customEnd ?? budgetPeriodRange(editor.month).end) < (editor.customStart ?? budgetPeriodRange(editor.month).start);
    try {
      budget = {
        month: budgetPeriodRange(editor.month).period === 'custom'
          ? budgetPeriodKey('custom', editor.customStart ?? budgetPeriodRange(editor.month).start, editor.customEnd ?? budgetPeriodRange(editor.month).end)
          : editor.month,
        category: editor.category,
        limitAmount: parseMoney(editor.amount.replace(/,/g, "")),
      };
      if (budgetPeriodRange(budget.month).period === 'custom') budget.repeat = false;
      validateBudget(budget);
      budgetReport(
        [
          ...budgets.filter(
            (row) =>
              row.month !== budget.month || row.category !== budget.category,
          ),
          budget,
        ],
        transactions,
        budget.month,
      );
    } catch (cause) {
      setFieldErrors({
        [invalidDates ? 'period' : 'amount']: cause instanceof Error ? cause.message : 'Invalid budget.',
      });
      setError(cause instanceof Error ? cause.message : "Invalid budget.");
      if (invalidDates) Keyboard.dismiss(); else amountInput.current?.focus();
      return;
    }
    const creating = editor.creating;
    const original = editor.original;
    const moved = original && original.month !== budget.month;
    if (
      creating ||
      (original && !moved && original.limitAmount === budget.limitAmount)
    ) {
      pending.current = true;
      void perform(() => finance.saveBudget(budget, creating, original));
    } else if (original) {
      confirm(
        "Save budget changes?",
        budgetPeriodRange(budget.month).period === 'custom' ? 'Updates this one-time budget. Spending is counted within its selected dates.' : moved
          ? "Moves this budget and its renewal to the selected period. Recorded expenses stay unchanged."
          : "Updates this limit. The latest active limit repeats next period; past spending stays unchanged.",
        () => finance.saveBudget(budget, false, original),
        false,
        {
          rows: [
            { label: "Category", value: budget.category },
            { label: "Period", value: budgetPeriodLabel(budget.month) },
            { label: "Limit", value: formatMoney(budget.limitAmount) },
          ],
          change: moved
            ? {
                label: "Budget period",
                before: budgetPeriodLabel(original.month),
                after: budgetPeriodLabel(budget.month),
              }
            : {
                label: "Budget limit",
                before: formatMoney(original.limitAmount),
                after: formatMoney(budget.limitAmount),
              },
        },
      );
    }
  }

  function renderBudget(
    row: ReturnType<typeof budgetReport>["rows"][number],
    totalRemaining: number,
    current: boolean,
    onHold?: (event: import("react-native").GestureResponderEvent) => void,
  ) {
    return (
      <View
        key={row.category}
        style={{
          gap: 8,
        }}
      >
        <BudgetUsage
          row={row}
          periodState={budgetPeriodState(row.month, today)}
          onHold={onHold}
          available={available}
          totalRemaining={totalRemaining}
          currentMonth={current}
          actions={
            <View style={{ flexDirection: "row", gap: 4 }}>
              <IconButton
                icon="pencil-outline"
                label={"Edit " + row.category + " budget"}
                disabled={locked}
                onPress={() => {
                  setEditor({
                    month: row.month,
                    original: row,
                    category: row.category,
                    amount: formatEditableMoney(moneyInput(row.limitAmount))!,
                    creating: false,
                  });
                  setFieldErrors({});
                  setError("");
                  setRejected(false);
                }}
              />
            </View>
          }
        />
      </View>
    );
  }

  const unused = BUDGET_CATEGORIES.filter(
    (category) =>
      !budgets.some(
        (row) =>
          row.month === (editor?.month ?? month) && row.category === category,
      ),
  );
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <FinanceScreen
        title={showHistory && !editor ? "Budget history" : "Budgets"}
        scrollEnabled={!dragging}
        tabScreen={false}
        headerLeading={<BackButton disabled={locked} />}
        headerAccessory={
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            {editor?.original ? (
              <IconButton
                icon="trash-outline"
                destructive
                label={"Delete " + editor.original.category + " budget"}
                disabled={locked}
                onPress={() => {
                  const original = editor.original!;
                  confirm(
                    "Delete budget?",
                    "Remove " +
                      original.category +
                      " budget for " +
                      budgetPeriodLabel(original.month) +
                      (budgetPeriodRange(original.month).period === 'custom' ? '? This removes the one-time budget. Your expenses are kept.' : '? Deleting the latest period also stops its renewal. Your expenses are kept.'),
                    () =>
                      finance.removeBudget(original.month, original.category),
                    true,
                    {
                      rows: [
                        { label: "Category", value: original.category },
                        {
                          label: "Period",
                          value: budgetPeriodLabel(original.month),
                        },
                        {
                          label: "Limit",
                          value: formatMoney(original.limitAmount),
                        },
                      ],
                    },
                  );
                }}
              />
            ) : null}
            {!editor ? (
              <ActionButton
                compact
                primary
                icon="add"
                label="Add"
                disabled={locked || unused.length === 0}
                onPress={() => {
                  setShowHistory(false);
                  setEditor({
                    month,
                    category: unused[0],
                    amount: "",
                    creating: true,
                  });
                  setRejected(false);
                  setFieldErrors({});
                  setError("");
                }}
              />
            ) : null}
          </View>
        }
      >
        <ContextualTip id="budgets" used={finance.budgets.length > 0} />
        {!editor ? (
          <BudgetPeriodPicker
            period={period}
            date={today}
            disabled={locked}
            onPeriodChange={setPeriod}
            allowAll
            showDate={false}
          />
        ) : null}
        {!editor ? (
          <>
            {groups.length > 1 && groups.some(group => group.period === 'custom') ? <ThemedText type="small" themeColor="textSecondary">Limits can overlap. Each period is tracked separately.</ThemedText> : null}
        {groups.map((group) => (
              <View key={group.scope} style={{ gap: 8 }}>
                <View style={{ gap: 4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <ThemedText type="smallBold" style={{ flex: 1, fontSize: 13, lineHeight: 18 }}>{group.period === 'daily' ? 'Daily' : group.period === 'weekly' ? 'Weekly' : group.period === 'custom' ? 'Custom dates' : 'Monthly'}</ThemedText>
                    {budgetPeriodState(group.scope, today) !== 'Active' ? <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 11 }}>{budgetPeriodState(group.scope, today)}</ThemedText> : null}
                  </View>
                  <ThemedText type="small" themeColor="textSecondary">{budgetPeriodLabel(group.scope)}</ThemedText>
                  {group.rows.length > 1 && !group.rows.some(row => row.category === OVERALL_BUDGET) ? <ThemedText type="small" themeColor="textSecondary">{formatAmount(group.budgetedSpent, true)} spent of {formatAmount(group.totalLimit, true)}</ThemedText> : null}
                </View>
                {group.rows
                  .filter((row) => row.category === OVERALL_BUDGET)
                  .map((row) => (
                    <View key={row.category}>
                      {renderBudget(
                        row,
                        group.positiveRemaining,
                        group.start <= today && group.end >= today,
                      )}
                    </View>
                  ))}
                {group.rows.some((row) => row.category === OVERALL_BUDGET) &&
                group.rows.some((row) => row.category !== OVERALL_BUDGET) ? (
                  <ThemedText type="smallBold">Category limits</ThemedText>
                ) : null}
                <BudgetList
                  key={
                    group.scope +
                    JSON.stringify(group.rows.map((row) => row.category))
                  }
                  rows={group.rows.filter(
                    (row) => row.category !== OVERALL_BUDGET,
                  )}
                  disabled={locked}
                  onDraggingChange={setDragging}
                  onReorder={(categories) =>
                    finance.saveBudgetOrder(
                      group.scope,
                      mergeBudgetOrder(
                        group.rows.map((row) => row.category),
                        categories,
                      ),
                    )
                  }
                  renderRow={(row, onHold) =>
                    renderBudget(
                      row,
                      group.positiveRemaining,
                      group.start <= today && group.end >= today,
                      onHold,
                    )
                  }
                />
              </View>
            ))}
            {groups.length === 0 ? (
              <ThemedText type="small" themeColor="textSecondary">
                {showHistory
                  ? "No past budgets for this period."
                  : "No current budgets. Tap Add to set a spending limit."}
              </ThemedText>
            ) : null}
          </>
        ) : null}
        {!editor ? (
          <ActionButton
            compact
            bordered
            label={showHistory ? "Current budgets" : "Budget history"}
            disabled={locked}
            onPress={() => setShowHistory(!showHistory)}
          />
        ) : null}
        {editor && (
          <View
            style={{
              gap: 10,
              padding: 14,
              borderRadius: 16,
              backgroundColor: theme.backgroundElement,
            }}
          >
            <ThemedText type="smallBold" accessibilityRole="header" style={{ fontSize: 18, lineHeight: 24 }}>{editor.creating ? 'Add budget' : 'Edit budget'}</ThemedText>
            <ThemedText type="smallBold">Spending covered</ThemedText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Budget category"
              disabled={locked || !editor.creating}
              onPress={() => {
                Keyboard.dismiss();
                setCategoryOpen(true);
              }}
              style={{
                minHeight: 48,
                padding: 12,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: theme.controlBorder,
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
              }}
            >
              <CategoryIcon category={editor.category} compact />
              <ThemedText type="small" numberOfLines={2} style={{ flex: 1 }}>
                {editor.category}
              </ThemedText>
              {editor.creating ? (
                <Ionicons
                  name="chevron-down"
                  size={16}
                  color={theme.textSecondary}
                />
              ) : null}
            </Pressable>
            <ThemedText type="smallBold">Budget limit (PHP)</ThemedText>
            <FieldError message={fieldErrors.amount} />
            <MoneyField
              ref={amountInput}
              accessibilityLabel="Budget limit in pesos"
              autoFocus
              value={editor.amount}
              editable={!locked}
              placeholder="0"
              placeholderTextColor={theme.textSecondary}
              onValueChange={(amount) => {
                setEditor({ ...editor, amount });
                setRejected(false);
                setFieldErrors({});
                setError("");
              }}
              onRejected={() => {
                setFieldErrors({
                  amount: "Use digits and up to two decimal places.",
                });
                setRejected(true);
                setError("Use digits and up to two decimal places.");
              }}
              style={{
                color: theme.text,
                fontSize: 22,
                padding: 12,
                borderWidth: 1,
                backgroundColor: theme.backgroundInput,
                borderColor: fieldErrors.amount ? theme.error : theme.controlBorder,
                borderRadius: 12,
              }}
            />
            <ThemedText type="smallBold">Budget period</ThemedText>
            <BudgetPeriodPicker
              period={budgetPeriodRange(editor.month).period}
              date={budgetPeriodRange(editor.month).start}
              disabled={locked}
              onPeriodChange={(value) => {
                if (value === "all") return;
                setEditor({
                  ...editor,
                  customStart: undefined, customEnd: undefined,
                  month:
                    editor.original &&
                    budgetPeriodRange(editor.original.month).period === value
                      ? editor.original.month
                      : budgetPeriodKey(value, today),
                });
                setFieldErrors({});
              }}
            />
            <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 11, lineHeight: 16 }}>{budgetPeriodRange(editor.month).period === 'custom' ? 'One-time budget. Does not renew.' : budgetPeriodRange(editor.month).end < today ? 'Past period. Recorded spending stays unchanged.' : budgetPeriodRange(editor.month).period === 'daily' ? 'Renews daily.' : budgetPeriodRange(editor.month).period === 'weekly' ? 'Renews every Monday.' : 'Renews monthly.'}</ThemedText>
            {budgetPeriodRange(editor.month).period === 'custom' ? <View style={{ gap: 8 }}>
              <TransactionDateTime dateOnly dateLabel="Start date" date={editor.customStart ?? budgetPeriodRange(editor.month).start} time="12:00:00" disabled={locked} onDateChange={value => { setEditor({ ...editor, customStart: value }); setFieldErrors({}); }} onTimeChange={() => {}} />
              <TransactionDateTime dateOnly dateLabel="End date" date={editor.customEnd ?? budgetPeriodRange(editor.month).end} time="12:00:00" disabled={locked} onDateChange={value => { setEditor({ ...editor, customEnd: value }); setFieldErrors({}); }} onTimeChange={() => {}} />
              <FieldError message={fieldErrors.period} />
              <ThemedText type="small" themeColor="textSecondary">Includes spending on both dates.</ThemedText>
            </View> : null}
            <ActionButton
              primary
              label={working ? "Saving..." : "Save"}
              disabled={locked || rejected}
              onPress={save}
            />
            <ActionButton
              secondary label="Cancel"
              disabled={locked}
              onPress={() => {
                if (!pending.current) {
                  setEditor(null);
                  setFieldErrors({});
                  setError("");
                }
              }}
            />
          </View>
        )}
        <SelectionSheet
          visible={categoryOpen && Boolean(editor)}
          title="Spending covered"
          options={unused.map((category) => ({
            value: category,
            label: category,
            icon: categoryVisual(category).icon,
          }))}
          selected={editor?.category}
          disabled={locked}
          onClose={() => setCategoryOpen(false)}
          onSelect={(category) =>
            setEditor((current) => (current ? { ...current, category } : null))
          }
        />

        {!editor ? (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: unbudgetedOpen }}
              onPress={() => setUnbudgetedOpen((value) => !value)}
              style={{
                minHeight: 44,
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
              }}
            >
              <ThemedText type="smallBold" style={{ flex: 1 }}>
                Spending without a budget ({report.unbudgeted.length}) |{" "}
                {budgetPeriodLabel(month)}
              </ThemedText>
              <Ionicons
                name={unbudgetedOpen ? "chevron-up" : "chevron-down"}
                size={16}
                color={theme.textSecondary}
              />
            </Pressable>
            {unbudgetedOpen ? (
              report.unbudgeted.length ? (
                report.unbudgeted.map((row) => (
                  <View
                    key={row.category}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <CategoryIcon category={row.category} compact />
                    <ThemedText type="small" style={{ flex: 1 }}>
                      {row.category}
                    </ThemedText>
                    <ThemedText type="small">
                      {formatAmount(row.amount, true)}
                    </ThemedText>
                  </View>
                ))
              ) : (
                <ThemedText type="small" themeColor="textSecondary">
                  No spending outside your budgets.
                </ThemedText>
              )
            ) : null}
          </>
        ) : null}
      </FinanceScreen>
    </KeyboardAvoidingView>
  );
}
