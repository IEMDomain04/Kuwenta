import { useHomeKuwePose } from '../components/shared/use-home-kuwe-pose';
import { useKuweAppearance } from '@/hooks/kuwe-appearance';
import { KuwePhotoWallet } from '../components/shared/kuwe-photo-wallet';
import { KuwePhotoViewer } from '../components/shared/kuwe-photo-viewer';
import { removeKuwePhoto } from '../kuwe-photo';
import { KuweCustomizer } from '../components/shared/kuwe-customizer';
import { calculateCurrentMoney } from '../domain/calculations';
import { UpdateNotice } from '../components/home/update-notice';
import { KuweEntrance } from '../components/shared/kuwe-entrance';
import { router } from 'expo-router';
import { SettingsButton } from '../components/shared/ui';
import { useMemo, useState } from 'react';
import { Pressable, View, StyleSheet, useWindowDimensions } from 'react-native';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { useAmountVisibility } from '@/hooks/amount-visibility';
import { useFinance } from '../provider';
import { homeReportingPeriod, type HomeReportingSelection } from '../reporting/home-reporting';
import { dailyCashFlow } from '../reporting/daily-cash-flow';
import { dashboardGreeting, dashboardReport } from '../reporting/dashboard';
import { FinanceScreen } from '../components/shared/ui';
import { AmountVisibilityButton } from '../components/shared/amount-visibility-button';
import { SelectionSheet } from '../components/shared/selection-sheet';
import { HomeMonthPicker } from '../components/home/home-month-picker';
import { DailySpendingChart } from '../components/home/daily-spending-chart';
import { SpendingTrend } from '../components/home/dashboard-charts';

