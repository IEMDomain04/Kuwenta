import { DebtSummary } from './debt-summary';
import { dailyCashFlow } from '../../reporting/daily-cash-flow';
import { IncomeSources } from './income-sources';
import { SpendingDayDetails } from './spending-day-details';
import { ThemedText } from "@/components/themed-text";
import { useTheme } from "@/hooks/use-theme";
import { Ionicons } from "@react-native-vector-icons/ionicons";
import { useEffect, useMemo, useState } from "react";
import { Pressable, View, useWindowDimensions } from "react-native";
import { activityWeek, dashboardReport, dashboardSpending } from "../../reporting/dashboard";
import { philippineDateTime } from "../../domain/dates";
import {
  HOME_REPORTING_OPTIONS,
  homeReportingPeriod,
  type HomeReportingSelection,
} from "../../reporting/home-reporting";
import {
  DEFAULT_HOME_VISUALIZATIONS,
  type HomeVisualization,
} from "../../reporting/home-visualizations";
import { useFinance } from "../../provider";
import { AccountBalances } from "../accounts/account-balances";
import { CategorySpending } from "./category-spending";
import { IncomeExpenseChart, SpendingTrend } from "./dashboard-charts";
import { HomeMonthPicker } from "./home-month-picker";
import { SelectionSheet } from "../shared/selection-sheet";

import { SpendingActivity } from "./spending-activity";
import { IncomeExpenseSummary } from "./income-expense-summary";
import { DailySpendingChart } from "./daily-spending-chart";

