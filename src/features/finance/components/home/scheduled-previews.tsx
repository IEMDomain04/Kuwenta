import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAmountVisibility } from '@/hooks/amount-visibility';
import { useFinance } from '../../provider';
import { readableTransactionDate } from '../../domain/dates';
import { nextScheduledIncome, incomeTiming, upcomingPayments, paymentTiming } from '../../reporting/scheduled-previews';

const card = { padding: Spacing.three, borderRadius: 20, gap: Spacing.two };
const heading = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: Spacing.two };

export function NextIncomePreview({ today }: { today: string }) {
  const { scheduledIncome } = useFinance();
  const theme = useTheme();
  const { formatAmount, conceal } = useAmountVisibility();
  const income = nextScheduledIncome(scheduledIncome);
  return <View testID="next-income-preview" style={{ ...card, paddingTop: Spacing.two, backgroundColor: theme.backgroundElement }}>
    <View style={heading}>
      <Ionicons accessible={false} name="arrow-down-circle-outline" size={16} color={theme.expectedIncome} style={{ padding: 2, borderRadius: 5, backgroundColor: theme.expectedIncomeSurface }} />
      <ThemedText type="smallBold" style={{ flex: 1 }}>Expected income</ThemedText>
      <Pressable accessibilityRole="button" accessibilityLabel="View all scheduled income"
        onPress={() => router.push({ pathname: '/(tabs)/plans', params: { section: 'income' } })}
        style={{ minHeight: 48, minWidth: 64, paddingHorizontal: Spacing.two, justifyContent: 'center', alignItems: 'center' }}>
        <ThemedText type="smallBold" themeColor="expectedIncome">View all</ThemedText>
      </Pressable>
    </View>
    {income ? <>
      <Pressable accessibilityRole="button" accessibilityLabel={conceal('View income ' + income.name)} accessibilityHint="Opens this income schedule"
        onPress={() => router.push({ pathname: '/scheduled-income', params: { id: income.id } })}
        style={({ pressed }) => ({ minHeight: 48, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: Spacing.two, opacity: pressed ? 0.7 : 1 })}>
        <View style={{ flex: 1, minWidth: 120, gap: Spacing.one }}>
          <ThemedText type="smallBold" style={{ fontSize: 14, lineHeight: 20 }}>{conceal(income.name)}</ThemedText>
          <ThemedText type="small" themeColor="expectedIncome">{incomeTiming(income.nextDate, today)}</ThemedText>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'center', marginLeft: 'auto', gap: Spacing.two, maxWidth: '100%' }}>
          <View style={{ flexShrink: 1, minWidth: 0, alignItems: 'flex-end', gap: Spacing.one }}>
            <ThemedText type="smallBold" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 24, lineHeight: 32, fontVariant: ['tabular-nums'], color: theme.expectedIncome }}>{formatAmount(income.amount)}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={{ textAlign: 'right' }}>{readableTransactionDate(income.nextDate)}</ThemedText>
          </View>
          <Ionicons accessible={false} name="chevron-forward" size={14} color={theme.textSecondary} />
        </View>
      </Pressable>
      <ThemedText type="small" themeColor="textSecondary">Not added to your balance yet.</ThemedText>
    </> : <ThemedText type="small" themeColor="textSecondary">No income scheduled. Add one in Plans.</ThemedText>}
  </View>;
}