export default function HomeScreen() {
  const { accounts, transactions, currentDate, busy, displayName, showNotice } = useFinance();
  const theme = useTheme();
  const { color, photo, crop, pose: savedPose, saveAppearance } = useKuweAppearance();
  const [photoOpen, setPhotoOpen] = useState(false);
  const { hidden, formatAmount: formatMoney } = useAmountVisibility();
  const { fontScale } = useWindowDimensions();
  const money = useMemo(() => calculateCurrentMoney(accounts, transactions), [accounts, transactions]);
  const [kuweOpen, setKuweOpen] = useState(false);
  const pose = useHomeKuwePose(!hidden && !kuweOpen && !photoOpen, savedPose);
  const [selection, setSelection] = useState<HomeReportingSelection>('month');
  const [customMonth, setCustomMonth] = useState(currentDate.slice(0, 7));
  const [periodOpen, setPeriodOpen] = useState(false);
  const [monthOpen, setMonthOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState('');
  const now = useMemo(() => new Date(currentDate + 'T12:00:00+08:00'), [currentDate]);
  const range = useMemo(() => homeReportingPeriod(selection, customMonth, now), [selection, customMonth, now]);
  const records = useMemo(() => transactions.filter(row => row.transactionDate <= currentDate), [transactions, currentDate]);
  const report = useMemo(() => dashboardReport(records, range.period, range.month, range.anchor), [records, range]);
  const days = useMemo(() => dailyCashFlow(records, range.start, range.end).map(day => ({ ...day, label: day.date.slice(8), isToday: day.date === currentDate })), [records, range.start, range.end, currentDate]);
  const key = range.start + ':' + range.end;
  return <FinanceScreen title="Home" headerAccessory={<SettingsButton />}>
    <View style={{ gap: 0 }}>
      <ThemedText type="small" themeColor="textSecondary">{new Intl.DateTimeFormat('en-PH', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'Asia/Manila' }).format(now)}</ThemedText>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <ThemedText accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ flex: 1, minWidth: 0, fontSize: 20, lineHeight: 28, fontWeight: '600' }}>
          {dashboardGreeting('').slice(0, -1)}{displayName?.trim() ? <>{', '}<ThemedText style={{ fontSize: 20, lineHeight: 28, fontWeight: '700', color: theme.income }}>{displayName.trim()}</ThemedText></> : null}!
        </ThemedText>
        <AmountVisibilityButton />
      </View>
    </View>
    <UpdateNotice busy={busy} />
    <LinearGradient colors={[theme.incomeSurface, theme.background]} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={{ borderRadius: 24, alignItems: 'center', padding: 12, gap: 0 }}>
      <KuweEntrance>
        <KuwePhotoWallet compact expression={pose} photo={photo} crop={crop} hidden={hidden} onCustomize={() => setKuweOpen(true)} onPhotoPress={() => setPhotoOpen(true)} />
      </KuweEntrance>
      <Pressable accessibilityRole="button" accessibilityLabel="Customize Kuwe" onPress={() => setKuweOpen(true)} style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' }}><ThemedText type="smallBold" themeColor="accent">Customize Kuwe</ThemedText></Pressable>
    </LinearGradient>
    {photoOpen && photo ? <KuwePhotoViewer photo={photo} onClose={() => setPhotoOpen(false)} onReplace={(next, nextCrop) => {
      saveAppearance(color, next, nextCrop); void removeKuwePhoto(photo).catch(() => {}); showNotice('Photo updated.');
    }} onRemove={() => {
      saveAppearance(color, null); void removeKuwePhoto(photo).catch(() => {}); showNotice('Photo removed.');
    }} /> : null}
    <KuweCustomizer visible={kuweOpen} onClose={() => setKuweOpen(false)} onSaved={() => showNotice('Kuwe updated.')} />
        <View style={[styles.moneyCard, { backgroundColor: theme.backgroundElement }]}>
          {[{ label: 'Available to spend', value: money.availableMoney, primary: true }, { label: 'Total money', value: money.totalMoney, primary: false }].map((item, index) => <View key={item.label} style={{ flex: item.primary ? 1.15 : 1, minWidth: 0, gap: 8, paddingLeft: index ? 8 : 0, borderLeftWidth: index ? 1 : 0, borderColor: theme.border }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <ThemedText type="small" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ flexShrink: 1, fontSize: 12, lineHeight: 18, fontWeight: item.primary ? '600' : '400', color: item.primary ? theme.text : theme.textSecondary }}>{item.label}</ThemedText>

            </View>
            <ThemedText style={{ fontSize: item.primary ? (fontScale > 1.3 ? 22 : 26) : 20, lineHeight: 34, fontWeight: item.primary ? '700' : '500', color: item.primary ? theme.income : theme.text, fontVariant: ['tabular-nums'] }} adjustsFontSizeToFit minimumFontScale={0.65} numberOfLines={1}>{formatMoney(item.value)}</ThemedText>
          </View>)}
        </View>

        <View style={styles.quickActions}>
          {([
            { label: 'Add expense', icon: 'remove-circle-outline', color: theme.expense, background: theme.expenseSurface, route: { pathname: '/transaction', params: { type: 'EXPENSE' } } },
            { label: 'Add income', icon: 'add-circle-outline', color: theme.income, background: theme.incomeSurface, route: { pathname: '/transaction', params: { type: 'INCOME' } } },
            { label: 'Transfer', icon: 'swap-horizontal', color: theme.transfer, background: theme.transferSurface, route: '/transfer' },
          ] as const).map(item => <Pressable key={item.label} accessibilityRole="button" accessibilityLabel={item.label} disabled={busy} accessibilityState={{ disabled: busy }} onPress={() => router.push(item.route)} style={({ pressed }) => [styles.quickAction, { backgroundColor: item.background, opacity: pressed || busy ? 0.5 : 1 }]}>
            <Ionicons accessible={false} name={item.icon} size={28} color={item.color} />
            <ThemedText type="smallBold" style={{ color: item.color, textAlign: 'center', fontSize: 12 }}>{item.label}</ThemedText>
          </Pressable>)}
        </View>

    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <ThemedText type="small" themeColor="textSecondary" style={{ flex: 1 }}>{range.dates}</ThemedText>
        <Pressable accessibilityRole="button" accessibilityLabel="Choose Home period" onPress={() => setPeriodOpen(true)} style={{ minHeight: 44, padding: 8, borderRadius: 12, backgroundColor: theme.backgroundSelected, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <ThemedText type="smallBold">{range.label}</ThemedText><Ionicons name="chevron-down" size={14} color={theme.text} />
        </Pressable>
      </View>
      {selection === 'custom' ? <HomeMonthPicker fullWidth value={customMonth} open={monthOpen} onOpenChange={setMonthOpen} onChange={value => { setCustomMonth(value); setSelectedDate(''); }} /> : null}
    </View>
    <SelectionSheet visible={periodOpen} title="Home period" selected={selection} disabled={false} options={[{value:'week',label:'This week'},{value:'month',label:'This month'},{value:'custom',label:'Choose month'}]} onClose={() => setPeriodOpen(false)} onSelect={value => { setSelection(value as HomeReportingSelection); setSelectedDate(''); if(value === 'custom') setMonthOpen(true); }} />
    <DailySpendingChart key={'spending:' + key} days={days} today={currentDate} monthly={range.period === 'month'} label={range.label} summaryTotal={report.expenses} transactions={records} selectedDate={selectedDate} onSelectDate={date => setSelectedDate(value => value === date ? '' : date)} />
    <SpendingTrend key={'income:' + key} income days={days} period={range.period} label={range.label} summaryTotal={report.income} transactions={records} now={now} />
  </FinanceScreen>;
}

const styles = StyleSheet.create({
  moneyCard: { flexDirection: 'row', padding: 16, borderRadius: 20, gap: 8 },
  quickActions: { flexDirection: 'row', gap: 8 },
  quickAction: { flex: 1, minWidth: 0, minHeight: 88, borderRadius: 16, padding: 12, gap: 8, alignItems: 'center', justifyContent: 'center' },
});
