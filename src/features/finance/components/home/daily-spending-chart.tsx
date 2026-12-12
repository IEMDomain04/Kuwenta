import { SkeletonBlock } from '../shared/loading-skeleton';
import { SpendingDayDetails } from './spending-day-details';
import type { Transaction } from '../../domain/types';
import { ThemedText } from "@/components/themed-text";
import { useAmountVisibility } from "@/hooks/amount-visibility";
import { useTheme } from "@/hooks/use-theme";
import { useState } from "react";
import { Ionicons } from "@react-native-vector-icons/ionicons";
import { Pressable, ScrollView, View } from "react-native";
import Svg, { Line } from "react-native-svg";
import { readableTransactionDate } from "../../domain/dates";
import type { dashboardSpending } from "../../reporting/dashboard";

type DailySpendingChartProps = {
  transactions?: readonly Transaction[];
  days: (ReturnType<typeof dashboardSpending>[number] & { income?: number })[];
  income?: boolean;
  summaryTotal?: number;
  today: string;
  monthly: boolean;
  label: string;
  selectedDate: string;
  onSelectDate: (date: string) => void;
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const BAR_HEIGHT = 128;
const BAR_GAP = 6;

export function DailySpendingChart({
  transactions = [],
  income = false,
  summaryTotal,
  days,
  today,
  monthly,
  label,
  selectedDate,
  onSelectDate,
}: DailySpendingChartProps) {
  const theme = useTheme();
  const color = income ? theme.income : theme.expense;
  const value = (day: typeof days[number]) => income ? day.income ?? 0 : day.expenses;
  const { formatAmount } = useAmountVisibility();
  const [plotWidth, setPlotWidth] = useState(0);
  const [scroll, setScroll] = useState({ key: "", offset: 0 });
  const periodKey = monthly + ":" + days[0]?.date + ":" + days.at(-1)?.date;
  // Fit complete bars plus half of the next bar as a cue that more days follow.
  const fullBars = Math.max(1, Math.min(days.length - 1, Math.floor(plotWidth / 48)));
  const barWidth = plotWidth > 0 ? (plotWidth - fullBars * BAR_GAP) / (fullBars + 0.5) : 44;
  const contentWidth = days.length * barWidth + Math.max(0, days.length - 1) * BAR_GAP;
  const thumbWidth = Math.min(plotWidth, Math.max(24, plotWidth * plotWidth / Math.max(1, contentWidth)));
  const progress = scroll.key === periodKey
    ? Math.max(0, Math.min(1, scroll.offset / Math.max(1, contentWidth - plotWidth)))
    : 0;
  const maximum = Math.max(0, ...days.filter(day => day.date <= today).map(day => value(day)));
  const selected = days.find(day => day.date === selectedDate && day.date <= today);
  const chartWidth = monthly ? contentWidth : plotWidth;

  return (
    <View testID="daily-spending-chart" style={{ padding: 16, gap: 8, borderRadius: 20, backgroundColor: theme.backgroundElement }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Ionicons accessible={false} name="bar-chart-outline" size={16} color={color} style={{ padding: 2, borderRadius: 5, backgroundColor: income ? theme.incomeSurface : theme.expenseSurface }} />
        <ThemedText type="smallBold" accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1, minWidth: 0 }}>{income ? 'Income summary' : summaryTotal !== undefined ? 'Spending summary' : 'Daily spending'}</ThemedText>
        {monthly ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 2, flexShrink: 1 }}>
            <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 10 }}>Swipe for more</ThemedText>
            <Ionicons name="chevron-forward" size={12} color={theme.textSecondary} />
          </View>
        ) : (
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1} style={{ flexShrink: 0, textAlign: "right", fontSize: 11 }}>{label}</ThemedText>
        )}
      </View>
      {summaryTotal !== undefined ? <ThemedText numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 28, lineHeight: 36, fontWeight: '700', color }}>{formatAmount(summaryTotal)}</ThemedText> : null}
      {days.length ? <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 11 }}>{readableTransactionDate(days[0].date)} to {readableTransactionDate(days[days.length - 1].date)}</ThemedText> : null}
      <View style={{ flexDirection: "row", gap: 6 }}>
        <View testID="daily-spending-scale" style={{ height: BAR_HEIGHT, width: 66, justifyContent: "space-between" }}>
          {[maximum, Math.round(maximum / 2), 0].map((amount, index) => <ThemedText key={index} type="small" numberOfLines={1} adjustsFontSizeToFit themeColor="textSecondary" style={{ fontSize: 10, lineHeight: 14 }}>{formatAmount(amount, true)}</ThemedText>)}
        </View>
        <ScrollView
          key={periodKey}
          horizontal
          scrollEnabled={monthly}
          style={{ flex: 1, minWidth: 0, opacity: plotWidth > 0 ? 1 : 0 }}
          showsHorizontalScrollIndicator={false}
          onLayout={event => setPlotWidth(event.nativeEvent.layout.width)}
          onScroll={monthly ? event => setScroll({ key: periodKey, offset: event.nativeEvent.contentOffset.x }) : undefined}
          scrollEventThrottle={32}
          contentContainerStyle={{ flexGrow: 1, width: monthly ? undefined : '100%', gap: monthly ? BAR_GAP : 4 }}
        >
          {plotWidth > 0 ? (
            <Svg testID="daily-spending-guides" pointerEvents="none" accessible={false} width={chartWidth} height={BAR_HEIGHT}
              style={{ position: "absolute", left: 0, top: 0 }}>
              {[1, BAR_HEIGHT / 2, BAR_HEIGHT - 1].map(y => <Line key={y} x1={0} y1={y} x2={chartWidth} y2={y} stroke={theme.textSecondary} strokeOpacity={0.35} strokeWidth={1} strokeDasharray="4 4" />)}
            </Svg>
          ) : null}
          {days.map(day => {
            const future = day.date > today;
            const active = selected?.date === day.date;
            return (
              <Pressable
                key={day.date}
                accessibilityRole="button"
                accessibilityLabel={readableTransactionDate(day.date) + (day.isToday ? ", Today" : "") + ", " + (future ? "Upcoming" : formatAmount(value(day)) + (income ? " received" : " spent"))}
                accessibilityState={{ selected: active, disabled: future }}
                disabled={future}
                onPress={() => onSelectDate(day.date)}
                style={{ flex: monthly ? undefined : 1, flexBasis: monthly ? undefined : 0, width: monthly ? barWidth : undefined, minWidth: monthly ? 32 : 0, gap: 5, alignItems: "center", opacity: future ? 0.4 : 1 }}
              >
                <View style={{ height: BAR_HEIGHT, width: "100%", justifyContent: "flex-end", alignItems: "center" }}>
                  <View
                    testID={"daily-spending-bar-" + day.date}
                    style={{
                      width: "70%",
                      height: !future && value(day) > 0 ? value(day) / Math.max(1, maximum) * BAR_HEIGHT : 2,
                      borderRadius: 0,
                      backgroundColor: active ? theme.text : (!future && value(day) > 0 ? color : theme.border),
                    }}
                  />
                </View>
                <ThemedText type="small" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={{ fontSize: 10, lineHeight: 16, color: day.isToday ? color : theme.textSecondary }}>
                  {monthly ? Number(day.date.slice(8)) : WEEKDAYS[new Date(day.date + "T12:00:00Z").getUTCDay()]}
                </ThemedText>
                <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: day.isToday ? color : "transparent" }} />
              </Pressable>
            );
          })}
        </ScrollView>
        {plotWidth <= 0 ? <View testID="daily-spending-loading" pointerEvents="none" style={{ position: 'absolute', left: 72, right: 0, top: 0, height: BAR_HEIGHT }}><SkeletonBlock style={{ width: '100%', height: '100%' }} /></View> : null}
      </View>
      {monthly ? (
        <View testID="daily-spending-scroll-track" accessible={false} pointerEvents="none" style={{ marginLeft: 72, height: 3, borderRadius: 2, backgroundColor: theme.backgroundSelected, overflow: "hidden" }}>
          <View testID="daily-spending-scroll-thumb" style={{ height: 3, width: thumbWidth, borderRadius: 2, backgroundColor: theme.accent, transform: [{ translateX: progress * (plotWidth - thumbWidth) }] }} />
        </View>
      ) : null}
      {selected ? (
        <SpendingDayDetails key={'bars:' + selected.date} date={selected.date} spent={value(selected)} transactions={transactions} income={income} compact />
      ) : (
        <ThemedText type="small" themeColor="textSecondary">
          {maximum ? "Tap a bar for details." : income ? "No income recorded for this period." : "No expenses recorded for this period."}
        </ThemedText>
      )}
    </View>
  );
}