export function UpcomingPaymentsPreview({ today }: { today: string }) {
  const { paymentsDue } = useFinance();
  const theme = useTheme();
  const { formatAmount, conceal } = useAmountVisibility();
  const payments = upcomingPayments(paymentsDue);
  return <View testID="upcoming-payments-preview" style={{ ...card, paddingTop: Spacing.two, backgroundColor: theme.backgroundElement }}>
    <View style={heading}>
      <Ionicons accessible={false} name="receipt-outline" size={16} color={theme.paymentsDue} style={{ padding: 2, borderRadius: 5, backgroundColor: theme.warningSurface }} />
      <ThemedText type="smallBold" style={{ flex: 1 }}>Payments due</ThemedText>
      <Pressable accessibilityRole="button" accessibilityLabel="View all payments due"
        onPress={() => router.push({ pathname: '/(tabs)/plans', params: { section: 'payments' } })}
        style={{ minHeight: 48, minWidth: 64, paddingHorizontal: Spacing.two, justifyContent: 'center', alignItems: 'center' }}>
        <ThemedText type="smallBold" themeColor="paymentsDue">View all</ThemedText>
      </Pressable>
    </View>
    {!payments.length ? <ThemedText type="small" themeColor="textSecondary">No unpaid payments. Add a bill in Plans.</ThemedText> : <View>
      {payments.map((payment, index) => <Pressable key={payment.id} accessibilityRole="button"
        accessibilityLabel={conceal('Review payment ' + payment.name)} accessibilityHint="Review the amount, date, and account before confirming payment"
        onPress={() => router.push({ pathname: '/payment-due', params: { id: payment.id, pay: '1' } })}
        style={({ pressed }) => ({ minHeight: 48, paddingTop: index ? Spacing.two : 0, paddingBottom: Spacing.two, gap: Spacing.two, borderTopWidth: index ? 1 : 0, borderTopColor: theme.border, opacity: pressed ? 0.7 : 1 })}>
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: Spacing.two }}>
          <View style={{ flex: 1, minWidth: 120, gap: Spacing.one }}>
            <ThemedText type="smallBold" style={{ fontSize: 14, lineHeight: 20 }}>{conceal(payment.name)}</ThemedText>
            <ThemedText type="small" style={{ color: payment.dueDate < today ? theme.error : theme.paymentsDue }}>{paymentTiming(payment.dueDate, today)}</ThemedText>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'center', marginLeft: 'auto', gap: Spacing.two, maxWidth: '100%' }}>
            <View style={{ flexShrink: 1, minWidth: 0, alignItems: 'flex-end', gap: Spacing.one }}>
              <ThemedText type="smallBold" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 18, lineHeight: 24, fontVariant: ['tabular-nums'], color: payment.dueDate < today ? theme.error : theme.paymentsDue }}>{formatAmount(payment.amount)}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary" style={{ textAlign: 'right' }}>{readableTransactionDate(payment.dueDate)}</ThemedText>
            </View>
            <Ionicons accessible={false} name="chevron-forward" size={14} color={theme.textSecondary} />
          </View>
        </View>
      </Pressable>)}
    </View>}
    {payments.length ? <ThemedText type="small" themeColor="textSecondary">Your balance changes only when you confirm payment.</ThemedText> : null}
  </View>;
}


/** Home shows only the next item of each kind; full lists remain in Plans. */
export function HomeComingUp({ today }: { today: string }) {
  const { scheduledIncome = [], paymentsDue = [] } = useFinance();
  const theme = useTheme();
  const { formatAmount, conceal } = useAmountVisibility();
  const income = nextScheduledIncome(scheduledIncome);
  const payment = upcomingPayments(paymentsDue)[0];
  const rows = [
    payment ? { id: payment.id, route: '/payment-due' as const, label: 'Payment due', name: payment.name, amount: payment.amount, date: payment.dueDate, timing: paymentTiming(payment.dueDate, today), icon: 'calendar-outline' as const, color: theme.paymentsDue, surface: theme.paymentsDueSurface } : null,
    income ? { id: income.id, route: '/scheduled-income' as const, label: 'Expected income', name: income.name, amount: income.amount, date: income.nextDate, timing: incomeTiming(income.nextDate, today), icon: 'cash-outline' as const, color: theme.expectedIncome, surface: theme.expectedIncomeSurface } : null,
  ].filter(row => row !== null);
  if (!rows.length) return null;
  return <View testID="home-coming-up" style={{ padding: 16, gap: 8, borderRadius: 20, backgroundColor: theme.backgroundElement, boxShadow: theme.cardShadow }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Ionicons accessible={false} name="calendar-outline" size={16} color={theme.paymentsDue} style={{ padding: 2, borderRadius: 5, backgroundColor: theme.warningSurface }} /><ThemedText type="smallBold" accessibilityRole="header" style={{ fontSize: 14, lineHeight: 20 }}>Coming up</ThemedText></View>
    {rows.map(row => <Pressable key={row.route} accessibilityRole="button" accessibilityLabel={conceal(row.label + ': ' + row.name + ', ' + formatAmount(row.amount) + ', ' + row.timing)}
      onPress={() => router.push({ pathname: row.route, params: { id: row.id } })}
      style={({ pressed }) => ({ minHeight: 64, padding: 8, borderRadius: 12, backgroundColor: row.surface, flexDirection: 'row', alignItems: 'center', gap: 8, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.backgroundElement }}><Ionicons accessible={false} name={row.icon} size={18} color={row.color} /></View>
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <ThemedText type="smallBold" numberOfLines={1}>{conceal(row.name)}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 11, lineHeight: 16 }}>{row.label + ' - ' + row.timing}</ThemedText>
      </View>
      <View style={{ maxWidth: '42%', alignItems: 'flex-end', gap: 4 }}>
        <ThemedText type="smallBold" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 18, lineHeight: 24, fontVariant: ['tabular-nums'], color: row.color }}>{formatAmount(row.amount)}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 11, lineHeight: 16 }}>{readableTransactionDate(row.date)}</ThemedText>
      </View>
      <Ionicons accessible={false} name="chevron-forward" size={14} color={theme.textSecondary} />
    </Pressable>)}
    {income ? <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 11, lineHeight: 16 }}>Expected income is not in your balance yet.</ThemedText> : null}
  </View>;
}
