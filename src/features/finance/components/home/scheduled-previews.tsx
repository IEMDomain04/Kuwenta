import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { useAmountVisibility } from '@/hooks/amount-visibility';
import { useFinance } from '../../provider';
import { readableTransactionDate } from '../../domain/dates';
import { nextScheduledIncome, incomeTiming, upcomingPayments, paymentTiming } from '../../reporting/scheduled-previews';

export function NextIncomePreview({today}: {today:string}) {
  const {scheduledIncome}=useFinance();
  const theme=useTheme();
  const {formatAmount,conceal}=useAmountVisibility();
  const income=nextScheduledIncome(scheduledIncome);
  return <Pressable testID="next-income-preview" accessibilityRole="button" accessibilityLabel="View scheduled income" onPress={()=>router.push({pathname:'/(tabs)/plans',params:{section:'income'}})} style={({pressed})=>({padding:14,borderRadius:20,backgroundColor:theme.backgroundElement,gap:8,opacity:pressed?0.7:1})}>
    <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Ionicons accessible={false} name="cash-outline" size={18} color={theme.accent}/><ThemedText type="smallBold" style={{flex:1}}>Next income</ThemedText><Ionicons accessible={false} name="chevron-forward" size={16} color={theme.textSecondary}/></View>
    {income?<>
      <View style={{flexDirection:'row',alignItems:'center',gap:8}}><ThemedText type="smallBold" style={{flex:1,minWidth:0}}>{conceal(income.name)}</ThemedText><ThemedText type="smallBold" numberOfLines={1} adjustsFontSizeToFit style={{fontSize:20,lineHeight:26,flexShrink:1}}>{formatAmount(income.amount)}</ThemedText></View>
      <ThemedText type="small" themeColor="accent">{incomeTiming(income.nextDate,today)}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">{readableTransactionDate(income.nextDate)} | Expected, not yet added to your balance.</ThemedText>
    </>:<ThemedText type="small" themeColor="textSecondary">No active income schedules. Set one up in Plans.</ThemedText>}
  </Pressable>;
}

export function UpcomingPaymentsPreview({today}: {today:string}) {
  const {paymentsDue}=useFinance();
  const theme=useTheme();
  const {formatAmount,conceal}=useAmountVisibility();
  const payments=upcomingPayments(paymentsDue);
  return <View testID="upcoming-payments-preview" style={{padding:14,borderRadius:20,backgroundColor:theme.backgroundElement,gap:8}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Ionicons accessible={false} name="calendar-outline" size={18} color={theme.accent}/><ThemedText type="smallBold" style={{flex:1}}>Upcoming payments</ThemedText><Pressable accessibilityRole="button" accessibilityLabel="View all payments due" onPress={()=>router.push({pathname:'/(tabs)/plans',params:{section:'payments'}})} style={{minHeight:44,paddingHorizontal:6,justifyContent:'center'}}><ThemedText type="smallBold" themeColor="accent">View all</ThemedText></Pressable></View>
    {!payments.length?<ThemedText type="small" themeColor="textSecondary">No unpaid payments. Add a bill in Plans.</ThemedText>:payments.map((payment,index)=><Pressable key={payment.id} accessibilityRole="button" accessibilityLabel={conceal('Review payment '+payment.name)} accessibilityHint="Review the amount, date, and account before confirming payment" onPress={()=>router.push({pathname:'/payment-due',params:{id:payment.id,pay:'1'}})} style={({pressed})=>({minHeight:56,paddingVertical:8,gap:4,borderTopWidth:index?1:0,borderTopColor:theme.border,opacity:pressed?0.7:1})}>
      <View style={{flexDirection:'row',alignItems:'center',gap:8}}><ThemedText type="smallBold" style={{flex:1,minWidth:0}}>{conceal(payment.name)}</ThemedText><ThemedText type="smallBold" numberOfLines={1} adjustsFontSizeToFit style={{flexShrink:1}}>{formatAmount(payment.amount)}</ThemedText><Ionicons accessible={false} name="chevron-forward" size={14} color={theme.textSecondary}/></View>
      <ThemedText type="small" style={{color:payment.dueDate<today?theme.error:theme.textSecondary}}>{paymentTiming(payment.dueDate,today)} | {readableTransactionDate(payment.dueDate)}</ThemedText>
    </Pressable>)}
    {payments.length?<ThemedText type="small" themeColor="textSecondary">Expected amounts. Nothing is deducted until you confirm payment.</ThemedText>:null}
  </View>;
}
