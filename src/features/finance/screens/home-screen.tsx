import { KuweImage } from '../components/shared/kuwe-image';
import { calculateCurrentMoney } from '../domain/calculations';
import { UpdateNotice } from '../components/home/update-notice';
import { recapMonths } from '../reporting/monthly-recap';
import { NextIncomePreview, UpcomingPaymentsPreview } from '../components/home/scheduled-previews';
import { InsightsSheet } from '../components/shared/insights-sheet';
import { insightAccent, unavailableInsight, type FinancialInsight } from '../reporting/insight-details';
import { AmountVisibilityButton } from '../components/shared/amount-visibility-button';
import { useAmountVisibility } from '@/hooks/amount-visibility';
import { ThemedText } from "@/components/themed-text";
import { useTheme } from "@/hooks/use-theme";
import { Ionicons } from "@react-native-vector-icons/ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  AppState,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { BudgetOverview } from "../components/budgets/budget-overview";
import { CategoryIcon } from "../components/shared/category-visual";
import { PeriodOverview } from "../components/home/period-overview";
import { ActionButton, AddTransactionButton, FinanceScreen } from "../components/shared/ui";
import { dashboardGreeting, dashboardReport } from "../reporting/dashboard";
import { formatTransactionDateTime, philippineDateTime } from "../domain/dates";
import { exchangeLabel, exchangeSummary } from "../domain/exchanges";
import { moneyInsights } from "../reporting/insights";
import { useFinance } from "../provider";