/** Owns the shared reporting period and daily selection for all Home visuals. */
export function PeriodOverview({
  now,
  onComparisonMonthChange,
  visible = DEFAULT_HOME_VISUALIZATIONS,
}: {
  now: Date;
  onComparisonMonthChange?: (month: string | undefined) => void;
  visible?: readonly HomeVisualization[];
}) {
  const { transactions } = useFinance();
  const today = philippineDateTime(now).transactionDate;
  const theme = useTheme();
  const { fontScale, width } = useWindowDimensions();
  const [selection, setSelection] = useState<HomeReportingSelection>("week");
  const [customMonth, setCustomMonth] = useState(today.slice(0, 7));
  const [periodOpen, setPeriodOpen] = useState(false);
  const [monthOpen, setMonthOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState("");
  const [barDate, setBarDate] = useState("");
  const range = useMemo(
    () => homeReportingPeriod(selection, customMonth, now),
    [selection, customMonth, now],
  );
  const { period, month } = range;
  const monthly = period === "month";
  useEffect(() => {
    onComparisonMonthChange?.(monthly && month < today.slice(0, 7) ? month : undefined);
  }, [monthly, month, today, onComparisonMonthChange]);
  const showBalances = visible.includes("balances");
  const showActivity = visible.includes("activity");
  const showSummary = visible.includes("summary");
  const showCategories = visible.includes("categories");
  const showBars = visible.includes("daily-spending");
  const showTrend = visible.includes("trend");
  const showComparison = visible.includes("comparison");
  const showIncome = visible.includes("income-sources");
  const needsReport = showIncome || showSummary || showCategories || showComparison;
  const needsHistory = needsReport || showActivity || showTrend || showBars;
  const records = useMemo(
    () =>
      needsHistory
        ? transactions.filter((row) => row.transactionDate <= today)
        : [],
    [transactions, today, needsHistory],
  );
  const report = useMemo(
    () =>
      needsReport
        ? dashboardReport(records, period, month, range.anchor)
        : null,
    [records, period, month, range.anchor, needsReport],
  );
  const summaryDays = useMemo(() => showSummary && report ? dailyCashFlow(records, report.start, report.end) : [], [showSummary, records, report]);
  const week = useMemo(
    () =>
      showActivity && period === "week"
        ? activityWeek(records, now, selection === "last-week" ? -1 : 0)
        : null,
    [records, now, selection, period, showActivity],
  );
  // Tiles, bars, and trend share one daily series and the same calendar boundaries.
  const days = useMemo(
    () =>
      !showActivity && !showTrend && !showBars
        ? []
        : (week?.days ??
          dashboardSpending(records, period, month, range.anchor).map(
            (day) => ({ ...day, isToday: day.date === today }),
          )),
    [
      records,
      period,
      month,
      range.anchor,
      today,
      week,
      showActivity,
      showTrend,
      showBars,
    ],
  );

  const selectedActivityDay = showActivity ? days.find(day => day.date === selectedDate) : undefined;
  const paired =
    showActivity && showSummary && width >= 350 && fontScale <= 1.3;
  function choosePeriod(value: HomeReportingSelection) {
    setSelection(value);
    setSelectedDate("");
    setBarDate("");
    if (value === "custom") setMonthOpen(true);
  }

  const periodPicker = (
    <View style={{ gap: 4 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          flexWrap: "wrap",
        }}
      >
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <ThemedText type="smallBold" accessibilityRole="header" style={{ fontSize: 13, lineHeight: 18 }}>Dashboard</ThemedText>
          <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 10, lineHeight: 14 }}>{range.dates}</ThemedText>
        </View>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            flexWrap: "wrap",
          }}
        >
          {selection === "custom" ? (
            <HomeMonthPicker
              compact
              value={customMonth}
              open={monthOpen}
              onOpenChange={setMonthOpen}
              onChange={(value) => {
                setCustomMonth(value);
                setBarDate("");
                setSelectedDate("");
              }}
            />
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={"Choose Home reporting period, " + range.label}
            onPress={() => setPeriodOpen(true)}
            style={{
              minHeight: 44,
              paddingHorizontal: 8,
              borderRadius: 12,
              backgroundColor: theme.backgroundSelected,
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
            }}
          >
            <ThemedText
              type="smallBold"
              themeColor="accent"
              style={{ fontSize: 11, lineHeight: 16 }}
            >
              {selection === "custom" ? "Change period" : range.label}
            </ThemedText>
            <Ionicons name="chevron-down" size={14} color={theme.accent} />
          </Pressable>
        </View>
      </View>
      <SelectionSheet
        visible={periodOpen}
        title="Home reporting period"
        selected={selection}
        options={[...HOME_REPORTING_OPTIONS]}
        disabled={false}
        onClose={() => setPeriodOpen(false)}
        onSelect={(value) => choosePeriod(value as HomeReportingSelection)}
      />
    </View>
  );
  if (
    !showBalances &&
    !showActivity &&
    !showSummary &&
    !showCategories &&
    !showBars &&
    !showTrend &&
    !showComparison &&
    !showIncome
  )
    return null;
  return (
    <View style={{ gap: 12 }}>
      {needsHistory ? periodPicker : null}
      {showActivity || showSummary ? (
        <View
          key={paired ? 'paired' : 'stacked'}
          testID="activity-summary-layout"
          style={{
            flexDirection: paired ? "row" : "column",
            alignItems: "stretch",
            gap: 10,
          }}
        >
          {showActivity ? (
            <SpendingActivity
              standalone={!showSummary}
              days={days}
              range={range}
              selection={selection}
              paired={paired}
              selectedDate={selectedDate}
              today={today}
              weekDifference={week?.difference}
              onSelectDate={(date) => {
                setSelectedDate((current) => current === date ? "" : date);
              }}
            />
          ) : null}
          {showSummary && report ? (
            <IncomeExpenseSummary
              showChart={!showActivity}
              key={report.start + report.end}
              days={summaryDays}
              today={today}
              income={report.income}
              expenses={report.expenses}
              monthly={monthly}
              paired={paired}
              label={range.label}
            />
          ) : null}
        </View>
      ) : null}
      {selectedActivityDay ? <SpendingDayDetails key={'tiles:' + selectedDate} date={selectedDate} spent={selectedActivityDay.expenses} transactions={records} /> : null}
      {showBalances ? <AccountBalances /> : null}
      {visible.includes("debts") ? <DebtSummary today={today} /> : null}
      {showIncome && report ? <IncomeSources key={report.start + report.end} transactions={records} start={report.start} end={report.end} label={range.label} /> : null}
      {showCategories && report ? (
        <CategorySpending
          key={period + report.start + report.end}
          transactions={records}
          start={report.start}
          end={report.end}
          period={period}
          label={range.label}
        />
      ) : null}
      {showBars ? (
        <DailySpendingChart
          transactions={records}
          days={days}
          today={today}
          monthly={monthly}
          label={range.label}
          selectedDate={barDate}
          onSelectDate={(date) => setBarDate(current => current === date ? "" : date)}
        />
      ) : null}
      {showTrend ? (
        <SpendingTrend
          key={period + month + (days[0]?.date ?? "")}
          days={days}
          period={period}
          transactions={records}
          now={now}
          label={range.label}
        />
      ) : null}
      {showComparison && report ? (
        <IncomeExpenseChart income={report.income} expenses={report.expenses} />
      ) : null}
    </View>
  );
}
