import { DebtSummary } from './debt-summary';
import { dailyCashFlow } from '../../reporting/daily-cash-flow';
import { IncomeSources } from './income-sources';
import { SpendingDayDetails } from './spending-day-details';
import { ThemedText } from "@/components/themed-text";
import { useTheme } from "@/hooks/use-theme";
import { Ionicons } from "@react-native-vector-icons/ionicons";
import { useEffect, useMemo, useState, type ReactNode } from "react";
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
  HOME_VISUALIZATIONS,
  type HomeVisualization,
} from "../../reporting/home-visualizations";
import { useFinance } from "../../provider";
import { AccountBalances } from "../accounts/account-balances";
import { CategorySpending } from "./category-spending";
import { SpendingPace } from "./spending-pace";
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
  renderPlanningVisual,
  hasActivity = true,
}: {
  now: Date;
  onComparisonMonthChange?: (month: string | undefined) => void;
  visible?: readonly HomeVisualization[];
  renderPlanningVisual?: (id: HomeVisualization) => ReactNode;
  hasActivity?: boolean;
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
  const showActivity = visible.includes("activity");
  const showSummary = visible.includes("summary");
  const showCategories = visible.includes("categories");
  const showBars = visible.includes("daily-spending");
  const showTrend = visible.includes("trend");
  const showIncome = visible.includes("income-sources");
  const needsReport = hasActivity && (showIncome || showSummary || showCategories);
  const needsHistory = hasActivity && (needsReport || showActivity || showTrend || showBars);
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
  // Tiles and daily bars share one series; pace aggregates only when selected.
  const days = useMemo(
    () =>
      !showActivity && !showBars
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
  const adjacent = showActivity && showSummary && Math.abs(visible.indexOf('activity') - visible.indexOf('summary')) === 1 && hasActivity;
  const paired = adjacent && width >= 350 && fontScale <= 1.3;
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
              numberOfLines={1}
              adjustsFontSizeToFit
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
  if (!visible.length) return null;
  const activity = <SpendingActivity key="activity"
    standalone={!adjacent} days={days} range={range} selection={selection} paired={paired}
    selectedDate={selectedDate} today={today} weekDifference={week?.difference}
    onSelectDate={date => setSelectedDate(current => current === date ? '' : date)}
  />;
  const summary = report ? <IncomeExpenseSummary key={'summary:' + report.start + ':' + report.end} showChart={!adjacent} days={summaryDays} today={today} income={report.income} expenses={report.expenses} monthly={monthly} paired={paired} label={range.label} /> : null;
  const details = selectedActivityDay ? <SpendingDayDetails key={'tiles:' + selectedDate} date={selectedDate} spent={selectedActivityDay.expenses} transactions={records} /> : null;
  function renderVisual(id: HomeVisualization): ReactNode {
    if (id === 'balances') return <AccountBalances />;
    if (id === 'debts') return <DebtSummary today={today} />;
    if (['budgets', 'next-income', 'upcoming-payments'].includes(id)) return renderPlanningVisual?.(id) ?? null;
    const option = HOME_VISUALIZATIONS.find(value => value.id === id)!;
    const incomeVisual = option.group === 'Income';
    if (!hasActivity) return <View testID={'empty-visual-' + id} style={{ padding: 16, gap: 8, borderRadius: 20, backgroundColor: theme.backgroundElement }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Ionicons accessible={false} name={option.icon} size={16} color={incomeVisual ? theme.income : theme.expense} style={{ padding: 2, borderRadius: 5, backgroundColor: incomeVisual ? theme.incomeSurface : theme.expenseSurface }} /><ThemedText type="smallBold" accessibilityRole="header" style={{ flex: 1 }}>{option.label}</ThemedText></View>
      <ThemedText type="small" themeColor="textSecondary">{id === 'income-sources' ? 'No income recorded yet.' : id === 'summary' ? 'No income or spending recorded yet.' : 'No spending recorded yet.'}</ThemedText>
    </View>;
    if (id === 'activity') return <>{activity}{details}</>;
    if (id === 'summary') return summary;
    if (id === 'income-sources' && report) return <IncomeSources key={'income-sources:' + report.start + ':' + report.end} transactions={records} start={report.start} end={report.end} label={range.label} />;
    if (id === 'categories' && report) return <CategorySpending key={'categories:' + report.start + ':' + report.end} transactions={records} start={report.start} end={report.end} period={period} label={range.label} />;
    if (id === 'daily-spending') return <DailySpendingChart transactions={records} days={days} today={today} monthly={monthly} label={range.label} selectedDate={barDate} onSelectDate={date => setBarDate(current => current === date ? '' : date)} />;
    if (id === 'trend') return <SpendingPace key={'spending-pace:' + range.start + ':' + range.end} transactions={records} start={range.start} end={range.end} today={today} period={period === 'week' ? 'week' : 'month'} />;
    return null;
  }
  return <View style={{ gap: 16 }}>
    {needsHistory ? periodPicker : null}
    {visible.map((id, index) => {
      if (adjacent && (id === 'activity' || id === 'summary')) {
        if (index > 0 && ['activity', 'summary'].includes(visible[index - 1])) return null;
        return <View key="activity-summary" style={{ gap: 8 }}>
          <View key={paired ? 'paired' : 'stacked'} testID="activity-summary-layout" style={{ flexDirection: paired ? 'row' : 'column', alignItems: 'stretch', gap: 8 }}>
            {id === 'activity' ? [activity, summary] : [summary, activity]}
          </View>{details}
        </View>;
      }
      return <View key={id} testID={'dashboard-visual-' + id}>{renderVisual(id)}</View>;
    })}
  </View>;
}