export default function HomeScreen() {
  const {
    displayName,
    accounts,
    transactions,
    budgets,
    goals,
    debts,
    debtPayments,
    debtAdditions,
    month,
    busy,
    homeVisualizations,
  } = useFinance();
  const theme = useTheme();
  const { hidden: amountsHidden, formatAmount: formatMoney, conceal } = useAmountVisibility();
  const { fontScale } = useWindowDimensions();
  const [draggingBudget, setDraggingBudget] = useState(false);
  const [insightsOpen, setInsightsOpen] = useState(false);
  const [comparisonMonth, setComparisonMonth] = useState<string | undefined>();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    function stop() {
      if (timer) clearInterval(timer);
      timer = undefined;
    }
    function start() {
      stop();
      setNow(new Date());
      timer = setInterval(() => setNow(new Date()), 60000);
    }
    if (AppState.currentState === "active") start();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") start();
      else stop();
    });
    return () => {
      stop();
      subscription.remove();
    };
  }, []);
  const recent = useMemo(
    () =>
      transactions
        .filter((row) => row.type !== "EXTERNAL" && !row.exchangeParentId)
        .sort(
          (a, b) =>
            b.transactionDate.localeCompare(a.transactionDate) ||
            b.transactionTime.localeCompare(a.transactionTime) ||
            b.createdAt.localeCompare(a.createdAt) ||
            b.id.localeCompare(a.id),
        )
        .slice(0, 5),
    [transactions],
  );
  const hasActivity = transactions.some(
    (record) => record.type === "INCOME" || record.type === "EXPENSE",
  );
  const today = dashboardReport(transactions, "day", month, now);
  const dateLabel = new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(now);
  const message = !hasActivity
    ? "Your money story starts here. Record your first income or expense to see your activity."
    : today.expenses
      ? "You spent " +
        formatMoney(today.expenses) +
        " today. Tap to review your spending and budget details."
      : today.income
        ? "You recorded " +
          formatMoney(today.income) +
          " in income today. Keep recording your activity to build a clearer picture."
        : "No income or expenses recorded today. Your previous activity is ready to review below.";
  const insightDate = philippineDateTime(now).transactionDate;
  const recapAvailable = useMemo(() => recapMonths(transactions, debtPayments, insightDate).length > 0, [transactions, debtPayments, insightDate]);
  const insights = useMemo(() => {
    try {
      const details: FinancialInsight[] = [];
      moneyInsights(
        accounts,
        transactions,
        budgets,
        goals,
        new Date(insightDate + "T00:00:00+08:00"),
        { debts, payments: debtPayments, additions: debtAdditions },
        details,
        comparisonMonth,
      );
      return details;
    } catch {
      return [unavailableInsight];
    }
  }, [accounts, transactions, budgets, goals, debts, debtPayments, debtAdditions, insightDate, comparisonMonth]);
  const insightMessage = insights[0]?.message ?? message;
  const money = useMemo(() => calculateCurrentMoney(accounts, transactions), [accounts, transactions]);
  const reportingVisuals = homeVisualizations.filter(value => value !== "next-income" && value !== "upcoming-payments");
  return (
    <FinanceScreen
      scrollEnabled={!draggingBudget}
      floatingAction={<AddTransactionButton disabled={busy} />}
    >
      <View style={[styles.greeting, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }]}>
        <ThemedText type="small" themeColor="textSecondary" style={{ flex: 1 }}>{dateLabel}</ThemedText>
        <AmountVisibilityButton />
      </View>
      <UpdateNotice busy={busy} />
        <LinearGradient colors={[theme.backgroundSelected, theme.background]} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={styles.hero}>
          <ThemedText accessibilityRole="header" style={styles.heading} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
              {dashboardGreeting("", now).slice(0, -1)}{displayName?.trim() ? <>{", "}<ThemedText style={[styles.heading, { fontWeight: '700', color: theme.income }]}>{displayName.trim()}</ThemedText></> : null}!
            </ThemedText>
          <View style={styles.heroRow}>
          <KuweImage expression={amountsHidden ? 'covering-eyes' : 'friendly'} style={styles.kuwe} />
          <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
            <Pressable accessibilityRole="button" accessibilityLabel="View money insights" accessibilityHint="Opens full insight details" onPress={() => setInsightsOpen(true)} style={({ pressed }) => ({ gap: 8, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: theme.controlBorder, backgroundColor: theme.backgroundElement, opacity: pressed ? 0.7 : 1 })}>
              <View style={{ position: 'absolute', left: -5, top: 24, width: 10, height: 10, borderLeftWidth: 1, borderBottomWidth: 1, borderColor: theme.controlBorder, backgroundColor: theme.backgroundElement, transform: [{ rotate: '45deg' }] }} />
              <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
                <Ionicons accessible={false} name={insights[0]?.icon ?? 'bulb-outline'} size={16} color={theme[insightAccent(insights[0] ?? unavailableInsight)]} />
                <ThemedText type="smallBold" style={{ flex: 1, fontSize: 12 }}>Kuwe's insight</ThemedText>
                <Ionicons accessible={false} name="chevron-forward" size={14} color={theme.textSecondary} />
              </View>
              <ThemedText type="small" style={{ fontSize: 12, lineHeight: 18 }} numberOfLines={fontScale > 1.3 ? undefined : 5}>{conceal(insightMessage.split('\n')[0])}</ThemedText>
            </Pressable>
          </View>
          </View>
        </LinearGradient>
        <View style={[styles.moneyCard, { backgroundColor: theme.backgroundElement }]}>
          {[{ label: 'Available to spend', value: money.availableMoney, primary: true }, { label: 'Total money', value: money.totalMoney, primary: false }].map((item, index) => <View key={item.label} style={{ flex: item.primary ? 1.15 : 1, minWidth: 0, gap: 8, paddingLeft: index ? 8 : 0, borderLeftWidth: index ? 1 : 0, borderColor: theme.border }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <ThemedText type="small" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ flexShrink: 1, fontSize: 12, lineHeight: 18, fontWeight: item.primary ? '600' : '400', color: item.primary ? theme.text : theme.textSecondary }}>{item.label}</ThemedText>

            </View>
            <ThemedText style={{ fontSize: item.primary ? (fontScale > 1.3 ? 22 : 26) : 20, lineHeight: 34, fontWeight: item.primary ? '700' : '500', color: item.primary ? theme.income : theme.text, fontVariant: ['tabular-nums'] }} adjustsFontSizeToFit minimumFontScale={0.65} numberOfLines={1}>{formatMoney(item.value)}</ThemedText>
          </View>)}
        </View>

        <View style={styles.quickActions}>
          {([
            { label: 'Add expense', icon: 'remove-circle-outline', color: theme.expense, background: theme.expenseSurface, route: { pathname: '/transaction', params: { type: 'EXPENSE' } } },
            { label: 'Add income', icon: 'add-circle-outline', color: theme.income, background: theme.incomeSurface, route: { pathname: '/transaction', params: { type: 'INCOME' } } },
            { label: 'Transfer', icon: 'swap-horizontal', color: theme.transfer, background: theme.transferSurface, route: '/transfer' },
          ] as const).map(item => <Pressable key={item.label} accessibilityRole="button" accessibilityLabel={item.label} disabled={busy} accessibilityState={{ disabled: busy }} onPress={() => router.push(item.route)} style={({ pressed }) => [styles.quickAction, { backgroundColor: item.background, opacity: pressed || busy ? 0.5 : 1 }]}>
            <Ionicons accessible={false} name={item.icon} size={28} color={item.color} />
            <ThemedText type="smallBold" style={{ color: item.color, textAlign: 'center', fontSize: 12 }}>{item.label}</ThemedText>
          </Pressable>)}
        </View>
      <InsightsSheet visible={insightsOpen} title="Money insights" insights={insights} onClose={() => setInsightsOpen(false)} />
      {recapAvailable ? <ActionButton label="Monthly recap" soft icon="calendar-outline" onPress={() => router.push("/monthly-recap")} /> : null}
      {homeVisualizations.length === 0 ? <ActionButton label="Choose dashboard visuals" soft icon="options-outline" onPress={() => router.push({ pathname: '/settings', params: { section: 'visuals' } })} /> : null}
      {(reportingVisuals.includes("balances") || reportingVisuals.includes("debts")) || (hasActivity &&
      reportingVisuals.some(
        (value) => value !== "budgets" && value !== "balances",
      )) ? (
        <PeriodOverview onComparisonMonthChange={setComparisonMonth} now={now} visible={hasActivity ? reportingVisuals : reportingVisuals.filter(value => value === "balances" || value === "debts")} />
      ) : null}
      {homeVisualizations.includes("next-income") ? <NextIncomePreview today={insightDate} /> : null}
      {homeVisualizations.includes("upcoming-payments") ? <UpcomingPaymentsPreview today={insightDate} /> : null}
      {homeVisualizations.includes("budgets") ? (
        <BudgetOverview
          compact
          onDraggingChange={setDraggingBudget}
          reportingMonth={philippineDateTime(now).transactionDate.slice(0, 7)}
        />
      ) : null}
      {recent.length > 0 ? (
        <View
          style={{
            backgroundColor: theme.backgroundElement,
            borderRadius: 20,
            padding: 12,
            gap: 4,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
            }}
          >
            <ThemedText
              type="smallBold"
              style={{ fontSize: 13 }}
              accessibilityRole="header"
            >
              Recent transactions
            </ThemedText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="See all transactions"
              onPress={() => router.navigate("/transactions")}
              style={{
                minHeight: 44,
                justifyContent: "center",
                paddingHorizontal: 8,
              }}
            >
              <ThemedText type="small" themeColor="accent">
                See all
              </ThemedText>
            </Pressable>
          </View>
          {recent.map((transaction, index) => {
            const account =
              accounts.find((row) => row.id === transaction.accountId)?.name ??
              "Unknown account";
            const destination =
              accounts.find(
                (row) => row.id === transaction.destinationAccountId,
              )?.name ?? "Unknown account";
            const transfer = transaction.type === "TRANSFER";
            const increase =
              transaction.type === "INCOME" ||
              (transaction.type === "ADJUSTMENT" &&
                transaction.adjustmentDirection === "increase");
            return (
              <Pressable
                key={transaction.id}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel={
                  (transaction.type === "ADJUSTMENT"
                    ? "View account for "
                    : "Edit ") +
                  transaction.category +
                  ", " +
                  formatMoney(transaction.amount) +
                  ", " +
                  formatTransactionDateTime(
                    transaction.transactionDate,
                    transaction.transactionTime,
                  )
                }
                onPress={() =>
                  router.push({
                    pathname:
                      transaction.type === "ADJUSTMENT"
                        ? "/account"
                        : "/transaction",
                    params: {
                      id:
                        transaction.type === "ADJUSTMENT"
                          ? transaction.accountId
                          : transaction.id,
                    },
                  })
                }
                style={({ pressed }) => ({
                  minHeight: 64,
                  paddingVertical: 10,
                  flexDirection: "row",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 8,
                  borderTopWidth: index ? 1 : 0,
                  borderColor: theme.border,
                  opacity: pressed || busy ? 0.5 : 1,
                })}
              >
                <CategoryIcon
                  category={transaction.category}
                  income={transaction.type === "INCOME"}
                  compact
                />
                <View style={{ flex: 1, minWidth: 100, gap: 2 }}>
                  <ThemedText type="smallBold" numberOfLines={1}>
                    {transaction.notes ||
                      (transaction.exchange
                        ? exchangeLabel(transaction.exchange.kind)
                        : transaction.category)}
                  </ThemedText>
                  {transfer ? (
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 4,
                      }}
                    >
                      <ThemedText
                        type="small"
                        numberOfLines={1}
                        themeColor="textSecondary"
                        style={{ flexShrink: 1 }}
                      >
                        {account}
                      </ThemedText>
                      <Ionicons
                        accessible={false}
                        name="arrow-forward"
                        size={12}
                        color={theme.textSecondary}
                      />
                      <ThemedText
                        type="small"
                        numberOfLines={1}
                        themeColor="textSecondary"
                        style={{ flexShrink: 1 }}
                      >
                        {destination}
                      </ThemedText>
                    </View>
                  ) : (
                    <ThemedText
                      type="small"
                      numberOfLines={1}
                      themeColor="textSecondary"
                    >
                      {transaction.category + " / " + account}
                    </ThemedText>
                  )}
                  {transaction.exchange ? <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 11, lineHeight: 16 }}>{formatMoney(transaction.exchange.paid, true)} paid / {formatMoney(transaction.exchange.received, true)} received</ThemedText> : null}
                  <ThemedText
                    type="small"
                    themeColor="textSecondary"
                    style={{ fontSize: 11, lineHeight: 16 }}
                  >
                    {formatTransactionDateTime(
                      transaction.transactionDate,
                      transaction.transactionTime,
                    )}
                  </ThemedText>
                </View>
                <ThemedText
                  testID={transaction.exchange ? "recent-exchange-summary" : undefined}
                  type="smallBold"
                  style={{
                    color: transaction.exchange ? transaction.exchange.received > transaction.exchange.paid ? theme.income : transaction.exchange.received < transaction.exchange.paid ? theme.expense : theme.text : transaction.type === "INCOME" ? theme.income : theme.text,
                    fontVariant: ["tabular-nums"], textAlign: "right", maxWidth: "45%", flexShrink: transaction.exchange ? 0 : 1,
                  }}
                >
                  {transaction.exchange ? conceal(exchangeSummary(transaction.exchange)) : <>{transfer ? "" : increase ? "+" : "\u2212"}{formatMoney(transaction.amount)}</>}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </FinanceScreen>
  );
}
const styles = StyleSheet.create({
  greeting: { gap: 0, paddingBottom: 4 },
  heading: { fontSize: 22, lineHeight: 30, fontWeight: "600" },
  hero: { borderRadius: 24, padding: 12, gap: 8, overflow: 'hidden' },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kuwe: { width: 96, height: 120, flexShrink: 0 },
  moneyCard: { flexDirection: 'row', padding: 16, borderRadius: 20, gap: 8 },
  quickActions: { flexDirection: 'row', gap: 8 },
  quickAction: { flex: 1, minWidth: 0, minHeight: 88, borderRadius: 16, padding: 12, gap: 8, alignItems: 'center', justifyContent: 'center' },
});
