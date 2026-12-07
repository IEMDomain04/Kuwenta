import { offerScheduleReminders } from '../integrations/notifications';
import { ReminderSettingsLink } from '../components/notification-settings';
import { useRef, useState } from 'react';
import { View, TextInput, Pressable, KeyboardAvoidingView, Platform } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { useFinance } from '../provider';
import { CATEGORIES } from '../domain/types';
import { firstPayday, validateScheduledIncome } from '../domain/scheduled-income';
import { philippineDateTime, readableTransactionDate } from '../domain/dates';
import { moneyInput, parseMoney } from '../domain/money';
import { formatEditableMoney } from '../domain/inputs';
import { FinanceScreen, ActionButton, IconButton } from '../components/shared/ui';
import { MoneyField } from '../components/shared/money-field';
import { FieldError } from '../components/shared/field-error';
import { SelectionSheet } from '../components/shared/selection-sheet';
import { useConfirmation } from '../components/shared/confirmation';
import { TransactionDateTime } from '../components/transactions/transaction-date-time';

export default function ScheduledIncomeScreen() {
  const params=useLocalSearchParams<{id?:string;receive?:string}>();
  const finance=useFinance(), theme=useTheme(), confirmation=useConfirmation();
  const original=finance.scheduledIncome.find(row=>row.id===params.id);
  const receiving=params.receive==='1';
  const today=philippineDateTime();
  const [name,setName]=useState(original?.name ?? '');
  const [amount,setAmount]=useState(original ? formatEditableMoney(moneyInput(original.amount))! : '');
  const [category,setCategory]=useState(original?.category ?? 'Salary');
  const [accountId,setAccountId]=useState(original?.accountId ?? finance.accounts.find(row=>!row.archived)?.id ?? '');
  const [day,setDay]=useState(original?.dayOfMonth ?? Number(today.transactionDate.slice(8)));
  const [date,setDate]=useState(today.transactionDate), [time,setTime]=useState(today.transactionTime);
  const [picker,setPicker]=useState<'account'|'category'|'day'|null>(null);
  const [errors,setErrors]=useState<Record<string,string>>({});
  const [working,setWorking]=useState(false);
  const [rejected,setRejected]=useState(false);
  const pending=useRef(false), submission=useRef<string|undefined>(undefined);
  const locked=finance.busy||working;
  const active=finance.accounts.filter(row=>!row.archived);
  const nextDate=original && day===original.dayOfMonth ? original.nextDate : firstPayday(today.transactionDate,day);
  function leave(){if(router.canGoBack())router.back();else router.replace({pathname:'/(tabs)/plans',params:{section:'income'}});}
  function error(cause:unknown){finance.showNotice(cause instanceof Error?cause.message:'Could not save. Your entries are still here.',true);}
  async function save(){
    if(pending.current||locked||rejected) return;
    const fields:Record<string,string>={};
    let cents=0;
    try{cents=parseMoney(amount.replace(/,/g,''));}catch{fields.amount='Enter an amount greater than zero, with up to two decimal places.';}
    if(!receiving&&!name.trim()) fields.name='Enter an income name.';
    if(!active.some(row=>row.id===accountId)) fields.account='Choose an active receiving account.';
    setErrors(fields);if(Object.keys(fields).length)return;
    pending.current=true;setWorking(true);
    try{
      if(receiving){
        if(!original)throw new Error('This income schedule no longer exists.');
        await finance.receiveScheduledIncome(original.id,original.nextDate,{amount:cents,accountId,date,time});
      }else{
        const schedule={id:original?.id ?? (submission.current ??= await finance.newSubmissionId()),name:name.trim(),amount:cents,category,accountId,dayOfMonth:day,nextDate,paused:original?.paused ?? false};
        validateScheduledIncome(schedule);await finance.saveIncomeSchedule(schedule,!original);
      }
      if (!original && !receiving) { await offerScheduleReminders(confirmation, leave, message => finance.showNotice(message, true), { budgets: finance.budgets, transactions: finance.transactions }); } else leave();
    }catch(cause){error(cause);}finally{pending.current=false;setWorking(false);}
  }
  function skip(){
    if(!original||locked||pending.current)return;
    confirmation.alert('Skip this payday?', 'No income will be recorded. The schedule moves to the next month.',[
      {text:'Cancel',style:'cancel'}, {text:'Skip',onPress:()=>{pending.current=true;setWorking(true);void finance.receiveScheduledIncome(original.id,original.nextDate).then(leave).catch(error).finally(()=>{pending.current=false;setWorking(false);});}},
    ],{rows:[{label:'Expected payday',value:readableTransactionDate(original.nextDate)}]});
  }
  function remove(){
    if(!original||locked||pending.current)return;
    confirmation.alert('Delete income schedule?', 'This removes future expectations. Income already recorded stays in your history.',[
      {text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>{pending.current=true;setWorking(true);void finance.removeIncomeSchedule(original.id).then(leave).catch(error).finally(()=>{pending.current=false;setWorking(false);});}},
    ],{rows:[{label:'Schedule',value:original.name}]});
  }
  const inputStyle={ backgroundColor: theme.backgroundInput,borderWidth:1,borderColor:theme.controlBorder,borderRadius:12,padding:12,minHeight:48,color:theme.text};
  function selector(label:string,value:string,kind:'account'|'category'|'day'){
    return <View style={{gap:4}}><ThemedText type="smallBold">{label}</ThemedText><Pressable accessibilityRole="button" accessibilityLabel={label+', '+value} disabled={locked} onPress={()=>setPicker(kind)} style={{...inputStyle,flexDirection:'row',alignItems:'center',gap:8}}><ThemedText type="small" style={{flex:1}}>{value}</ThemedText><Ionicons name="chevron-down" size={16} color={theme.textSecondary}/></Pressable>{kind==='account'?<FieldError message={errors.account}/>:null}</View>;
  }
  if(params.id&&!original)return <FinanceScreen title="Scheduled income" tabScreen={false}><ThemedText>This income schedule no longer exists.</ThemedText></FinanceScreen>;
  return <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':'height'}><FinanceScreen title={receiving?'Record income received':original?'Edit income schedule':'Schedule income'} tabScreen={false} headerAccessory={original&&!receiving?<IconButton label="Delete income schedule" icon="trash-outline" destructive disabled={locked} onPress={remove}/>:undefined}>
    <ThemedText type="small" themeColor="textSecondary">{receiving?'Confirm only money you actually received. You can adjust the amount or account.':'Plan monthly income. Your balance changes only after you confirm receiving it.'}</ThemedText>
    {receiving?<ThemedText type="smallBold">{original?.name} | Expected {original?readableTransactionDate(original.nextDate):''}</ThemedText>:<View style={{gap:4}}><ThemedText type="smallBold">Income name</ThemedText><TextInput accessibilityLabel="Income name" value={name} onChangeText={setName} maxLength={100} editable={!locked} placeholder="Monthly salary" placeholderTextColor={theme.textSecondary} style={{...inputStyle,borderColor:errors.name?theme.error:theme.controlBorder}} selectionColor={theme.accent} cursorColor={theme.accent} underlineColorAndroid="transparent"/><FieldError message={errors.name}/></View>}
    <View style={{gap:4}}><ThemedText type="smallBold">{receiving?'Amount received (PHP)':'Expected amount (PHP)'}</ThemedText><MoneyField accessibilityLabel={receiving?'Amount received':'Expected amount'} value={amount} onValueChange={value=>{setAmount(value);setRejected(false);setErrors(current=>({...current,amount:''}));}} onRejected={()=>{setRejected(true);setErrors(current=>({...current,amount:'Use up to two decimal places.'}));}} editable={!locked} style={{...inputStyle,color:theme.expectedIncome,borderColor:errors.amount?theme.error:theme.controlBorder}}/><FieldError message={errors.amount}/></View>
    {!receiving?selector('Income category',category,'category'):null}
    {selector('Receiving account',finance.accounts.find(row=>row.id===accountId)?.name ?? 'Choose an account','account')}
    {!receiving?<>{selector('Monthly payday','Day '+day,'day')}<ThemedText type="small" themeColor="textSecondary">Next expected: {readableTransactionDate(nextDate)}. For shorter months, payday falls on the last day.</ThemedText></>:<TransactionDateTime dateLabel="When did you receive it?" date={date} time={time} disabled={locked} onDateChange={setDate} onTimeChange={setTime}/>}
    <ActionButton primary disabled={locked || (receiving && !!original && (original.paused||original.nextDate>today.transactionDate))} label={receiving?'Confirm received':'Save schedule'} onPress={()=>{void save();}}/>
    {receiving?<ActionButton bordered icon="play-skip-forward-outline" disabled={locked} label="Skip this payday" onPress={skip}/>:null}
    <ReminderSettingsLink />
    <ActionButton disabled={locked} secondary label="Cancel" onPress={leave}/>
    <SelectionSheet visible={picker!==null} title={picker==='account'?'Receiving account':picker==='category'?'Income category':'Monthly payday'} disabled={locked} selected={picker==='account'?accountId:picker==='category'?category:String(day)} options={picker==='account'?active.map(row=>({value:row.id,label:row.name})):picker==='category'?CATEGORIES.INCOME.map(value=>({value,label:value})):Array.from({length:31},(_,i)=>({value:String(i+1),label:'Day '+(i+1)}))} onSelect={value=>{if(picker==='account')setAccountId(value);else if(picker==='category')setCategory(value);else setDay(Number(value));}} onClose={()=>setPicker(null)}/>
  </FinanceScreen></KeyboardAvoidingView>;
}
