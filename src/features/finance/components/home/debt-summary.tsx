import { View, Pressable } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { ThemedText } from '@/components/themed-text';
import { useAmountVisibility } from '@/hooks/amount-visibility';
import { useTheme } from '@/hooks/use-theme';
import { useFinance } from '../../provider';
import { debtSummary } from '../../reporting/debt-summary';

export function DebtSummary({ today }: { today: string }) {
  const { debts, debtPayments, debtAdditions } = useFinance();
  const { formatAmount } = useAmountVisibility();
  const theme = useTheme();
  const rows = debtSummary(debts, debtPayments, debtAdditions, today);
  const hasDebts = rows.some(row => row.remaining > 0);
  const owedToMe = rows.find(row => row.kind === 'owed')!.remaining;

  return <Pressable accessibilityRole="button" accessibilityLabel="View current debts"
    onPress={() => router.push({ pathname: '/(tabs)/plans', params: { section: 'debts' } })}
    style={({ pressed }) => ({ padding: 14, borderRadius: 20, backgroundColor: theme.backgroundElement, gap: 14, opacity: pressed ? 0.7 : 1 })}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Ionicons accessible={false} name="people-outline" size={16} color={theme.savings} style={{ padding: 2, borderRadius: 5, backgroundColor: theme.savingsSurface }} />
      <ThemedText type="smallBold" style={{ flex: 1 }}>Current debts</ThemedText>
      <Ionicons name="chevron-forward" size={16} color={theme.textSecondary} />
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      {rows.map(row => <View key={row.kind} style={{ flex: 1, minWidth: 120, gap: 4 }}>
        <ThemedText type="small" themeColor="textSecondary">{row.kind === 'owed' ? 'Owed to me' : 'I owe'}</ThemedText>
        <ThemedText type="smallBold" numberOfLines={1} adjustsFontSizeToFit
          style={{ fontSize: 24, lineHeight: 32, fontVariant: ['tabular-nums'], color: row.remaining === 0 ? theme.textSecondary : row.kind === 'owed' ? theme.income : theme.expense }}>
          {formatAmount(row.remaining)}
        </ThemedText>
      </View>)}
    </View>
    {!hasDebts || owedToMe > 0 ? <View style={{ borderTopWidth: 1, borderColor: theme.border, paddingTop: 8 }}>
      <ThemedText type="small" themeColor="textSecondary">
        {!hasDebts ? 'No unpaid debts.' : 'Money owed to you is not part of your balance until you record the payment.'}
      </ThemedText>
    </View> : null}
  </Pressable>;
}
