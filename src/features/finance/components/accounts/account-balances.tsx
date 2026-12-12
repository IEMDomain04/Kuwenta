import { Ionicons } from '@react-native-vector-icons/ionicons';
import { useAmountVisibility } from '@/hooks/amount-visibility';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { ThemedText } from '@/components/themed-text';
import { accountCardColor } from '../../domain/account-colors';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { calculateAccountSummary, calculateCurrentMoney } from '../../domain/calculations';
import { useFinance } from '../../provider';
import { AccountIcon } from './account-icon';

export function AccountBalances() {
  const { accounts, transactions, busy } = useFinance();
  const theme = useTheme();
  const { formatAmount: formatMoney } = useAmountVisibility();
  const dark = useColorScheme() === 'dark';
  const { rows, totals, maximum } = useMemo(() => {
    const totals = calculateCurrentMoney(accounts, transactions);
    const rows = accounts.map(account => ({ account, balance: calculateAccountSummary(account, transactions, '1900-01').balance }));
    return { rows, totals, maximum: Math.max(1, ...rows.map(row => Math.abs(row.balance))) };
  }, [accounts, transactions]);
  return <View style={{ padding: 16, borderRadius: 20, backgroundColor: theme.backgroundElement, gap: 8 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 160 }}>
        <Ionicons accessible={false} name="wallet-outline" size={16} color={theme.transfer} style={{ padding: 2, borderRadius: 5, backgroundColor: theme.transferSurface }} />
        <ThemedText type="smallBold" accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1 }}>Where your money is</ThemedText>
      </View>
      <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 10 }}>Current balances</ThemedText>
    </View>
    <View style={{ gap: 4 }}>
      <ThemedText type="smallBold">Total money: {formatMoney(totals.totalMoney, true)}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">Available for spending: {formatMoney(totals.availableMoney, true)}</ThemedText>
    </View>
    {rows.map(({ account, balance }) => {
      const color = accountCardColor(account, dark);
      return <Pressable key={account.id} accessibilityRole="button" accessibilityLabel={'View ' + account.name + ' account'} accessibilityHint="Opens account details and activity" disabled={busy}
        onPress={() => router.push({ pathname: '/account', params: { id: account.id } })}
        style={({ pressed }) => ({ gap: 4, paddingVertical: 2, minHeight: 48, opacity: pressed ? 0.7 : 1 })}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <AccountIcon account={account} size={20} color={color} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <ThemedText type="smallBold" numberOfLines={1}>{account.name}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 10, lineHeight: 14 }}>{account.purpose === 'savings' ? 'Savings' : 'Spending'}{account.includedInAvailable ? '' : ' | Not in available money'}{account.archived ? ' | Archived' : ''}</ThemedText>
          </View>
          <ThemedText type="smallBold" style={{ color: balance < 0 ? theme.expense : color, fontVariant: ['tabular-nums'], flexShrink: 1 }}>{formatMoney(balance, true)}</ThemedText>
        </View>
        <View accessible accessibilityLabel={account.name + ', balance ' + formatMoney(balance)} style={{ height: 10, borderRadius: 5, backgroundColor: theme.backgroundSelected, overflow: 'hidden' }}>
          <View style={{ height: 10, borderRadius: 5, backgroundColor: color, width: `${Math.abs(balance) / maximum * 100}%` }} />
        </View>
      </Pressable>;
    })}

  </View>;
}
