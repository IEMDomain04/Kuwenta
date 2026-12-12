import { useMemo, useRef, useState } from 'react';
import { Modal, PanResponder, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@react-native-vector-icons/ionicons';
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
  const [helpOpen, setHelpOpen] = useState(false);
  const left = useRef(0);
  const scrubbing = useRef(false);
  const plotWidth = width || 300;
  const plotHeight = 132;
  const indexAt = (x: number) => Math.max(0, Math.min(report.points.length - 1, Math.round((x - 8) / Math.max(1, plotWidth - 16) * Math.max(1, report.points.length - 1))));
  const chooseAt = (x: number) => { const point = report.points[indexAt(x)]; if (point) setSelected(point.date); };
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, gesture) => !hidden && gesture.numberActiveTouches === 1 && Math.abs(gesture.dx) > 6 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.3,
    onPanResponderGrant: event => { scrubbing.current = true; left.current = event.nativeEvent.pageX - event.nativeEvent.locationX; chooseAt(event.nativeEvent.locationX); },
    onPanResponderMove: (_, gesture) => chooseAt(gesture.moveX - left.current),
    onPanResponderTerminationRequest: () => false,
  }), [report, width, hidden]);
  const point = report.points.find(row => row.date === selected);
  const maximum = Math.max(1, report.current, report.comparable ? report.previous : 0);
  const x = (index: number) => 8 + index / Math.max(1, report.points.length - 1) * (plotWidth - 16);
  const y = (amount: number) => 120 - amount / maximum * 108;
  const difference = report.current - report.previous;
  const pointDifference = point ? point.current - point.previous : 0;
  const comparisonAppearance = (change: number, comparable: boolean) => !comparable || change === 0
    ? { color: theme.textSecondary, background: theme.secondaryBackground, icon: 'remove-outline' as const }
    : change < 0
      ? { color: theme.income, background: theme.incomeSurface, icon: 'arrow-down' as const }
      : { color: theme.warning, background: theme.warningSurface, icon: 'arrow-up' as const };
  const summaryTone = comparisonAppearance(difference, report.comparable);
  const dayTone = comparisonAppearance(pointDifference, report.comparable);
  const periodTitle = (date: string, previous = false) => period === 'month'
    ? new Intl.DateTimeFormat('en-PH', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(date + 'T12:00:00Z'))
    : previous ? 'Previous week' : 'Selected week';
  const caption = !report.hasCurrent ? 'No spending recorded for this period.' : !report.hasPrevious ? 'No earlier spending to compare yet.' : difference === 0 ? 'Same spending as last ' + period + '.' : formatAmount(Math.abs(difference), true) + (difference > 0 ? ' more spent' : ' less spent') + ' than last ' + period + '.';
  return <View testID="spending-pace" style={{ padding: 16, gap: 8, borderRadius: 20, backgroundColor: theme.backgroundElement }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Ionicons accessible={false} name="trending-up-outline" size={16} color={theme.expense} style={{ padding: 2, borderRadius: 5, backgroundColor: theme.expenseSurface }} />
      <ThemedText type="smallBold" accessibilityRole="header" style={{ flex: 1 }}>Spending pace</ThemedText>
      <Pressable accessibilityRole="button" accessibilityLabel="About spending pace" onPress={() => setHelpOpen(true)} style={({ pressed }) => ({ width: 44, height: 44, marginVertical: -8, marginRight: -8, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
        <Ionicons name="help-circle-outline" size={20} color={theme.textSecondary} />
      </Pressable>
    </View>
    <View style={{ gap: 4 }}>
      <ThemedText numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 28, lineHeight: 36, fontWeight: '700', color: theme.expense, fontVariant: ['tabular-nums'] }}>{formatAmount(report.current)}</ThemedText>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, borderRadius: 10, backgroundColor: summaryTone.background }}>
        <Ionicons accessible={false} name={summaryTone.icon} size={16} color={summaryTone.color} />
        <ThemedText type="small" style={{ flex: 1, color: summaryTone.color }}>{caption}</ThemedText>
      </View>
      <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 11, lineHeight: 16 }}>{dashboardDateRange(report.start, report.end)}</ThemedText>
    </View>
    {!hidden && report.hasCurrent ? <View style={{ borderTopWidth: 1, borderColor: theme.border, paddingTop: 8, gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ width: 60, height: 132, justifyContent: 'space-between' }}>{[maximum, Math.round(maximum / 2), 0].map((amount, i) => <ThemedText key={i} type="small" numberOfLines={1} adjustsFontSizeToFit themeColor="textSecondary" style={{ fontSize: 10 }}>{formatAmount(amount, true)}</ThemedText>)}</View>
        <View {...pan.panHandlers} style={{ flex: 1 }}>
          <Pressable accessibilityRole="adjustable" accessibilityLabel={'Spending pace. ' + (point ? dashboardDateRange(point.date, point.date) + ': ' + formatAmount(point.current) : 'Choose a day to inspect recorded spending.')}
            accessibilityActions={[{ name: 'increment', label: 'Later day' }, { name: 'decrement', label: 'Earlier day' }]}
            onAccessibilityAction={event => {
              const index = report.points.findIndex(row => row.date === selected);
              const next = index < 0 ? 0 : Math.max(0, Math.min(report.points.length - 1, index + (event.nativeEvent.actionName === 'increment' ? 1 : -1)));
              setSelected(report.points[next].date);
            }} onLayout={event => setWidth(event.nativeEvent.layout.width)} onPressIn={() => { scrubbing.current = false; }} onPress={event => { if (scrubbing.current) return; const row = report.points[indexAt(event.nativeEvent.locationX)]; if (row) setSelected(selected === row.date ? null : row.date); }} style={{ height: 132 }}>
            <Svg width="100%" height={plotHeight} viewBox={`0 0 ${plotWidth} ${plotHeight}`} pointerEvents="none" accessible={false}>
              {[12, 66, 120].map(at => <Line key={at} x1={8} x2={plotWidth - 8} y1={at} y2={at} stroke={theme.border} strokeDasharray="3,4" />)}
              {report.comparable ? <Polyline points={report.points.map((row, i) => x(i) + ',' + y(row.previous)).join(' ')} fill="none" stroke={theme.textSecondary} strokeWidth={2} strokeDasharray="5,4" /> : null}
              <Polyline points={report.points.map((row, i) => x(i) + ',' + y(row.current)).join(' ')} fill="none" stroke={theme.expense} strokeWidth={2.5} />
              {point ? <Line testID="spending-pace-guide" x1={x(report.points.indexOf(point))} x2={x(report.points.indexOf(point))} y1={12} y2={120} stroke={theme.textSecondary} strokeWidth={1} strokeDasharray="3,3" /> : null}
              {point && report.comparable ? <Circle cx={x(report.points.indexOf(point))} cy={y(point.previous)} r={4} fill={theme.textSecondary} stroke={theme.backgroundElement} strokeWidth={2} /> : null}
              {report.comparable && report.points.length === 1 ? <Circle cx={x(0)} cy={y(report.previous)} r={3} fill={theme.textSecondary} /> : null}
              {report.points.map((row, i) => <Circle key={row.date} testID={row.date === selected ? "spending-pace-marker" : undefined} stroke={theme.backgroundElement} strokeWidth={row.date === selected ? 2 : 0} cx={x(i)} cy={y(row.current)} r={row.date === selected ? 5 : report.points.length === 1 ? 3 : 0} fill={theme.expense} />)}
            </Svg>
          </Pressable>
        </View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><ThemedText type="small" themeColor="textSecondary">Day 1</ThemedText><ThemedText type="small" themeColor="textSecondary">Day {report.points.length}</ThemedText></View>
    </View> : null}
    {!hidden && point ? <View accessibilityLiveRegion="polite" style={{ borderTopWidth: 1, borderColor: theme.border, paddingTop: 12, gap: 8 }}>
      <ThemedText type="smallBold" accessibilityRole="header">Spending up to this day</ThemedText>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <ThemedText type="smallBold" style={{ color: theme.expense }}>{periodTitle(point.date)}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 11 }}>{dashboardDateRange(report.start, point.date)}</ThemedText>
        </View>
        <ThemedText type="smallBold" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 20, lineHeight: 26, color: theme.expense, flexShrink: 1, fontVariant: ['tabular-nums'] }}>{formatAmount(point.current)}</ThemedText>
      </View>
      {report.comparable ? <>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <ThemedText type="smallBold" themeColor="textSecondary">{periodTitle(point.previousDate, true)}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 11 }}>{dashboardDateRange(report.previousStart, point.previousDate)}</ThemedText>
          </View>
          <ThemedText type="smallBold" themeColor="textSecondary" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 16, lineHeight: 24, flexShrink: 1, fontVariant: ['tabular-nums'] }}>{formatAmount(point.previous)}</ThemedText>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, borderRadius: 10, backgroundColor: dayTone.background }}>
          <Ionicons accessible={false} name={dayTone.icon} size={16} color={dayTone.color} />
          <ThemedText type="smallBold" style={{ flex: 1, color: dayTone.color }}>{pointDifference === 0 ? 'Same recorded spending by this day.' : formatAmount(Math.abs(pointDifference), true) + (pointDifference < 0 ? ' less spent' : ' more spent') + ' by this day.'}</ThemedText>
        </View>
      </> : <ThemedText type="small" themeColor="textSecondary">No earlier spending to compare yet.</ThemedText>}
      <View style={{ borderTopWidth: 1, borderColor: theme.border, paddingTop: 8 }}>
        <SpendingDayDetails key={point.date} date={point.date} spent={point.daily} transactions={transactions} compact />
      </View>
    </View> : null}
    {helpOpen ? <Modal visible transparent animationType="fade" onRequestClose={() => setHelpOpen(false)}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: theme.overlay }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close spending pace help" onPress={() => setHelpOpen(false)} style={{ flex: 1 }} />
        <SafeAreaView edges={['bottom', 'left', 'right']} style={{ maxHeight: '80%', backgroundColor: theme.backgroundElement, borderTopLeftRadius: 24, borderTopRightRadius: 24 }}>
          <ScrollView contentContainerStyle={{ padding: 16 }}>
            <View accessibilityViewIsModal style={{ gap: 16 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <ThemedText type="smallBold" accessibilityRole="header" style={{ flex: 1 }}>About spending pace</ThemedText>
                <Pressable accessibilityRole="button" accessibilityLabel="Close spending pace help" onPress={() => setHelpOpen(false)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="close" size={20} color={theme.text} /></Pressable>
              </View>
              <ThemedText type="small">See how your recorded spending builds up over time. Each point adds that day's spending to the days before it.</ThemedText>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View accessible={false} style={{ width: 28, borderTopWidth: 3, borderColor: theme.expense }} />
                <View style={{ flex: 1, gap: 4 }}><ThemedText type="smallBold">Solid line: selected period</ThemedText><ThemedText type="small" themeColor="textSecondary">{dashboardDateRange(report.start, report.end)}</ThemedText></View>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View accessible={false} style={{ width: 28, borderTopWidth: 2, borderStyle: 'dashed', borderColor: theme.textSecondary }} />
                <View style={{ flex: 1, gap: 4 }}><ThemedText type="smallBold">Dashed line: previous period</ThemedText><ThemedText type="small" themeColor="textSecondary">{report.previousStart >= '1900-01-01' ? dashboardDateRange(report.previousStart, report.previousEnd) : 'No earlier period available.'}</ThemedText></View>
              </View>
              <ThemedText type="small">Both periods use the same number of days. The dashed line appears when both periods have recorded spending.</ThemedText>
              <ThemedText type="small">Tap or slide across the graph to see a day. The vertical guide marks your selection. Tap that day again to hide its details.</ThemedText>
            </View>
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal> : null}
  </View>;
}
