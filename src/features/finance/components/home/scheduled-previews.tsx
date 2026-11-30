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

const card = { padding: Spacing.three, borderRadius: 20, gap: Spacing.three };
const heading = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: Spacing.two };

export function NextIncomePreview({ today }: { today: string }) {
  const { scheduledIncome } = useFinance();
  const theme = useTheme();
  const { formatAmount, conceal } = useAmountVisibility();
  const income = nextScheduledIncome(scheduledIncome);
  return <Pressable testID="next-income-preview" accessibilityRole="button" accessibilityLabel="View scheduled income"
    onPress={() => router.push({ pathname: '/(tabs)/plans', params: { section: 'income' } })}
    style={({ pressed }) => ({ ...card, backgroundColor: theme.backgroundElement, opacity: pressed ? 0.7 : 1 })}>
    <View style={heading}>
      <Ionicons accessible={false} name="cash-outline" size={18} color={theme.expectedIncome} />
      <ThemedText type="smallBold" style={{ flex: 1 }}>Expected income</ThemedText>
      <Ionicons accessible={false} name="chevron-forward" size={16} color={theme.textSecondary} />
    </View>
    {income ? <>
      <View style={{ gap: Spacing.one }}>
        <ThemedText type="smallBold" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 24, lineHeight: 32, fontVariant: ['tabular-nums'], color: theme.expectedIncome }}>{formatAmount(income.amount)}</ThemedText>
        <ThemedText style={{ fontSize: 14, lineHeight: 20 }}>{conceal(income.name)}</ThemedText>
      </View>
      <View style={{ gap: Spacing.one }}>
        <ThemedText type="smallBold" themeColor="expectedIncome">{incomeTiming(income.nextDate, today)}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">{readableTransactionDate(income.nextDate)}</ThemedText>
      </View>
      <ThemedText type="small" themeColor="textSecondary">Not added to your balance yet.</ThemedText>
    </> : <ThemedText type="small" themeColor="textSecondary">No income scheduled. Add one in Plans.</ThemedText>}
  </Pressable>;
}

export function UpcomingPaymentsPreview({ today }: { today: string }) {
  const { paymentsDue } = useFinance();
  const theme = useTheme();
  const { formatAmount, conceal } = useAmountVisibility();
  const payments = upcomingPayments(paymentsDue);
  return <View testID="upcoming-payments-preview" style={{ ...card, backgroundColor: theme.backgroundElement }}>
    <View style={heading}>
      <Ionicons accessible={false} name="calendar-outline" size={18} color={theme.paymentsDue} />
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
        style={({ pressed }) => ({ minHeight: 64, paddingVertical: Spacing.two, gap: Spacing.two, borderTopWidth: index ? 1 : 0, borderTopColor: theme.border, opacity: pressed ? 0.7 : 1 })}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', flexWrap: 'wrap', gap: Spacing.two }}>
          <View style={{ flex: 1, minWidth: 120, gap: Spacing.one }}>
            <ThemedText type="smallBold" style={{ fontSize: 14, lineHeight: 20 }}>{conceal(payment.name)}</ThemedText>
            <ThemedText type="small" style={{ color: payment.dueDate < today ? theme.error : theme.paymentsDue }}>{paymentTiming(payment.dueDate, today)}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">{readableTransactionDate(payment.dueDate)}</ThemedText>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.two, maxWidth: '100%' }}>
            <ThemedText type="smallBold" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 18, lineHeight: 24, flexShrink: 1, fontVariant: ['tabular-nums'], color: payment.dueDate < today ? theme.error : theme.paymentsDue }}>{formatAmount(payment.amount)}</ThemedText>
            <Ionicons accessible={false} name="chevron-forward" size={14} color={theme.textSecondary} />
          </View>
        </View>
      </Pressable>)}
    </View>}
    {payments.length ? <ThemedText type="small" themeColor="textSecondary">Your balance changes only when you confirm payment.</ThemedText> : null}
  </View>;
}
