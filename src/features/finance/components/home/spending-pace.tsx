import { useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { useAmountVisibility } from '@/hooks/amount-visibility';
import type { Transaction } from '../../domain/types';
import { dashboardDateRange } from '../../reporting/home-reporting';
import { spendingPace } from '../../reporting/spending-pace';
import { SpendingDayDetails } from './spending-day-details';

export function SpendingPace({ transactions, start, end, today, period }: { transactions: readonly Transaction[]; start: string; end: string; today: string; period: 'week' | 'month' }) {
  const theme = useTheme();
  const { hidden, formatAmount } = useAmountVisibility();
  const report = useMemo(() => spendingPace(transactions, start, end, today, period), [transactions, start, end, today, period]);
  const [selected, setSelected] = useState<string | null>(null);
  const [width, setWidth] = useState(0);
  const left = useRef(0);
  const indexAt = (x: number) => Math.max(0, Math.min(report.points.length - 1, Math.round((x / Math.max(1, width) * 300 - 8) / 284 * Math.max(1, report.points.length - 1))));
  const chooseAt = (x: number) => { const point = report.points[indexAt(x)]; if (point) setSelected(point.date); };
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, gesture) => !hidden && gesture.numberActiveTouches === 1 && Math.abs(gesture.dx) > 6 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.3,
    onPanResponderGrant: event => { left.current = event.nativeEvent.pageX - event.nativeEvent.locationX; chooseAt(event.nativeEvent.locationX); },
    onPanResponderMove: (_, gesture) => chooseAt(gesture.moveX - left.current),
    onPanResponderTerminationRequest: () => false,
  }), [report, width, hidden]);
  const point = report.points.find(row => row.date === selected);
  const maximum = Math.max(1, report.current, report.comparable ? report.previous : 0);
  const x = (index: number) => 8 + index / Math.max(1, report.points.length - 1) * 284;
  const y = (amount: number) => 110 - amount / maximum * 100;
  const difference = report.current - report.previous;
  const caption = !report.hasCurrent ? 'No spending recorded for this period.' : !report.hasPrevious ? 'No spending recorded in the previous period. Keep recording to compare.' : difference === 0 ? 'Recorded spending matches the same days in the previous period.' : formatAmount(Math.abs(difference), true) + (difference > 0 ? ' more' : ' less') + ' spent than over the same days in the previous period.';
  return <View testID="spending-pace" style={{ padding: 16, gap: 8, borderRadius: 20, backgroundColor: theme.backgroundElement }}>
    <ThemedText type="smallBold" accessibilityRole="header">Spending pace</ThemedText>
    <ThemedText type="small" themeColor="textSecondary">{dashboardDateRange(report.start, report.end)}</ThemedText>
    <ThemedText numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 28, lineHeight: 36, fontWeight: '700', color: theme.expense, fontVariant: ['tabular-nums'] }}>{formatAmount(report.current)}</ThemedText>
    {!hidden && report.hasCurrent ? <>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ width: 60, height: 132, justifyContent: 'space-between' }}>{[maximum, Math.round(maximum / 2), 0].map((amount, i) => <ThemedText key={i} type="small" numberOfLines={1} adjustsFontSizeToFit themeColor="textSecondary" style={{ fontSize: 10 }}>{formatAmount(amount, true)}</ThemedText>)}</View>
        <View {...pan.panHandlers} style={{ flex: 1 }}>
          <Pressable accessible={false} onLayout={event => setWidth(event.nativeEvent.layout.width)} onPress={event => { const row = report.points[indexAt(event.nativeEvent.locationX)]; if (row) setSelected(selected === row.date ? null : row.date); }} style={{ height: 132 }}>
            <Svg width="100%" height={132} viewBox="0 0 300 120" preserveAspectRatio="none" pointerEvents="none" accessible={false}>
              {[10, 60, 110].map(at => <Line key={at} x1={8} x2={292} y1={at} y2={at} stroke={theme.border} strokeDasharray="3,4" />)}
              {report.comparable ? <Polyline points={report.points.map((row, i) => x(i) + ',' + y(row.previous)).join(' ')} fill="none" stroke={theme.textSecondary} strokeWidth={2} strokeDasharray="5,4" /> : null}
              <Polyline points={report.points.map((row, i) => x(i) + ',' + y(row.current)).join(' ')} fill="none" stroke={theme.expense} strokeWidth={2.5} />
              {report.comparable && report.points.length === 1 ? <Circle cx={x(0)} cy={y(report.previous)} r={3} fill={theme.textSecondary} /> : null}
              {report.points.map((row, i) => <Circle key={row.date} cx={x(i)} cy={y(row.current)} r={row.date === selected ? 5 : report.points.length === 1 ? 3 : 0} fill={theme.expense} />)}
            </Svg>
          </Pressable>
        </View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><ThemedText type="small" themeColor="textSecondary">Day 1</ThemedText><ThemedText type="small" themeColor="textSecondary">Day {report.points.length}</ThemedText></View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><View style={{ width: 20, borderTopWidth: 2, borderColor: theme.expense }} /><ThemedText type="small" style={{ flex: 1 }}>Selected: {dashboardDateRange(report.start, report.end)}</ThemedText></View>
      {report.comparable ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><View style={{ width: 20, borderTopWidth: 2, borderStyle: 'dashed', borderColor: theme.textSecondary }} /><ThemedText type="small" style={{ flex: 1 }}>Previous: {dashboardDateRange(report.previousStart, report.previousEnd)}</ThemedText></View> : null}
    </> : null}
    <ThemedText type="small" style={{ color: report.comparable && difference < 0 ? theme.income : report.comparable && difference > 0 ? theme.warning : theme.textSecondary }}>{caption}</ThemedText>
    {!hidden && report.hasCurrent ? <>
      <ThemedText type="small" themeColor="textSecondary">Totals build up over the period. Tap or drag to inspect.</ThemedText>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Inspect earlier day" disabled={report.points.length < 2} onPress={() => setSelected(report.points[Math.max(0, report.points.findIndex(row => row.date === selected) - 1)].date)} style={{ minHeight: 44, flex: 1, justifyContent: 'center' }}><ThemedText type="small" themeColor="accent">Earlier day</ThemedText></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Inspect later day" onPress={() => setSelected(report.points[Math.min(report.points.length - 1, selected ? report.points.findIndex(row => row.date === selected) + 1 : 0)].date)} style={{ minHeight: 44, flex: 1, alignItems: 'flex-end', justifyContent: 'center' }}><ThemedText type="small" themeColor="accent">Later day</ThemedText></Pressable>
      </View>
    </> : null}
    {!hidden && point ? <View accessibilityLiveRegion="polite" style={{ gap: 4 }}>
      <ThemedText type="smallBold">By {dashboardDateRange(point.date, point.date)}: {formatAmount(point.current)}</ThemedText>
      {report.comparable ? <ThemedText type="small" themeColor="textSecondary">By {dashboardDateRange(point.previousDate, point.previousDate)}: {formatAmount(point.previous)}</ThemedText> : null}
      <SpendingDayDetails key={point.date} date={point.date} spent={point.daily} transactions={transactions} compact />
    </View> : null}
  </View>;
}
