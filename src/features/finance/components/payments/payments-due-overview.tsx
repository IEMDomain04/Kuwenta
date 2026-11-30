import { useState } from 'react';
import { View, Pressable } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { ThemedText } from '@/components/themed-text';
import { useAmountVisibility } from '@/hooks/amount-visibility';
import { useTheme } from '@/hooks/use-theme';
import { useFinance } from '../../provider';
import { readableTransactionDate } from '../../domain/dates';
import { paymentStatus } from '../../domain/payments-due';
import { ActionButton } from '../shared/ui';

export function PaymentsDueOverview() {
  const {paymentsDue,accounts,busy,currentDate}=useFinance();
  const theme=useTheme();
  const {formatAmount}=useAmountVisibility();
  const [showCompleted,setShowCompleted]=useState(false);
  const rows=[...paymentsDue].filter(row=>showCompleted||!row.completed).sort((a,b)=>Number(!!a.completed)-Number(!!b.completed)||a.dueDate.localeCompare(b.dueDate));
  return <View style={{padding:16,gap:8,borderRadius:18,backgroundColor:theme.backgroundElement}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Ionicons name="calendar-outline" size={18} color={theme.paymentsDue}/><ThemedText type="smallBold" style={{flex:1}}>Payments due</ThemedText><ActionButton compact label="Add" disabled={busy} onPress={()=>router.push('/payment-due')}/></View>
    <ThemedText type="small" themeColor="textSecondary">Expected payments. Nothing is deducted until you confirm payment. Record debt repayments in Debts.</ThemedText>
    {!rows.length?<ThemedText type="small" themeColor="textSecondary">No upcoming payments. Add a bill or another planned expense.</ThemedText>:null}
    {rows.map(payment=>{
      const account=accounts.find(row=>row.id===payment.accountId);
      const status=paymentStatus(payment,currentDate);
      return <View key={payment.id} style={{padding:8,gap:8,borderRadius:12,backgroundColor:theme.background}}>
        <Pressable accessibilityRole="button" accessibilityLabel={'Edit payment '+payment.name} disabled={busy} onPress={()=>router.push({pathname:'/payment-due',params:{id:payment.id}})} style={{minHeight:48,flexDirection:'row',alignItems:'center',gap:8}}>
          <View style={{flex:1,gap:4}}><ThemedText type="smallBold">{payment.name}</ThemedText><ThemedText type="small" style={{color:status==='Overdue'?theme.error:payment.completed?theme.textSecondary:theme.paymentsDue}}>{status} | Due {readableTransactionDate(payment.dueDate)}</ThemedText><ThemedText type="small" themeColor="textSecondary">{payment.frequency==='monthly'?'Monthly':'One-time'} | {account?.name??'Choose an account'}</ThemedText></View>
          <View style={{alignItems:'flex-end',gap:2}}><ThemedText type="small" themeColor="textSecondary">Expected</ThemedText><ThemedText type="smallBold" style={{color:payment.completed?theme.textSecondary:status==='Overdue'?theme.error:theme.paymentsDue}}>{formatAmount(payment.amount)}</ThemedText></View><Ionicons name="chevron-forward" size={16} color={theme.textSecondary}/>
        </Pressable>
        {!payment.completed?<ActionButton compact primary icon="checkmark-circle-outline" label="Mark paid" disabled={busy} onPress={()=>router.push({pathname:'/payment-due',params:{id:payment.id,pay:'1'}})}/>:null}
        {(!account||account.archived)&&!payment.completed?<ThemedText type="small" themeColor="textSecondary">Choose an active account when recording payment.</ThemedText>:null}
      </View>;
    })}
    {paymentsDue.some(row=>row.completed)?<ActionButton compact label={showCompleted?'Hide completed payments':'Show completed payments'} onPress={()=>setShowCompleted(!showCompleted)}/>:null}
  </View>;
}
