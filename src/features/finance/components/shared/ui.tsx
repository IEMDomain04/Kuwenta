import { ScreenLayout } from './screen-layout';
import { exchangeLabel, exchangeSummary } from '../../domain/exchanges';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { router } from 'expo-router';
import { CategoryIcon } from './category-visual';
import { formatTransactionDateTime } from '../../domain/dates';
import { useState } from 'react';
import type { ComponentProps, ReactNode, Ref } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatMoney } from '../../domain/money';
import type { Transaction } from '../../domain/types';

export function FinanceScreen({ title, titleSingleLine = false, children, scroll = true, scrollEnabled = true, tabScreen = true, headerAccessory, headerLeading, floatingAction, centeredTitle = false, scrollRef, onContentSizeChange }: { scrollRef?: Ref<ScrollView>; onContentSizeChange?: (width: number, height: number) => void; title?: string; titleSingleLine?: boolean; children: ReactNode; scroll?: boolean; scrollEnabled?: boolean; tabScreen?: boolean; headerAccessory?: ReactNode; headerLeading?: ReactNode; floatingAction?: ReactNode; centeredTitle?: boolean }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const content = <>{title || headerAccessory || headerLeading || !tabScreen ? <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: headerAccessory ? 'nowrap' : 'wrap', gap: 8, ...(centeredTitle ? { justifyContent: 'center' } : {}) }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1, minWidth: 0, ...(headerAccessory ? { flex: 1 } : {}) }}>{headerLeading ?? (!tabScreen ? <BackButton /> : null)}{title ? <ThemedText type="subtitle" numberOfLines={titleSingleLine ? 1 : undefined} adjustsFontSizeToFit={titleSingleLine} minimumFontScale={0.75} style={!tabScreen || centeredTitle || titleSingleLine ? { fontSize: 20, lineHeight: 28, flexShrink: 1 } : undefined} accessibilityRole="header">{title}</ThemedText> : null}</View>{headerAccessory ? <View style={{ flexShrink: 0 }}>{headerAccessory}</View> : null}</View> : null}{children}</>;
  return <SafeAreaView edges={tabScreen ? ['top', 'left', 'right'] : ['top', 'bottom', 'left', 'right']} style={[styles.safe, { backgroundColor: theme.background }]}>
    <ScreenLayout animate={tabScreen}>
    {scroll ? <ScrollView ref={scrollRef} onContentSizeChange={onContentSizeChange} scrollEnabled={scrollEnabled} style={{ flex: 1 }} bounces={false} overScrollMode="never" keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, !!floatingAction && { paddingBottom: 90 }, !tabScreen && { paddingBottom: 32 }]}>{content}</ScrollView>
      : <ThemedView style={[styles.content, styles.fill, !tabScreen && { paddingBottom: 16 }]}>{content}</ThemedView>}
    {floatingAction && <View style={{ position: 'absolute', right: Math.max(insets.right, 16), bottom: tabScreen ? 16 : Math.max(insets.bottom, 16) }}>{floatingAction}</View>}
    </ScreenLayout>
  </SafeAreaView>;
}
export function ActionButton({ label, onPress, disabled = false, selected, primary = false, secondary = true, destructive = false, link = false, compact = false, soft = false, bordered = false, icon }: { bordered?: boolean; icon?: ComponentProps<typeof Ionicons>['name']; label: string; onPress: () => void; disabled?: boolean; selected?: boolean; primary?: boolean; secondary?: boolean; destructive?: boolean; link?: boolean; compact?: boolean; soft?: boolean }) {
  const theme = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.button, pressed && !primary && { opacity: 0.7 }]}>
    {({ pressed }) => <View style={{ alignSelf: 'stretch', minHeight: compact ? 36 : 40, paddingVertical: compact ? Spacing.one : Spacing.two, paddingHorizontal: link ? Spacing.two : compact ? 12 : Spacing.three, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: link ? 'transparent' : disabled ? theme.disabledBackground : destructive ? theme.error : primary ? pressed ? theme.accentPressed : theme.accent : selected ? theme.backgroundSelected : soft ? theme.incomeSurface : bordered ? theme.background : secondary ? theme.secondaryBackground : theme.background, borderWidth: bordered && !link ? 1 : 0, borderColor: theme.controlBorder }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.two, maxWidth: '100%' }}>
        {(selected || icon) ? <Ionicons accessible={false} name={selected ? 'checkmark' : icon!} size={16} color={disabled ? theme.disabledText : link ? theme.accentPressed : primary || destructive ? theme.onAccent : theme.text} /> : null}
        <ThemedText type="smallBold" numberOfLines={1} ellipsizeMode="tail" style={{ flexShrink: 1, textAlign: 'center', color: disabled ? theme.disabledText : link ? theme.accentPressed : primary || destructive ? theme.onAccent : theme.text }}>{label}</ThemedText>
      </View>
    </View>}
  </Pressable>;
}
export function IconButton({ icon, label, onPress, disabled = false, destructive = false }: { icon: 'pencil-outline' | 'trash-outline'; label: string; onPress: () => void; disabled?: boolean; destructive?: boolean }) {
  const theme = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => ({ width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', opacity: disabled || pressed ? 0.5 : 1 })}>
    <View style={{ width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: destructive ? theme.errorSurface : theme.infoSurface }}><Ionicons name={icon} size={19} color={destructive ? theme.error : theme.secondary} /></View>
  </Pressable>;
}
export function TransactionRow({ transaction, accountName, destinationName, disabled, onEdit, onDelete, showDate = false, formatAmount = formatMoney, conceal = (text: string) => text }: { transaction: Transaction; accountName: string; destinationName?: string; disabled: boolean; onEdit: () => void; onDelete?: () => void; showDate?: boolean; formatAmount?: typeof formatMoney; conceal?: (text: string) => string }) {
  const theme = useTheme();
  const income = transaction.type === 'INCOME';
  return <ThemedView type="backgroundElement" style={{ flexDirection: 'row', alignItems: 'center', paddingRight: 4 }}>
    <Pressable accessibilityRole="button" accessibilityLabel={(transaction.type === 'ADJUSTMENT' ? 'View account for ' : 'Edit ') + transaction.category + ', ' + formatAmount(transaction.amount) + ', ' + formatTransactionDateTime(transaction.transactionDate, transaction.transactionTime)}
      accessibilityState={{ disabled }} disabled={disabled} onPress={onEdit}
      style={({ pressed }) => ({ flex: 1, minWidth: 0, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, opacity: pressed || disabled ? 0.5 : 1 })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <CategoryIcon category={transaction.exchange ? exchangeLabel(transaction.exchange.kind) : transaction.category} income={income} compact />
        <View style={{ flex: 1, minWidth: 90, gap: 1 }}>
          <ThemedText type="smallBold" numberOfLines={1} style={{ fontSize: 12, lineHeight: 18 }}>{conceal(transaction.notes || (transaction.exchange ? exchangeLabel(transaction.exchange.kind) : transaction.category))}</ThemedText>
          {transaction.type === 'TRANSFER' ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <ThemedText type="small" numberOfLines={1} themeColor="textSecondary" style={{ flexShrink: 1, fontSize: 11, lineHeight: 16 }}>{accountName}</ThemedText>
            <Ionicons accessible={false} name="arrow-forward" size={12} color={theme.textSecondary} />
            <ThemedText type="small" numberOfLines={1} themeColor="textSecondary" style={{ flexShrink: 1, fontSize: 11, lineHeight: 16 }}>{destinationName}</ThemedText>
          </View> : <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 11, lineHeight: 16 }}>{transaction.category + " | " + accountName}</ThemedText>}
          {transaction.exchange ? <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 11, lineHeight: 16 }}>{formatAmount(transaction.exchange.paid, true)} paid / {formatAmount(transaction.exchange.received, true)} received</ThemedText> : null}
          <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 11, lineHeight: 16 }}>{showDate ? formatTransactionDateTime(transaction.transactionDate, transaction.transactionTime) : formatTransactionDateTime(transaction.transactionDate, transaction.transactionTime).split(' · ')[1]}</ThemedText>
        </View>
        <ThemedText type="smallBold" style={{ color: transaction.exchange ? transaction.exchange.received > transaction.exchange.paid ? theme.income : transaction.exchange.received < transaction.exchange.paid ? theme.expense : theme.text : income ? theme.income : theme.text, fontVariant: ['tabular-nums'], flexShrink: transaction.exchange ? 0 : 1, fontSize: 14, lineHeight: 20 }}>
          {transaction.exchange ? conceal(exchangeSummary(transaction.exchange)) : <>{transaction.type === 'TRANSFER' ? '' : (income || transaction.type === 'ADJUSTMENT' && transaction.adjustmentDirection === 'increase') ? '+' : '-'}{formatAmount(transaction.amount)}</>}
        </ThemedText>
      </View>
    </Pressable>
    {onDelete ? <Pressable accessibilityRole="button" accessibilityLabel={'Delete ' + transaction.category + ', ' + formatAmount(transaction.amount)}
      accessibilityState={{ disabled }} disabled={disabled} onPress={onDelete}
      style={({ pressed }) => ({ width: 44, minHeight: 48, alignItems: 'center', justifyContent: 'center', opacity: pressed || disabled ? 0.5 : 1 })}>
      <Ionicons name="trash-outline" size={18} color={theme.textSecondary} />
    </Pressable> : null}
  </ThemedView>;
}
const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: Spacing.three, paddingBottom: Spacing.three, gap: Spacing.three, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  fill: { flex: 1 },
  button: { minHeight: 48, paddingVertical: Spacing.one, justifyContent: 'center' },
  card: { padding: Spacing.three, borderRadius: 12, gap: Spacing.two },
});

