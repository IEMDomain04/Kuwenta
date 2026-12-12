import { SettingsButton } from '../components/shared/ui';
import { insightAccent } from '../reporting/insight-details';
import { InsightsSheet } from '../components/shared/insights-sheet';
import { useAmountVisibility } from '@/hooks/amount-visibility';
import { useMemo, useState } from 'react';
import { KuweImage } from '../components/shared/kuwe-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Modal, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { accountInsights } from '../reporting/insights';
import { philippineDateTime } from '../domain/dates';
import { useFinance } from '../provider';
import { AccountsOverview } from '../components/accounts/accounts-overview';
import { FinanceScreen, AddTransactionButton } from '../components/shared/ui';

export default function AccountsScreen() {
  const { accounts, transactions, budgets, debts, debtPayments, debtAdditions, busy } = useFinance();
  const theme = useTheme();
  const { hidden: amountsHidden, formatAmount: formatMoney, conceal } = useAmountVisibility();
  const { height } = useWindowDimensions();
  const [dragging, setDragging] = useState(false);
  const [details, setDetails] = useState<'money' | 'insights' | null>(null);
  const date = philippineDateTime(new Date()).transactionDate;
  const result = useMemo(() => {
    try { return { money: accountInsights(accounts, transactions, budgets, new Date(date + 'T00:00:00+08:00'), { debts, payments:debtPayments, additions:debtAdditions }), error: '' }; }
    catch (cause) { return { money: undefined, error: cause instanceof Error ? cause.message : 'Could not calculate balances.' }; }
  }, [accounts, transactions, budgets, debts, debtPayments, debtAdditions, date]);
  const { money, error } = result;
  return <FinanceScreen title="Accounts" scrollEnabled={!dragging} headerAccessory={<SettingsButton />} floatingAction={<AddTransactionButton disabled={busy} />}>
    <View style={{ padding: 16, borderRadius: 22, backgroundColor: theme.backgroundElement, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <ThemedText type="smallBold" accessibilityRole="header">Your money</ThemedText>
        <Pressable accessibilityRole="button" accessibilityLabel="Explain Total and Available Money" onPress={() => setDetails('money')} style={({ pressed }) => ({ width: 44, height: 44, marginVertical: -8, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
          <Ionicons name="help-circle-outline" size={18} color={theme.textSecondary} />
        </Pressable>
      </View>
      {money ? <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 16 }}>
        <View style={{ flex: 1.2, minWidth: 0, gap: 4 }}>
          <ThemedText type="smallBold" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 12 }}>Available to spend</ThemedText>
          <ThemedText numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={{ fontSize: 30, lineHeight: 38, fontWeight: '700', color: money.availableMoney < 0 ? theme.error : theme.accent, fontVariant: ['tabular-nums'] }}>{formatMoney(money.availableMoney)}</ThemedText>
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 4, paddingLeft: 16, borderLeftWidth: 1, borderColor: theme.border }}>
          <ThemedText type="small" numberOfLines={1} themeColor="textSecondary" style={{ fontSize: 12 }}>Total money</ThemedText>
          <ThemedText numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={{ fontSize: 22, lineHeight: 38, fontWeight: '600', fontVariant: ['tabular-nums'] }}>{formatMoney(money.totalMoney)}</ThemedText>
        </View>
      </View> : <ThemedText type="small" accessibilityRole="alert" themeColor="error">{error}</ThemedText>}
    </View>
    {money && money.insights.length > 0 ? <LinearGradient colors={[theme.backgroundSelected, theme.background]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 12, borderRadius: 22 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <KuweImage expression={amountsHidden ? 'covering-eyes' : money.hasNegativeAccount ? 'concerned' : 'holding-coin'} style={{ width: 80, height: 94 }} />
        <Pressable accessibilityRole="button" accessibilityLabel="View account insights" accessibilityHint="Opens relevant account feedback" onPress={() => setDetails('insights')} style={({ pressed }) => ({ flex: 1, minWidth: 0, padding: 12, borderRadius: 18, borderWidth: 1, borderColor: theme.controlBorder, backgroundColor: theme.backgroundElement, gap: 8, opacity: pressed ? 0.7 : 1 })}>
          <View style={{ position: 'absolute', left: -5, top: 28, width: 10, height: 10, borderLeftWidth: 1, borderBottomWidth: 1, borderColor: theme.controlBorder, backgroundColor: theme.backgroundElement, transform: [{ rotate: '45deg' }] }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name={money.insightDetails[0].icon} size={16} color={theme[insightAccent(money.insightDetails[0])]} />
            <ThemedText type="smallBold" style={{ flex: 1, fontSize: 12 }}>Kuwe's insight</ThemedText>
            <Ionicons name="chevron-forward" size={14} color={theme.textSecondary} />
          </View>
          <ThemedText type="small" style={{ fontSize: 12, lineHeight: 18 }}>{conceal(money.insights[0])}</ThemedText>
        </Pressable>
      </View>
    </LinearGradient> : null}
    <InsightsSheet visible={details === 'insights'} insights={money?.insightDetails ?? []} title="Account insights" onClose={() => setDetails(null)} />
    <Modal visible={details === 'money'} transparent animationType="fade" onRequestClose={() => setDetails(null)}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: theme.overlay }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close details" onPress={() => setDetails(null)} style={{ flex: 1 }} />
        <SafeAreaView edges={['bottom', 'left', 'right']} style={{ maxHeight: '80%', borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: theme.backgroundElement }}>
          <View accessibilityViewIsModal style={{ padding: 16, gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <ThemedText type="smallBold" accessibilityRole="header" style={{ flex: 1 }}>Your recorded money</ThemedText>
              <Pressable accessibilityRole="button" accessibilityLabel="Close details" onPress={() => setDetails(null)} style={{ width: 44, height: 44, justifyContent: 'center', alignItems: 'center' }}><Ionicons name="close" size={20} color={theme.text} /></Pressable>
            </View>
            <ScrollView style={{ maxHeight: height * 0.5 }} contentContainerStyle={{ gap: 8, paddingBottom: 16 }}>
              <>
                <ThemedText type="small">Total Money adds every account balance, including savings and archived accounts.</ThemedText>
                <ThemedText type="small">Available Money adds the accounts marked below as included. Budgets and upcoming bills do not automatically reserve this money.</ThemedText>
                {money?.balances.map(({ account, balance }) => <View key={account.id} style={{ gap: 3 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <ThemedText type="smallBold" style={{ flex: 1 }}>{account.name}</ThemedText>
                    <ThemedText type="small" style={{ flexShrink: 1 }}>{formatMoney(balance, true)}</ThemedText>
                  </View>
                  <ThemedText type="small" themeColor="textSecondary">{account.includedInAvailable ? 'Included in Available Money' : 'Excluded from Available Money'}{account.purpose === 'savings' ? ' / Savings' : ''}{account.archived ? ' / Archived' : ''}</ThemedText>
                </View>)}
                {money ? <>
                  <ThemedText type="smallBold">Total Money: {formatMoney(money.totalMoney, true)}</ThemedText>
                  <ThemedText type="smallBold">Available Money: {formatMoney(money.availableMoney, true)}</ThemedText>
                </> : null}
                <ThemedText type="small" themeColor="textSecondary">Balances come from starting money and recorded activity. Kuwenta does not check your bank or actual cash.</ThemedText>
              </>
            </ScrollView>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
    <AccountsOverview showAdd onDraggingChange={setDragging} />
  </FinanceScreen>;
}
