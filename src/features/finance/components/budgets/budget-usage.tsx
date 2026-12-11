import { useAmountVisibility } from '@/hooks/amount-visibility';
import type { ReactNode } from 'react';
import { useRef, useState } from 'react';
import { Pressable, View, type GestureResponderEvent } from 'react-native';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { budgetFeedback, type budgetReport } from '../../domain/budgets';
import { CategoryIcon } from '../shared/category-visual';

export function BudgetUsage({ row, available, totalRemaining, currentMonth, periodState, actions, onHold }: {
  row: ReturnType<typeof budgetReport>['rows'][number]; available: number; totalRemaining: number; currentMonth: boolean; periodState?: 'Upcoming' | 'Active' | 'Ended'; actions?: ReactNode; onHold?: (event: GestureResponderEvent) => void;
}) {
  const theme = useTheme();
  const { hidden: amountsHidden, formatAmount: formatMoney, conceal } = useAmountVisibility();
  const held = useRef(false);
  const [expanded, setExpanded] = useState(false);
  const feedback = budgetFeedback(row, available, totalRemaining, currentMonth);
  const phase = periodState ?? (currentMonth ? 'Active' : 'Ended');
  const color = row.remaining < 0 ? theme.expense : row.progress >= 0.8 ? theme.warning : theme.income;
  const outcome = phase === 'Upcoming' ? formatMoney(row.limitAmount, true) + ' limit' : formatMoney(Math.abs(row.remaining), true) + (row.remaining < 0 ? ' over' : phase === 'Ended' ? ' unused' : ' left');
  return <View style={{ gap: 8 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <CategoryIcon category={row.category} compact />
      <ThemedText type="smallBold" numberOfLines={2} style={{ flex: 1, minWidth: 0, fontSize: 13, lineHeight: 18 }}>{row.category}</ThemedText>
      <ThemedText type="smallBold" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ maxWidth: '46%', fontSize: 14, lineHeight: 20, textAlign: 'right', color: phase === 'Upcoming' ? theme.text : color, fontVariant: ['tabular-nums'] }}>{outcome}</ThemedText>
    </View>
    {phase !== 'Upcoming' ? <View accessibilityRole="progressbar" accessibilityLabel={row.category + ' budget usage'} accessibilityValue={amountsHidden ? { text: 'Amount hidden' } : { min: 0, max: 100, now: Math.min(100, Math.round(row.progress * 100)), text: Math.round(row.progress * 100) + '% used' }} style={{ height: 4, borderRadius: 2, backgroundColor: theme.infoSurface, overflow: 'hidden' }}>
      <View style={{ height: 4, width: `${Math.min(1, row.progress) * 100}%`, backgroundColor: color }} />
    </View> : null}
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
    <Pressable accessibilityRole="button" accessibilityLabel={row.category + ' budget feedback'} accessibilityState={{ expanded }} onPressIn={() => { held.current = false; }} delayLongPress={350} onLongPress={onHold ? event => { held.current = true; onHold(event); } : undefined} onPress={() => { if (!held.current) setExpanded(value => !value); }} style={{ flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <ThemedText type="small" themeColor="textSecondary" style={{ flex: 1, fontSize: 11, lineHeight: 16 }}>{phase === 'Upcoming' ? 'View budget details' : formatMoney(row.spent, true) + ' spent of ' + formatMoney(row.limitAmount, true)}</ThemedText>
      <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={14} color={theme.textSecondary} />
    </Pressable>
    {actions}
    </View>
    {expanded ? <View style={{ gap: 6 }}>{feedback.details.slice(row.spent > 0 && phase !== 'Upcoming' ? 1 : 0).map(detail => <ThemedText key={detail} type="small" themeColor="textSecondary">{conceal(detail)}</ThemedText>)}</View> : null}
  </View>;
}