export function BackButton({ onPress, disabled = false }: { onPress?: () => void; disabled?: boolean }) {
  const theme = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel="Back" disabled={disabled} accessibilityState={{ disabled }}
    onPress={onPress ?? (() => { if (router.canGoBack()) router.back(); else router.replace('/'); })}
    style={{ width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
    <Ionicons name="arrow-back" size={24} color={theme.text} />
  </Pressable>;
}
export function AddTransactionButton({ disabled }: { disabled: boolean }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const items = [
    { label: 'Income', description: 'Record money received', icon: 'arrow-down-outline', type: 'INCOME' },
    { label: 'Expense', description: 'Record spending', icon: 'arrow-up-outline', type: 'EXPENSE' },
    { label: 'Transfer', description: 'Move money between accounts', icon: 'swap-horizontal', type: 'TRANSFER' },
    { label: 'Quick Entry', description: 'Type a transaction', icon: 'create-outline', type: 'QUICK' },
  ] as const;
  return <>
    {!open ? <Pressable accessibilityRole="button" accessibilityLabel="Add money activity" disabled={disabled} accessibilityState={{ disabled, expanded: open }} onPress={() => setOpen(true)} style={({ pressed }) => ({ width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.accent, elevation: 4, opacity: disabled || pressed ? 0.5 : 1 })}><Ionicons name="add" size={30} color={theme.onAccent} /></Pressable> : null}
    <Modal visible={open} transparent animationType="none" onRequestClose={() => setOpen(false)}>
      <View style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'flex-end', padding: 16, paddingBottom: insets.bottom + 80, backgroundColor: theme.overlay }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close actions" onPress={() => setOpen(false)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        <View accessibilityViewIsModal style={{ width: '100%', maxWidth: 300, padding: Spacing.two, borderRadius: 20, backgroundColor: theme.backgroundElement }}>
          {items.map((item) => <Pressable key={item.type} accessibilityRole="button" disabled={disabled} onPress={() => {
            setOpen(false);
            if (item.type === 'QUICK') router.push({ pathname: '/transaction', params: { quick: '1' } });
            else if (item.type === 'TRANSFER') router.push('/transfer');
            else router.push({ pathname: '/transaction', params: { type: item.type } });
          }} style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingHorizontal: Spacing.two }}>
            <Ionicons name={item.icon} size={20} color={item.type === 'INCOME' ? theme.income : item.type === 'EXPENSE' ? theme.expense : item.type === 'TRANSFER' ? theme.transfer : theme.accent} />
            <View style={{ flex: 1 }}><ThemedText type="smallBold">{item.label}</ThemedText><ThemedText type="small" themeColor="textSecondary">{item.description}</ThemedText></View>
          </Pressable>)}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Close actions" onPress={() => setOpen(false)} style={{ marginTop: 10, width: 58, height: 58, borderRadius: 29, backgroundColor: theme.accent, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="close" size={28} color={theme.onAccent} /></Pressable>
      </View>
    </Modal>
  </>;
}


export function SettingsButton() {
  const theme = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel="Open settings" onPress={() => router.push('/settings')}
    style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.backgroundSelected, opacity: pressed ? 0.7 : 1 })}>
    <Ionicons accessible={false} name="settings-outline" size={22} color={theme.accent} />
  </Pressable>;
}
