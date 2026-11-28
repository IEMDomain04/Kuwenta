import { View, Pressable } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { ThemedText } from '@/components/themed-text';
import { useAmountVisibility } from '@/hooks/amount-visibility';
import { useTheme } from '@/hooks/use-theme';
import { useFinance } from '../../provider';
import { debtSummary } from '../../reporting/debt-summary';
export function DebtSummary({today}: {today:string}) {
  const {debts,debtPayments,debtAdditions}=useFinance();
  const {formatAmount}=useAmountVisibility();
  const theme=useTheme();
  const rows=debtSummary(debts,debtPayments,debtAdditions,today);
  return <Pressable accessibilityRole="button" accessibilityLabel="View current debts" onPress={()=>router.push({pathname:'/(tabs)/plans',params:{section:'debts'}})} style={({pressed})=>({padding:14,borderRadius:20,backgroundColor:theme.backgroundElement,gap:10,opacity:pressed?0.7:1})}>
    <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Ionicons name="people-outline" size={18} color={theme.accent}/><ThemedText type="smallBold" style={{flex:1}}>Current debts</ThemedText><Ionicons name="chevron-forward" size={16} color={theme.textSecondary}/></View>
    <ThemedText type="small" themeColor="textSecondary">Money owed to you and money you still need to repay.</ThemedText>
    <View style={{flexDirection:'row',gap:14}}>{rows.map(row=><View key={row.kind} style={{flex:1,minWidth:0,gap:5}}>
      <ThemedText type="small" themeColor="textSecondary">{row.kind==='owed'?'Owed to me':'I owe'}</ThemedText>
      <ThemedText type="smallBold" numberOfLines={1} adjustsFontSizeToFit style={{fontSize:20,lineHeight:26}}>{formatAmount(row.remaining)}</ThemedText>
      <View accessible={false} style={{height:5,borderRadius:3,backgroundColor:theme.backgroundSelected,overflow:'hidden'}}><View style={{height:5,width:(row.total ? row.paid/row.total*100 : 0)+'%' as `${number}%`,backgroundColor:row.kind==='owed'?theme.income:theme.expense}}/></View>
      <ThemedText type="small" themeColor="textSecondary">{formatAmount(row.paid)} {row.kind==='owed'?'received back':'repaid'} of {formatAmount(row.total)}</ThemedText>
    </View>)}</View>
    <ThemedText type="small" themeColor="textSecondary">Money owed to you is not available until received.</ThemedText>
  </Pressable>;
}
