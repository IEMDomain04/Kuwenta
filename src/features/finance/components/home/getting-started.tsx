import { StepReveal } from '../shared/step-reveal';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { useFinance } from '../../provider';
import { loadGuidance, saveGuidance, nextGettingStarted, type GettingStartedProgress } from '../../domain/guidance';
import { ActionButton } from '../shared/ui';
const steps = {
  activity: { title: 'Record your first activity', text: 'Record something you spent or received.', button: 'Open Quick Entry', route: { pathname: '/transaction', params: { quick: '1' } } },
  income: { title: 'Record money you received', text: 'Add your allowance, pay, or other money you actually received.', button: 'Add income', route: { pathname: '/transaction', params: { type: 'INCOME' } } },
  budget: { title: 'Give your spending a limit', text: 'Choose a spending limit for a category or all spending.', button: 'Create budget', route: { pathname: '/budgets', params: { add: '1' } } },
  payment: { title: 'Keep track of an upcoming bill', text: 'Keep an upcoming bill in view without deducting it from your balance.', button: 'Add payment', route: { pathname: '/payment-due' } },
  goal: { title: 'Save toward something', text: 'Choose something you want to save for.', button: 'Create goal', route: { pathname: '/goal' } },
} as const;
function useGuide() {
  const finance = useFinance();
  const [, redraw] = useState(0);
  useFocusEffect(useCallback(() => { redraw(value => value + 1); }, []));
  const state = loadGuidance();
  function update(progress: GettingStartedProgress) {
    try { saveGuidance({ ...loadGuidance(), gettingStarted: progress }); redraw(value => value + 1); return true; }
    catch { finance.showNotice('Could not save this preference. Try again.', true); return false; }
  }
  const progress: GettingStartedProgress = state.gettingStarted ?? { dismissed: false, skipped: [] };
  return { finance, progress, update };
}
export function GettingStartedCard() {
  const theme = useTheme();
  const { finance, progress, update } = useGuide();
  const id = nextGettingStarted(finance, progress);
  if (!id) return null;
  const step = steps[id];
  const account = finance.accounts.find(row => !row.archived);
  const checkBalance = id === 'activity' && !progress.balanceReviewed && finance.transactions.length === 0 && account && finance.accounts.every(row => row.openingBalance === 0);
  return <StepReveal changeKey={checkBalance ? 'initial-balance' : id} testID="getting-started-card" style={{ padding: 16, gap: 8, borderRadius: 20, backgroundColor: theme.infoSurface }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: -8, marginRight: -8 }}>
      <ThemedText type="small" themeColor="textSecondary" style={{ flex: 1, fontSize: 11, lineHeight: 16 }}>Kuwe's first steps</ThemedText>
      <Pressable accessibilityRole="button" accessibilityLabel="Hide getting started" disabled={finance.busy} onPress={() => update({ ...progress, dismissed: true })} style={{ width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="close" size={18} color={theme.textSecondary} /></Pressable>
    </View>
    <ThemedText type="smallBold" accessibilityRole="header" style={{ fontSize: 18, lineHeight: 24 }}>{checkBalance ? 'Is your current balance correct?' : step.title}</ThemedText>
    {checkBalance ? <View style={{ gap: 8 }}>
      <ThemedText type="small"><ThemedText type="smallBold">Already have money?</ThemedText>{' Update your account balance.'}</ThemedText>
      <ThemedText type="small"><ThemedText type="smallBold">Just received money?</ThemedText>{' Record it as income.'}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 11, lineHeight: 16 }}>An expense recorded from zero makes the recorded balance negative.</ThemedText>
    </View> : <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 12, lineHeight: 18 }}>{step.text}</ThemedText>}
    {checkBalance ? <View style={{ gap: 8 }}>
      <ActionButton primary label="Update account balance" disabled={finance.busy} onPress={() => router.push({ pathname: '/account', params: { id: account.id, edit: '1' } })} />
      <ActionButton secondary label="Add income" disabled={finance.busy} onPress={() => router.push({ pathname: '/transaction', params: { type: 'INCOME', accountId: account.id } })} />
      <ActionButton link label={'Keep \u20b10'} disabled={finance.busy} onPress={() => update({ ...progress, balanceReviewed: true })} />
    </View> : <View style={{ flexDirection: 'row', gap: 8 }}>
      <View style={{ flex: 1 }}><ActionButton primary label={step.button} disabled={finance.busy} onPress={() => router.push(step.route)} /></View>
      <ActionButton link label="Skip" disabled={finance.busy} onPress={() => update({ ...progress, skipped: [...progress.skipped, id] })} />
    </View>}
  </StepReveal>;
}
export function GettingStartedSettings() {
  const { finance, progress, update } = useGuide();
  return <View style={{ gap: 8 }}>
    <ThemedText type="smallBold">Getting started</ThemedText>
    <ThemedText type="small" themeColor="textSecondary">Optional suggestions on Home, one at a time. Completed steps stay complete.</ThemedText>
    <ActionButton secondary label="Show getting started on Home" disabled={finance.busy} onPress={() => { if (update({ ...progress, dismissed: false, skipped: [] })) router.push('/'); }} />
    {!progress.dismissed ? <ActionButton link label="Don't show getting started again" disabled={finance.busy} onPress={() => update({ ...progress, dismissed: true })} /> : null}
  </View>;
}
