import { HomeComingUp } from '../components/home/scheduled-previews';
import { groupExchangeTransactions } from '../domain/exchanges';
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
import { dashboardGreeting, dashboardReport } from '../reporting/dashboard';
import { FinanceScreen, TransactionRow } from '../components/shared/ui';
import { AmountVisibilityButton } from '../components/shared/amount-visibility-button';

export default function HomeScreen() {
  const { accounts, transactions, currentDate, busy, displayName, showNotice } = useFinance();
  const theme = useTheme();
  const { color, photo, crop, pose: savedPose, saveAppearance } = useKuweAppearance();
  const [photoOpen, setPhotoOpen] = useState(false);
  const { hidden, formatAmount: formatMoney, conceal } = useAmountVisibility();
  const { fontScale } = useWindowDimensions();
  const money = useMemo(() => calculateCurrentMoney(accounts, transactions), [accounts, transactions]);
  const [kuweOpen, setKuweOpen] = useState(false);
  const pose = useHomeKuwePose(!hidden && !kuweOpen && !photoOpen, savedPose);
  const now = useMemo(() => new Date(currentDate + 'T12:00:00+08:00'), [currentDate]);
  const records = useMemo(() => transactions.filter(row => row.transactionDate <= currentDate), [transactions, currentDate]);
  const report = useMemo(() => dashboardReport(records, 'month', currentDate.slice(0, 7), now), [records, currentDate, now]);
  const recent = useMemo(() => groupExchangeTransactions(records.filter(row => row.type !== 'EXTERNAL'), records)
    .sort((a,b) => b.transactionDate.localeCompare(a.transactionDate) || b.transactionTime.localeCompare(a.transactionTime) || b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id)).slice(0,3), [records]);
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
    <View style={styles.overview}>
        <View style={[styles.moneyCard, { backgroundColor: theme.backgroundElement }]}><View style={{flexDirection:'row',gap:8}}>
          {[{ label: 'Available to spend', value: money.availableMoney, primary: true }, { label: 'Total money', value: money.totalMoney, primary: false }].map((item, index) => <View key={item.label} style={{ flex: item.primary ? 1.15 : 1, minWidth: 0, gap: 4, paddingLeft: index ? 8 : 0, borderLeftWidth: index ? 1 : 0, borderColor: theme.border }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <ThemedText type="small" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ flexShrink: 1, fontSize: 12, lineHeight: 18, fontWeight: item.primary ? '600' : '400', color: item.primary ? theme.text : theme.textSecondary }}>{item.label}</ThemedText>

            </View>
            <ThemedText style={{ fontSize: item.primary ? (fontScale > 1.3 ? 24 : 28) : 20, lineHeight: 36, fontWeight: item.primary ? '700' : '500', color: item.primary ? theme.income : theme.text, fontVariant: ['tabular-nums'] }} adjustsFontSizeToFit minimumFontScale={0.65} numberOfLines={1}>{formatMoney(item.value)}</ThemedText>
          </View>)}</View>
          <ThemedText type="small" themeColor="textSecondary" style={styles.supportingText}>Budgets and upcoming payments are not deducted.</ThemedText>
        </View>

        <View style={styles.quickActions}>
          {([
            { label: 'Add expense', icon: 'remove-circle-outline', color: theme.expense, background: theme.expenseSurface, route: { pathname: '/transaction', params: { type: 'EXPENSE' } } },
            { label: 'Add income', icon: 'add-circle-outline', color: theme.income, background: theme.incomeSurface, route: { pathname: '/transaction', params: { type: 'INCOME' } } },
            { label: 'Transfer', icon: 'swap-horizontal', color: theme.transfer, background: theme.transferSurface, route: '/transfer' },
          ] as const).map(item => <Pressable key={item.label} accessibilityRole="button" accessibilityLabel={item.label} disabled={busy} accessibilityState={{ disabled: busy }} onPress={() => router.push(item.route)} style={({ pressed }) => [styles.quickAction, { backgroundColor: item.background, opacity: pressed || busy ? 0.5 : 1 }]}>
            <Ionicons accessible={false} name={item.icon} size={24} color={item.color} />
            <ThemedText type="smallBold" style={{ color: item.color, lineHeight: 18, textAlign: 'center', fontSize: 12 }}>{item.label}</ThemedText>
          </Pressable>)}
        </View>

    <HomeComingUp today={currentDate} />
    <View testID="home-month-summary" style={[styles.sectionCard, {backgroundColor:theme.backgroundElement}]}>
      <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
        <ThemedText type="smallBold" accessibilityRole="header" style={styles.sectionTitle}>This month</ThemedText>
        <Pressable accessibilityRole="button" accessibilityLabel="View dashboard" onPress={()=>router.push('/dashboards')} style={{minHeight:44,paddingHorizontal:8,justifyContent:'center'}}><ThemedText type="small" themeColor="accent">View more</ThemedText></Pressable>
      </View>
      <View style={{flexDirection:'row',gap:16}}>
        {[{label:'Income',amount:report.income,color:theme.income},{label:'Spending',amount:report.expenses,color:theme.expense}].map(item=><View key={item.label} style={{flex:1,minWidth:0,gap:4}}>
          <ThemedText type="small" themeColor="textSecondary">{item.label}</ThemedText>
          <ThemedText numberOfLines={1} adjustsFontSizeToFit style={{fontSize:22,lineHeight:28,fontWeight:'700',fontVariant:['tabular-nums'],color:item.color}}>{formatMoney(item.amount)}</ThemedText>
        </View>)}
      </View>
    </View>
    <View testID="home-recent-activity" style={[styles.sectionCard, {backgroundColor:theme.backgroundElement}]}>
      <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
        <ThemedText type="smallBold" accessibilityRole="header" style={styles.sectionTitle}>Recent activity</ThemedText>
        <Pressable accessibilityRole="button" accessibilityLabel="View all transactions" onPress={()=>router.push('/transactions')} style={{minHeight:44,paddingHorizontal:8,justifyContent:'center'}}><ThemedText type="small" themeColor="accent">View all</ThemedText></Pressable>
      </View>
      {recent.length ? <View style={styles.activityList}>{recent.map((transaction, index)=><View key={transaction.id} style={{borderTopWidth:index ? 1 : 0,borderTopColor:theme.border}}><TransactionRow transaction={transaction} showDate disabled={busy}
        accountName={accounts.find(row=>row.id===transaction.accountId)?.name ?? 'Unknown account'} destinationName={accounts.find(row=>row.id===transaction.destinationAccountId)?.name}
        formatAmount={formatMoney} conceal={conceal}
        onEdit={()=>router.push({pathname:transaction.type==='ADJUSTMENT'?'/account':'/transaction',params:{id:transaction.type==='ADJUSTMENT'?transaction.accountId:transaction.id}})} /></View>)}</View>
        : <ThemedText type="small" themeColor="textSecondary">No activity yet. Add your first income or expense.</ThemedText>}
    </View>
    </View>
  </FinanceScreen>;
}

const styles = StyleSheet.create({
  overview: { gap: 8 },
  moneyCard: { padding: 16, borderRadius: 20, gap: 8 },
  sectionCard: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16, borderRadius: 20, gap: 4 },
  sectionTitle: { flex: 1, fontSize: 14, lineHeight: 20 },
  supportingText: { fontSize: 11, lineHeight: 16 },
  activityList: { marginHorizontal: -16 },
  quickActions: { flexDirection: 'row', gap: 8 },
  quickAction: { flex: 1, minWidth: 0, minHeight: 72, borderRadius: 16, padding: 8, gap: 4, alignItems: 'center', justifyContent: 'center' },
});
