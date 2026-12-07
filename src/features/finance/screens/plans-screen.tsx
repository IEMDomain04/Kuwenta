import { ContextualTip } from '../components/shared/contextual-tip';
import { SettingsButton } from '../components/shared/ui';
import 'expo-sqlite/localStorage/install';
import { PaymentsDueOverview } from '../components/payments/payments-due-overview';
import { ScheduledIncomeOverview } from '../components/income/scheduled-income-overview';
import { DebtsOverview } from '../components/debts/debts-overview';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { useFinance } from '../provider';
import { philippineDateTime } from '../domain/dates';
import { PLANS_SECTIONS, PLANS_SECTION_KEY, plansSectionFromRoute, readPlansSection, type PlansSection } from '../domain/plans-sections';
import { BudgetOverview } from '../components/budgets/budget-overview';
import { SavingsOverview } from '../components/savings/savings-overview';
import { FinanceScreen, AddTransactionButton } from '../components/shared/ui';

export default function PlansScreen() {
  const [draggingBudget, setDraggingBudget] = useState(false);
  const { busy, budgets, goals } = useFinance();
  const theme = useTheme();
  const params = useLocalSearchParams<{ section?: string }>();
  const scrollRef = useRef<ScrollView>(null);
  const [selected, setSelected] = useState<PlansSection>(() => {
    const linked = plansSectionFromRoute(params.section);
    if (linked) return linked;
    try { return readPlansSection(localStorage.getItem(PLANS_SECTION_KEY)); } catch { return 'budgets'; }
  });
  function select(section: PlansSection) {
    setSelected(section);
    setDraggingBudget(false);
    try { localStorage.setItem(PLANS_SECTION_KEY,section); } catch { /* Still allow switching for this session. */ }
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }
  useEffect(() => {
    const section = plansSectionFromRoute(params.section);
    if (section) select(section);
    if (typeof params.section === 'string') router.setParams({ section: undefined });
  }, [params.section]);
  const month = philippineDateTime().transactionDate.slice(0, 7);
  return <FinanceScreen title="Plans" headerAccessory={<SettingsButton />} scrollRef={scrollRef} scrollEnabled={!draggingBudget} floatingAction={<AddTransactionButton disabled={busy} />}>
    <View style={{ gap: 4 }}>
      <ThemedText type="smallBold" accessibilityRole="header">Choose a section</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">Select a tile to view its details below.</ThemedText>
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
      {PLANS_SECTIONS.map(section => <Pressable key={section.id} accessibilityRole="button" accessibilityLabel={section.label} accessibilityHint="Shows this section in Plans" accessibilityState={{ selected: selected === section.id, disabled: busy || draggingBudget }} disabled={busy || draggingBudget} onPress={() => select(section.id)}
        style={({pressed}) => ({ width: '48%', minHeight: 64, paddingVertical: 16, paddingHorizontal: 12, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: selected === section.id ? theme.backgroundSelected : theme.backgroundElement, opacity: pressed || busy ? 0.6 : 1 })}>
        <Ionicons accessible={false} name={section.icon} size={18} color={theme[section.color]} />
        <ThemedText type="smallBold" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={{ flex: 1, minWidth: 0, fontSize: 11, lineHeight: 16 }}>{section.label}</ThemedText>
        <View accessible={false} style={{ width: 16, alignItems: 'center' }}>{selected === section.id ? <Ionicons accessible={false} name="checkmark" size={16} color={theme[section.color]} /> : null}</View>
      </Pressable>)}
    </View>
    <View accessible={false} style={{ height: 1, backgroundColor: theme.border, marginVertical: 4 }} />
    {selected === 'budgets' || selected === 'savings' ? <ContextualTip key={selected} id={selected === 'budgets' ? 'budgets' : 'goals'} used={selected === 'budgets' ? (budgets ?? []).length > 0 : (goals ?? []).length > 0} /> : null}
    {selected === 'budgets' ? <BudgetOverview reportingMonth={month} onDraggingChange={setDraggingBudget} /> : null}
    {selected === 'savings' ? <SavingsOverview reportingMonth={month} /> : null}
    {selected === 'income' ? <ScheduledIncomeOverview /> : null}
    {selected === 'payments' ? <PaymentsDueOverview /> : null}
    {selected === 'debts' ? <DebtsOverview /> : null}
  </FinanceScreen>;
}
