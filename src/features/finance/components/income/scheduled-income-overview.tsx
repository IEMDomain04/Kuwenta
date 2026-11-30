import { useRef } from 'react';
import { View, Pressable } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { ThemedText } from '@/components/themed-text';
import { useAmountVisibility } from '@/hooks/amount-visibility';
import { useTheme } from '@/hooks/use-theme';
import { useFinance } from '../../provider';
import { readableTransactionDate } from '../../domain/dates';
import { ActionButton } from '../shared/ui';
import type { ScheduledIncome } from '../../domain/scheduled-income';
export function ScheduledIncomeOverview() {
  const {scheduledIncome,accounts,busy,currentDate,saveIncomeSchedule,showNotice}=useFinance();
  const theme=useTheme();
  const {formatAmount}=useAmountVisibility();
  const pending=useRef(false);
  async function toggle(schedule:ScheduledIncome) {
    if(busy || pending.current) return;
    pending.current=true;
    try { await saveIncomeSchedule({...schedule,paused:!schedule.paused},false); }
    catch(cause) {showNotice(cause instanceof Error?cause.message:'Could not update the schedule.',true);}
    finally {pending.current=false;}
  }
  return <View style={{padding:16,gap:8,borderRadius:18,backgroundColor:theme.backgroundElement}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Ionicons name="calendar-outline" size={18} color={theme.expectedIncome}/><ThemedText type="smallBold" style={{flex:1}}>Scheduled income</ThemedText><ActionButton compact label="Add" disabled={busy} onPress={()=>router.push('/scheduled-income')}/></View>
    <ThemedText type="small" themeColor="textSecondary">Expected money. Confirm receipt before it is added to your balance.</ThemedText>
    {!scheduledIncome.length ? <ThemedText type="small" themeColor="textSecondary">Add monthly salary, allowance, or other regular income.</ThemedText> : null}
    {[...scheduledIncome].sort((a,b)=>Number(a.paused)-Number(b.paused)||a.nextDate.localeCompare(b.nextDate)).map(schedule=>{
      const account=accounts.find(row=>row.id===schedule.accountId);
      const due=!schedule.paused && schedule.nextDate<=currentDate;
      return <View key={schedule.id} style={{padding:8,gap:8,borderRadius:12,backgroundColor:theme.background}}>
        <Pressable accessibilityRole="button" accessibilityLabel={'Edit income schedule '+schedule.name} disabled={busy} onPress={()=>router.push({pathname:'/scheduled-income',params:{id:schedule.id}})} style={{minHeight:48,flexDirection:'row',alignItems:'center',gap:8}}>
          <View style={{flex:1,gap:4}}><ThemedText type="smallBold">{schedule.name}</ThemedText><ThemedText type="small" themeColor="textSecondary">{schedule.paused?'Paused': 'Expected '+readableTransactionDate(schedule.nextDate)} | {account?.name ?? 'Choose an account'}</ThemedText></View>
          <ThemedText type="smallBold" themeColor="expectedIncome">{formatAmount(schedule.amount)}</ThemedText><Ionicons name="chevron-forward" size={16} color={theme.textSecondary}/>
        </Pressable>
        {due ? <ActionButton compact primary icon="arrow-down-outline" label="Did you receive this income?" disabled={busy} onPress={()=>router.push({pathname:'/scheduled-income',params:{id:schedule.id,receive:'1'}})}/> : null}
        <ActionButton compact icon={schedule.paused?'play-outline':'pause-outline'} label={schedule.paused?'Resume schedule':'Pause schedule'} disabled={busy || !account || account.archived} onPress={()=>{void toggle(schedule);}}/>
        {!account || account.archived ? <ThemedText type="small" themeColor="textSecondary">Edit this schedule to choose an active receiving account.</ThemedText> : null}
      </View>;
    })}
  </View>;
}
