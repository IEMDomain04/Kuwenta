import { offerScheduleReminders } from '../integrations/notifications';
import { ReminderSettingsLink } from '../components/notification-settings';
import { useRef, useState } from 'react';
import { View, TextInput, Pressable, KeyboardAvoidingView, Platform } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { useFinance } from '../provider';
import { PAYMENT_CATEGORIES, validatePaymentDue, type PaymentDue } from '../domain/payments-due';
import { philippineDateTime, readableTransactionDate } from '../domain/dates';
import { moneyInput, parseMoney } from '../domain/money';
import { formatEditableMoney } from '../domain/inputs';
import { FinanceScreen, ActionButton, IconButton } from '../components/shared/ui';
import { MoneyField } from '../components/shared/money-field';
import { FieldError } from '../components/shared/field-error';
import { SelectionSheet } from '../components/shared/selection-sheet';
import { useConfirmation } from '../components/shared/confirmation';
import { TransactionDateTime } from '../components/transactions/transaction-date-time';

export default function PaymentDueScreen() {
  const params=useLocalSearchParams<{id?:string;pay?:string}>();
  const finance=useFinance(), theme=useTheme(), confirmation=useConfirmation();
  const original=finance.paymentsDue.find(row=>row.id===params.id);
  const paying=params.pay==='1';
  const today=philippineDateTime();
  const [name,setName]=useState(original?.name ?? '');
  const [amount,setAmount]=useState(original ? formatEditableMoney(moneyInput(original.amount))! : '');
  const [category,setCategory]=useState(original?.category ?? 'Bills');
  const [accountId,setAccountId]=useState(original?.accountId ?? finance.accounts.find(row=>!row.archived)?.id ?? '');
  const [dueDate,setDueDate]=useState(original?.dueDate ?? today.transactionDate);
  const [frequency,setFrequency]=useState<PaymentDue['frequency']>(original?.frequency ?? 'once');
  const day=original && dueDate===original.dueDate ? original.dayOfMonth : Number(dueDate.slice(8));
  const [date,setDate]=useState(today.transactionDate), [time,setTime]=useState(today.transactionTime);
  const [picker,setPicker]=useState<'account'|'category'|'frequency'|null>(null);
  const [errors,setErrors]=useState<Record<string,string>>({});
  const [working,setWorking]=useState(false);
  const [rejected,setRejected]=useState(false);
  const pending=useRef(false), submission=useRef<string|undefined>(undefined);
  const locked=finance.busy||working;
  const active=finance.accounts.filter(row=>!row.archived);
  function leave(){if(router.canGoBack())router.back();else router.replace({pathname:'/(tabs)/plans',params:{section:'payments'}});}
  function error(cause:unknown){finance.showNotice(cause instanceof Error?cause.message:'Could not save. Your entries are still here.',true);}
  async function save(){
    if(pending.current||locked||rejected) return;
    const fields:Record<string,string>={};
    let cents=0;
    try{cents=parseMoney(amount.replace(/,/g,''));}catch{fields.amount='Enter an amount greater than zero, with up to two decimal places.';}
    if(!paying&&!name.trim()) fields.name='Enter a payment name.';
    if(!active.some(row=>row.id===accountId)) fields.account='Choose an active paying account.';
    setErrors(fields);if(Object.keys(fields).length)return;
    pending.current=true;setWorking(true);
    try{
      if(paying){
        if(!original)throw new Error('This payment plan no longer exists.');
        await finance.payPlannedPayment(original.id,original.dueDate,{amount:cents,accountId,date,time});
      }else{
        const payment:PaymentDue={id:original?.id ?? (submission.current ??= await finance.newSubmissionId()),name:name.trim(),amount:cents,category,accountId,dayOfMonth:day,dueDate,frequency,...(original?.completed?{completed:original.completed}:{})};
        validatePaymentDue(payment);await finance.savePaymentPlan(payment,!original);
      }
      if (!original && !paying) { await offerScheduleReminders(confirmation, leave, message => finance.showNotice(message, true), { budgets: finance.budgets, transactions: finance.transactions }); } else leave();
    }catch(cause){error(cause);}finally{pending.current=false;setWorking(false);}
  }
  function skip(){
    if(!original||locked||pending.current)return;
    confirmation.alert('Skip this payment?', original.frequency==='monthly'?'No expense will be recorded. The next due date moves to the following month.':'No expense will be recorded. This one-time payment will be marked skipped.',[
      {text:'Cancel',style:'cancel'}, {text:'Skip',onPress:()=>{pending.current=true;setWorking(true);void finance.payPlannedPayment(original.id,original.dueDate).then(leave).catch(error).finally(()=>{pending.current=false;setWorking(false);});}},
    ],{rows:[{label:'Due date',value:readableTransactionDate(original.dueDate)}]});
  }
  function remove(){
    if(!original||locked||pending.current)return;
    confirmation.alert('Delete payment plan?', 'This removes the planned payment. Expenses already recorded stay in your history.',[
      {text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>{pending.current=true;setWorking(true);void finance.removePaymentPlan(original.id).then(leave).catch(error).finally(()=>{pending.current=false;setWorking(false);});}},
    ],{rows:[{label:'Payment',value:original.name}]});
  }
  const inputStyle={ backgroundColor: theme.backgroundInput,borderWidth:1,borderColor:theme.controlBorder,borderRadius:12,padding:12,minHeight:48,color:theme.text};
  function selector(label:string,value:string,kind:'account'|'category'|'frequency'){
    return <View style={{gap:4}}><ThemedText type="smallBold">{label}</ThemedText><Pressable accessibilityRole="button" accessibilityLabel={label+', '+value} disabled={locked} onPress={()=>setPicker(kind)} style={{...inputStyle,flexDirection:'row',alignItems:'center',gap:8}}><ThemedText type="small" style={{flex:1}}>{value}</ThemedText><Ionicons name="chevron-down" size={16} color={theme.textSecondary}/></Pressable>{kind==='account'?<FieldError message={errors.account}/>:null}</View>;
  }
  if(params.id&&!original)return <FinanceScreen title="Payments due" tabScreen={false}><ThemedText>This payment plan no longer exists.</ThemedText></FinanceScreen>;
  return <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':'height'}><FinanceScreen title={paying?'Record payment':original?'Edit payment plan':'Plan a payment'} tabScreen={false} headerAccessory={original&&!paying?<IconButton label="Delete payment plan" icon="trash-outline" destructive disabled={locked} onPress={remove}/>:undefined}>
    <ThemedText type="small" themeColor="textSecondary">{paying?'Confirm only money you actually paid. You can adjust the amount, date, or account.':'Plan a bill or other expense. Your balance changes only after payment is confirmed. Use Debts for debt repayments.'}</ThemedText>
    {paying?<ThemedText type="smallBold">{original?.name} | Due {original?readableTransactionDate(original.dueDate):''}</ThemedText>:<View style={{gap:4}}><ThemedText type="smallBold">Payment name</ThemedText><TextInput accessibilityLabel="Payment name" value={name} onChangeText={setName} maxLength={100} editable={!locked} placeholder="Internet bill" placeholderTextColor={theme.textSecondary} style={{...inputStyle,borderColor:errors.name?theme.error:theme.controlBorder}} selectionColor={theme.accent} cursorColor={theme.accent} underlineColorAndroid="transparent"/><FieldError message={errors.name}/></View>}
    <View style={{gap:4}}><ThemedText type="smallBold">{paying?'Amount paid (PHP)':'Expected amount (PHP)'}</ThemedText><MoneyField accessibilityLabel={paying?'Amount paid':'Expected amount'} value={amount} onValueChange={value=>{setAmount(value);setRejected(false);setErrors(current=>({...current,amount:''}));}} onRejected={()=>{setRejected(true);setErrors(current=>({...current,amount:'Use up to two decimal places.'}));}} editable={!locked} style={{...inputStyle,color:theme.paymentsDue,borderColor:errors.amount?theme.error:theme.controlBorder}}/><FieldError message={errors.amount}/></View>
    {!paying?selector('Expense category',category,'category'):null}
    {selector('Paying account',finance.accounts.find(row=>row.id===accountId)?.name ?? 'Choose an account','account')}
    {!paying?<>
      <TransactionDateTime dateOnly dateLabel="Due date" date={dueDate} time="12:00:00" disabled={locked} onDateChange={setDueDate} onTimeChange={()=>{}}/>
      {selector('Repeat',frequency==='monthly'?'Monthly':'One-time','frequency')}
      {frequency==='monthly'?<ThemedText type="small" themeColor="textSecondary">Repeats on day {day}. Shorter months use the last day.</ThemedText>:null}
      {original?<ThemedText type="small" themeColor="textSecondary">Editing this plan does not change expenses already recorded.</ThemedText>:null}
    </>:<TransactionDateTime dateLabel="When did you pay?" date={date} time={time} disabled={locked} onDateChange={setDate} onTimeChange={setTime}/>}

    <ActionButton primary disabled={locked || (paying && !!original && !!original.completed)} label={paying?'Confirm paid':'Save payment'} onPress={()=>{void save();}}/>
    {paying?<ActionButton bordered icon="play-skip-forward-outline" disabled={locked} label="Skip this payment" onPress={skip}/>:null}
    <ReminderSettingsLink />
    <ActionButton disabled={locked} secondary label="Cancel" onPress={leave}/>
    <SelectionSheet visible={picker!==null} title={picker==='account'?'Paying account':picker==='category'?'Expense category':'Repeat'} disabled={locked} selected={picker==='account'?accountId:picker==='category'?category:frequency} options={picker==='account'?active.map(row=>({value:row.id,label:row.name})):picker==='category'?PAYMENT_CATEGORIES.map(value=>({value,label:value})):[{value:'once',label:'One-time'},{value:'monthly',label:'Monthly'}]} onSelect={value=>{if(picker==='account')setAccountId(value);else if(picker==='category')setCategory(value);else setFrequency(value as PaymentDue['frequency']);}} onClose={()=>setPicker(null)}/>

  </FinanceScreen></KeyboardAvoidingView>;
}
