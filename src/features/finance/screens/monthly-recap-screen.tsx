import { useMemo, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { useAmountVisibility } from '@/hooks/amount-visibility';
import { useFinance } from '../provider';
import { defaultRecapMonth, monthlyRecap, monthlyRecapInsights, recapMonths, recapPercentage, type MonthlyRecap } from '../reporting/monthly-recap';
import { dashboardDateRange } from '../reporting/home-reporting';
import { HomeMonthPicker } from '../components/home/home-month-picker';
import { AmountVisibilityButton } from '../components/shared/amount-visibility-button';
import { CategoryIcon } from '../components/shared/category-visual';
import { KuweImage } from '../components/shared/kuwe-image';
import { ActionButton, FinanceScreen } from '../components/shared/ui';
import { MonthlyRecapShare } from '../components/recap/monthly-recap-share';

const tabs = ['Summary', 'Top categories', 'Insights'] as const;
type RecapTab = typeof tabs[number];
function RecapSection({ title, icon, color, background, children }: { title: string; icon: ComponentProps<typeof Ionicons>['name']; color: string; background?: string; children: ReactNode }) {
  const theme = useTheme();
  return <View style={{ backgroundColor: background ?? theme.backgroundElement, borderRadius: 24, padding: 16, gap: 8 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Ionicons accessible={false} name={icon} color={color} size={20} />
      <ThemedText accessibilityRole="header" style={{ flex: 1, textAlign: 'left', fontSize: 16, lineHeight: 24, fontWeight: '700' }}>{title}</ThemedText>
    </View>
    {children}
  </View>;
}
function RecapAmount({ children, color, size = 32, align = 'center' }: { children: ReactNode; color: string; size?: number; align?: 'left' | 'center' | 'right' }) {
  return <ThemedText numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.45}
    style={{ textAlign: align, fontSize: size, lineHeight: size + 8, fontWeight: '700', fontVariant: ['tabular-nums'], color }}>{children}</ThemedText>;
}
function CategoryBreakdown({ income, rows, total }: { income?: boolean; rows: MonthlyRecap['topCategories']; total: number }) {
  const theme = useTheme();
  const { hidden, formatAmount } = useAmountVisibility();
  if (!rows.length) return null;
  const color = income ? theme.income : theme.expense;
  return <RecapSection title={income ? 'Top income sources' : 'Top spending categories'} icon={income ? 'cash-outline' : 'pricetags-outline'} color={color} background={income ? theme.incomeSurface : theme.expenseSurface}>
    <View style={{ width: '100%', maxWidth: 440, alignSelf: 'center', gap: 16 }}>
      {rows.map((row, index) => <View key={row.category} style={{ gap: 8, paddingTop: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <ThemedText type="smallBold" style={{ color }}>{index + 1}</ThemedText>
          <CategoryIcon category={row.category} income={income} compact />
          <ThemedText style={{ flex: 1, fontWeight: '700', textAlign: 'left' }}>{row.category}</ThemedText>
          <View style={{ flexShrink: 1, maxWidth: '45%' }}><RecapAmount color={color} size={22} align="right">{formatAmount(row.amount)}</RecapAmount></View>
        </View>
        <View accessible={false} style={{ height: 6, borderRadius: 4, backgroundColor: theme.border }}>
          <View style={{ height: 6, borderRadius: 4, width: hidden ? '0%' : `${row.amount / total * 100}%`, backgroundColor: color }} />
        </View>
        <ThemedText type="small" themeColor="textSecondary" style={{ textAlign: 'right' }}>{hidden ? 'Amounts hidden' : recapPercentage(row.amount, total) + (income ? ' of your income' : ' of your spending')}</ThemedText>
      </View>)}
    </View>
  </RecapSection>;
}
export default function MonthlyRecapScreen() {
  const { accounts, transactions, goals, debts, debtPayments, currentDate, showNotice } = useFinance();
  const theme = useTheme();
  const { formatAmount, hidden, conceal } = useAmountVisibility();
  const [month, setMonth] = useState(() => defaultRecapMonth(currentDate, recapMonths(transactions, debtPayments, currentDate)));
  const [tab, setTab] = useState<RecapTab>('Summary');
  const [sharing, setSharing] = useState<MonthlyRecap | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const result = useMemo(() => {
    try { return { recap: monthlyRecap(accounts, transactions, goals, debts, debtPayments, month, currentDate), error: '' }; }
    catch { return { recap: null, error: 'Could not prepare this recap. Your records have not changed.' }; }
  }, [accounts, transactions, goals, debts, debtPayments, month, currentDate]);
  const recap = result.recap;
  const insights = useMemo(() => recap ? monthlyRecapInsights(recap) : [], [recap]);
  function chooseMonth(value: string) {
    if (value > currentDate.slice(0, 7)) { showNotice('Choose this month or an earlier month.', true); return; }
    setMonth(value);
  }
  return <FinanceScreen title="Monthly recap" tabScreen={false} headerAccessory={<AmountVisibilityButton />} scrollRef={scrollRef}>
    <HomeMonthPicker fullWidth value={month} onChange={chooseMonth} />
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {tabs.map(value => <Pressable key={value} accessibilityRole="tab" accessibilityLabel={value} accessibilityState={{ selected: tab === value }}
        onPress={() => { setTab(value); scrollRef.current?.scrollTo({ y: 0, animated: false }); }}
        style={({ pressed }) => ({ flex: 1, minHeight: 48, padding: 8, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: tab === value ? theme.backgroundSelected : theme.backgroundElement, opacity: pressed ? 0.7 : 1 })}>
        <ThemedText type="smallBold" style={{ textAlign: 'center', color: tab === value ? theme.accentPressed : theme.text }}>{value}</ThemedText>
      </Pressable>)}
    </View>
    {!recap ? <ThemedText>{result.error}</ThemedText> : <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <ThemedText accessibilityRole="header" style={{ fontSize: 24, lineHeight: 32, fontWeight: '700' }}>{recap.monthLabel}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">{recap.periodLabel === 'Month so far' ? 'Month so far / ' : ''}{dashboardDateRange(recap.start, recap.end)}</ThemedText>
        </View>
        <KuweImage expression={hidden ? 'covering-eyes' : 'friendly'} style={{ width: 64, height: 72 }} />
      </View>
      {!recap.hasActivity ? <ThemedText type="small">No income, spending or repayments recorded this month.</ThemedText> : <>
        {tab === 'Summary' ? <>
          {([
            { label: 'Income received', value: recap.income, count: recap.incomeCount, noun: 'income entry', plural: 'income entries', color: theme.income, background: theme.incomeSurface, icon: 'arrow-down-outline' },
            { label: 'Money spent', value: recap.expenses, count: recap.expenseCount, noun: 'expense', plural: 'expenses', color: theme.expense, background: theme.expenseSurface, icon: 'arrow-up-outline' },
          ] as const).map(item => <RecapSection key={item.label} title={item.label} icon={item.icon} color={item.color} background={item.background}>
            <RecapAmount color={item.color}>{formatAmount(item.value)}</RecapAmount>
            <ThemedText type="small" themeColor="textSecondary" style={{ textAlign: 'center' }}>{item.count} {item.count === 1 ? item.noun : item.plural} recorded</ThemedText>
          </RecapSection>)}
          <RecapSection title={hidden ? 'Income and spending' : recap.difference < 0 ? 'You spent more than you received' : recap.difference > 0 ? 'Income was higher than spending' : 'Income and spending were equal'} icon="swap-vertical-outline" color={theme.textSecondary}>
            <RecapAmount color={theme.text} size={28}>{formatAmount(Math.abs(recap.difference))}</RecapAmount>
            <ThemedText type="small" themeColor="textSecondary" style={{ textAlign: 'center' }}>The difference in your records, not your account balance.</ThemedText>
          </RecapSection>
          {recap.goals.length || recap.repaid || recap.receivedBack ? <RecapSection title="Progress" icon="flag-outline" color={theme.savings}>
            {recap.goals.length ? <View style={{ padding: 16, borderRadius: 16, gap: 8, backgroundColor: theme.savings + '0D' }}>
              <ThemedText type="smallBold">Savings goals</ThemedText>
              {recap.goals.slice(0, 2).map(goal => <View key={goal.id} style={{ gap: 4, paddingVertical: 8 }}>
                <ThemedText type="smallBold">{goal.name}</ThemedText>
                <ThemedText style={{ fontSize: 18, lineHeight: 26, fontWeight: '700', color: theme.savings }}>{formatAmount(goal.balance)} of {formatAmount(goal.target)}</ThemedText>
                <View accessible={false} style={{ height: 6, borderRadius: 4, backgroundColor: theme.border }}><View style={{ height: 6, borderRadius: 4, width: hidden ? '0%' : `${goal.progress * 100}%`, backgroundColor: theme.savings }} /></View>
                <ThemedText type="small" themeColor="textSecondary">{hidden ? 'Goal amounts hidden' : goal.achieved ? 'Target reached' : formatAmount(goal.remaining) + ' left'}</ThemedText>
              </View>)}
              <ThemedText type="small" themeColor="textSecondary">Balances on {dashboardDateRange(recap.end, recap.end)}. Uses current goal and account settings.</ThemedText>
            </View> : null}
            {recap.repaid || recap.receivedBack ? <View style={{ padding: 16, borderRadius: 16, gap: 8, backgroundColor: theme.transfer + '0D' }}>
              <ThemedText type="smallBold">Money paid back</ThemedText>
              {recap.repaid ? <ThemedText type="small">{'You paid back \u00b7 '}<ThemedText type="smallBold" style={{ color: theme.transfer }}>{formatAmount(recap.repaid)}</ThemedText></ThemedText> : null}
              {recap.receivedBack ? <ThemedText type="small">{'Others paid you back \u00b7 '}<ThemedText type="smallBold" style={{ color: theme.transfer }}>{formatAmount(recap.receivedBack)}</ThemedText></ThemedText> : null}
            </View> : null}
          </RecapSection> : null}
        </> : null}
        {tab === 'Top categories' ? <>
          <CategoryBreakdown income rows={recap.topIncomeSources} total={recap.income} />
          <CategoryBreakdown rows={recap.topCategories} total={recap.expenses} />
          {!recap.income ? <ThemedText type="small">No income recorded this month.</ThemedText> : null}
          {!recap.expenses ? <ThemedText type="small">No spending recorded this month.</ThemedText> : null}
          {recap.fees ? <RecapSection title="Fees paid" icon="receipt-outline" color={theme.expense} background={theme.expenseSurface}><RecapAmount color={theme.expense} size={24}>{formatAmount(recap.fees)}</RecapAmount><ThemedText type="small" style={{ textAlign: 'center' }}>Already included in money spent.</ThemedText></RecapSection> : null}
        </> : null}
        {tab === 'Insights' ? <>
          {insights.map((insight, index) => <RecapSection key={index} title={insight.title} icon={insight.kind === 'income' ? 'cash-outline' : insight.kind === 'spending' ? 'pricetags-outline' : insight.kind === 'savings' ? 'flag-outline' : 'swap-horizontal-outline'}
            color={insight.kind === 'spending' ? theme.expense : theme[insight.kind]} background={insight.kind === 'spending' ? theme.expenseSurface : theme[`${insight.kind}Surface`]}>
            <ThemedText>{conceal(insight.detail)}</ThemedText>
          </RecapSection>)}
          {!insights.length ? <ThemedText type="small">Keep recording income and spending to see more details here.</ThemedText> : null}
        </> : null}
        <ActionButton label="Share recap" primary icon="share-outline" onPress={() => setSharing(recap)} />
      </>}
    </>}
    {sharing ? <MonthlyRecapShare recap={sharing} onClose={() => setSharing(null)} onNotice={showNotice} /> : null}
  </FinanceScreen>;
}
