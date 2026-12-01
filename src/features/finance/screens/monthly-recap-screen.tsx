import { useMemo, useState, type ComponentProps, type ReactNode } from 'react';
import { View } from 'react-native';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { router } from 'expo-router';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { useAmountVisibility } from '@/hooks/amount-visibility';
import { useFinance } from '../provider';
import { defaultRecapMonth, monthlyRecap, type MonthlyRecap } from '../reporting/monthly-recap';
import { dashboardDateRange } from '../reporting/home-reporting';
import { HomeMonthPicker } from '../components/home/home-month-picker';
import { AmountVisibilityButton } from '../components/shared/amount-visibility-button';
import { CategoryIcon } from '../components/shared/category-visual';
import { KuweImage } from '../components/shared/kuwe-image';
import { ActionButton, FinanceScreen } from '../components/shared/ui';
import { MonthlyRecapShare } from '../components/recap/monthly-recap-share';

function RecapSection({ title, icon, color, children }: { title: string; icon: ComponentProps<typeof Ionicons>['name']; color: string; children: ReactNode }) {
  const theme = useTheme();
  return <View style={{ backgroundColor: theme.backgroundElement, borderRadius: 24, padding: 16, gap: 16 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Ionicons accessible={false} name={icon} color={color} size={22} />
      <ThemedText accessibilityRole="header" style={{ flex: 1, fontSize: 18, lineHeight: 24, fontWeight: '700' }}>{title}</ThemedText>
    </View>
    {children}
  </View>;
}
function RecapAmount({ children, color, size = 36 }: { children: ReactNode; color: string; size?: number }) {
  return <ThemedText numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.45}
    style={{ fontSize: size, lineHeight: size + 12, fontWeight: '700', fontVariant: ['tabular-nums'], color }}>{children}</ThemedText>;
}
export default function MonthlyRecapScreen() {
  const { accounts, transactions, goals, debts, debtPayments, currentDate, showNotice } = useFinance();
  const theme = useTheme();
  const { formatAmount, hidden } = useAmountVisibility();
  const [month, setMonth] = useState(() => defaultRecapMonth(currentDate));
  const [sharing, setSharing] = useState<MonthlyRecap | null>(null);
  const result = useMemo(() => {
    try { return { recap: monthlyRecap(accounts, transactions, goals, debts, debtPayments, month, currentDate), error: '' }; }
    catch { return { recap: null, error: 'Could not prepare this recap. Your records have not changed.' }; }
  }, [accounts, transactions, goals, debts, debtPayments, month, currentDate]);
  const recap = result.recap;
  function chooseMonth(value: string) {
    if (value > currentDate.slice(0, 7)) { showNotice('Choose this month or an earlier month.', true); return; }
    setMonth(value);
  }
  return <FinanceScreen title="Monthly recap" tabScreen={false} headerAccessory={<AmountVisibilityButton />}>
    <View style={{ alignSelf: 'flex-end' }}><HomeMonthPicker value={month} onChange={chooseMonth} /></View>
    {!recap ? <ThemedText>{result.error}</ThemedText> : <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 8 }}>
        <View style={{ flex: 1, gap: 8 }}>
          <ThemedText type="smallBold" style={{ color: theme.income }}>{recap.periodLabel}</ThemedText>
          <ThemedText accessibilityRole="header" style={{ fontSize: 28, lineHeight: 36, fontWeight: '700' }}>{recap.monthLabel}</ThemedText>
          <ThemedText style={{ fontSize: 16, lineHeight: 24 }}>Your month at a glance</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">{dashboardDateRange(recap.start, recap.end)}</ThemedText>
        </View>
        <KuweImage expression={hidden ? 'covering-eyes' : 'friendly'} style={{ width: 96, height: 112 }} />
      </View>
      {!recap.hasActivity ? <ThemedText type="small">No activity recorded this month yet. Goals use records up to the date above.</ThemedText> : null}
      <RecapSection title="What came in and went out" icon="swap-vertical-outline" color={theme.income}>
        {([
          { label: 'Income received', value: recap.income, count: recap.incomeCount, noun: 'income entry', plural: 'income entries', color: theme.income, background: theme.incomeSurface, icon: 'arrow-down-outline' },
          { label: 'Money spent', value: recap.expenses, count: recap.expenseCount, noun: 'expense', plural: 'expenses', color: theme.expense, background: theme.expenseSurface, icon: 'arrow-up-outline' },
        ] as const).map(item => <View key={item.label} style={{ padding: 16, gap: 8, borderRadius: 16, backgroundColor: item.background }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons accessible={false} name={item.icon} size={18} color={item.color} />
            <ThemedText type="smallBold" style={{ color: item.color }}>{item.label}</ThemedText>
          </View>
          <RecapAmount color={item.color} size={40}>{formatAmount(item.value)}</RecapAmount>
          <ThemedText type="small" themeColor="textSecondary">{item.count} {item.count === 1 ? item.noun : item.plural} recorded</ThemedText>
        </View>)}
        <View style={{ borderTopWidth: 1, borderTopColor: theme.border, paddingTop: 16, gap: 4 }}>
          <ThemedText type="smallBold">Income minus spending</ThemedText>
          <RecapAmount color={theme.text} size={28}>{formatAmount(recap.difference)}</RecapAmount>
          <ThemedText type="small" themeColor="textSecondary">This is not your account balance.</ThemedText>
        </View>
      </RecapSection>
      {recap.topCategory ? <RecapSection title="Where most of it went" icon="pricetags-outline" color={theme.expense}>
        <ThemedText type="small" themeColor="textSecondary">{recap.categoryCount} spending {recap.categoryCount === 1 ? 'category' : 'categories'}</ThemedText>
        {recap.topCategories.map((category, index) => {
          const share = category.amount / recap.expenses;
          const percentage = share * 100 < 1 ? 'Less than 1%' : Math.round(share * 100) + '%';
          return <View key={category.category} style={{ gap: 8, paddingTop: index ? 8 : 0 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <CategoryIcon category={category.category} compact={index > 0} />
              <ThemedText style={{ flex: 1, fontWeight: '700', fontSize: index ? 14 : 18, lineHeight: 24 }}>{category.category}</ThemedText>
            </View>
            <RecapAmount color={index ? theme.text : theme.expense} size={index ? 24 : 36}>{formatAmount(category.amount)}</RecapAmount>
            <View accessible={false} style={{ height: index ? 6 : 8, borderRadius: 4, backgroundColor: theme.border }}>
              <View style={{ height: '100%', borderRadius: 4, width: hidden ? '0%' : `${share * 100}%`, backgroundColor: theme.expense }} />
            </View>
            <ThemedText type="small" themeColor="textSecondary">{hidden ? 'Amounts hidden' : percentage + ' of your spending'}</ThemedText>
          </View>;
        })}
        {recap.categoryCount > 4 ? <ThemedText type="small" themeColor="textSecondary">Showing your top 4 categories.</ThemedText> : null}
      </RecapSection> : null}
      {recap.goals.length ? <RecapSection title="Your savings goals" icon="flag-outline" color={theme.savings}>
        <ThemedText type="small" themeColor="textSecondary">As of {dashboardDateRange(recap.end, recap.end)}. Uses your current goal targets and account settings.</ThemedText>
        {recap.goals.slice(0, 3).map(goal => <View key={goal.id} style={{ gap: 8, paddingBottom: 8 }}>
          <ThemedText style={{ fontWeight: '700' }}>{goal.name}</ThemedText>
          <RecapAmount color={theme.savings} size={32}>{formatAmount(goal.balance)}</RecapAmount>
          <ThemedText type="small" themeColor="textSecondary">of {formatAmount(goal.target)}</ThemedText>
          <View accessible={false} style={{ height: 8, borderRadius: 4, backgroundColor: theme.border }}>
            <View style={{ height: 8, width: hidden ? '0%' : `${goal.progress * 100}%`, borderRadius: 4, backgroundColor: theme.savings }} />
          </View>
          <ThemedText type="small" themeColor="textSecondary">{hidden ? 'Goal amounts hidden' : goal.achieved ? 'Target reached' : formatAmount(goal.remaining) + ' left to reach your target'}</ThemedText>
        </View>)}
        <ActionButton label="View goals" link onPress={() => router.push({ pathname: '/(tabs)/plans', params: { section: 'savings' } })} />
      </RecapSection> : null}
      {recap.repaid > 0 || recap.receivedBack > 0 ? <RecapSection title="Money paid back" icon="people-outline" color={theme.transfer}>
        {recap.repaid > 0 ? <View style={{ gap: 4 }}><ThemedText type="small">You paid back</ThemedText><RecapAmount color={theme.transfer} size={32}>{formatAmount(recap.repaid)}</RecapAmount></View> : null}
        {recap.receivedBack > 0 ? <View style={{ gap: 4 }}><ThemedText type="small">Others paid back to you</ThemedText><RecapAmount color={theme.transfer} size={32}>{formatAmount(recap.receivedBack)}</RecapAmount></View> : null}
        <ThemedText type="small" themeColor="textSecondary">Separate from income and spending.</ThemedText>
        <ActionButton label="View debts" link onPress={() => router.push({ pathname: '/(tabs)/plans', params: { section: 'debts' } })} />
      </RecapSection> : null}
      {recap.fees > 0 ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16, borderRadius: 20, backgroundColor: theme.backgroundElement }}>
        <Ionicons accessible={false} name="receipt-outline" size={24} color={theme.expense} />
        <View style={{ flex: 1, gap: 4 }}>
          <ThemedText type="smallBold">Fees paid</ThemedText>
          <RecapAmount color={theme.expense} size={24}>{formatAmount(recap.fees)}</RecapAmount>
          <ThemedText type="small" themeColor="textSecondary">Already included in money spent.</ThemedText>
        </View>
      </View> : null}
      <ThemedText type="small" themeColor="textSecondary">Based on your saved records. Transfers and balance corrections are not income or spending.</ThemedText>
      <ActionButton label="Share recap" primary icon="share-outline" onPress={() => setSharing(recap)} />
    </>}
    {sharing ? <MonthlyRecapShare recap={sharing} onClose={() => setSharing(null)} onNotice={showNotice} /> : null}
  </FinanceScreen>;
}
