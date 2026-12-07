import { StepReveal } from './step-reveal';
import { FieldError } from './field-error';
import { useEffect, useRef, useState } from 'react';
import { BackHandler, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KuweImage, type KuweExpression } from './kuwe-image';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { MoneyField } from './money-field';
import { ActionButton } from './ui';
import { parseMoney } from '../../domain/money';

const titles = ['Welcome to Kuwenta', 'Your first account'];
const mascots: KuweExpression[] = ['friendly', 'thinking'];
export function CashSetup({ busy, onComplete }: { busy: boolean; onComplete: (cents: number, name: string, accountName: string, balanceProvided: boolean) => Promise<void> }) {
  const theme = useTheme();
  const { width = 390, height = 800, fontScale = 1 } = useWindowDimensions();
  const [step, setStep] = useState(0);
  const nameInput = useRef<TextInput>(null);
  const accountInput = useRef<TextInput>(null);
  const amountInput = useRef<TextInput>(null);
  const [name, setName] = useState('');
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const [accountName, setAccountName] = useState('Cash');
  const [amount, setAmount] = useState('');
  const [invalidField, setInvalidField] = useState<string>();
  const [error, setError] = useState('');
  const [rejected, setRejected] = useState(false);
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const locked = busy || saving;
  function back() {
    if (locked || pending.current) return;
    Keyboard.dismiss(); setStep(Math.max(0, step - 1)); setInvalidField(undefined); setError('');
  }
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (pending.current || locked) return true;
      if (step > 0) { Keyboard.dismiss(); setStep(step - 1); setInvalidField(undefined); setError(''); return true; }
      return false;
    });
    return () => listener.remove();
  }, [step, locked]);
  function next() {
    if (locked || pending.current) return;
    if (!name.trim() || name.trim().length > 50 || /[\u0000-\u001f\u007f]/.test(name)) {
      setInvalidField('name'); setError('Enter your name, up to 50 characters.'); nameInput.current?.focus(); return;
    }
    Keyboard.dismiss(); setInvalidField(undefined); setError(''); setStep(1);
  }
  async function finish() {
    if (locked || pending.current) return;
    if (!name.trim()) { setError('Enter your name.'); setStep(0); return; }
    let cents: number;
    try {
      if (!accountName.trim() || accountName.trim().length > 50 || /[\u0000-\u001f\u007f]/.test(accountName)) { setInvalidField('account'); throw new Error('Enter an account name up to 50 characters.'); }
      if (rejected) return;
      setInvalidField('amount'); cents = parseMoney(amount.replace(/,/g, '') || '0', { allowZero: true });
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Check your details.'); return; }
    pending.current = true; setSaving(true); setInvalidField(undefined); setError('');
    try { await onComplete(cents, name.trim(), accountName.trim(), amount.trim() !== ''); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not finish setup. Your details are kept.'); }
    finally { pending.current = false; setSaving(false); }
  }
  const mascotSize = Math.min(width - 48, step === 0 ? 300 : 160, Math.max(112, height * (step === 0 ? (fontScale > 1.3 ? 0.27 : 0.34) : 0.18)));
  const inputStyle = { color: theme.text, backgroundColor: theme.backgroundInput, padding: 16, minHeight: 48, borderWidth: 1, borderColor: theme.controlBorder, borderRadius: 16, fontSize: 16 };
  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 24, paddingTop: 8 }}>
        <View accessibilityRole="progressbar" accessibilityLabel="Onboarding progress" accessibilityValue={{ min: 1, max: titles.length, now: step + 1, text: 'Step ' + (step + 1) + ' of ' + titles.length }} style={{ flex: 1, flexDirection: 'row', gap: 6 }}>
          {titles.map((title, index) => <View key={title} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: index <= step ? theme.accent : theme.border }} />)}
        </View>
        <ThemedText type="small" themeColor="textSecondary">{step + 1} / {titles.length}</ThemedText>
      </View>
      <ScrollView key={step} style={{ flex: 1 }} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: keyboardVisible ? 'flex-start' : 'center', padding: 24, gap: 16, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
        {!keyboardVisible ? <View testID="onboarding-mascot-frame" style={{ width: '100%', height: mascotSize }}><StepReveal mascot changeKey={String(step)} style={{ flex: 1 }}><KuweImage expression={mascots[step]} style={{ width: '100%', height: '100%' }} /></StepReveal></View> : null}
        <View style={{ gap: 8 }}>
          <ThemedText accessibilityRole="header" style={{ textAlign: 'center', fontSize: step === 0 ? 26 : 24, lineHeight: 34, fontWeight: '700' }}>{titles[step]}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary" style={{ textAlign: 'center', fontSize: 14, lineHeight: 20 }}>{step === 0 ? "I'm Kuwe, your money companion. Let's set up your tracker." : 'Start with the money you already have.'}</ThemedText>
        </View>
        {!invalidField && step !== 0 ? <FieldError message={error} /> : null}
        {step === 0 ? <View style={{ gap: 8 }}>
          <ThemedText type="smallBold">Your name</ThemedText>
          <TextInput ref={nameInput} selectionColor={theme.accent} cursorColor={theme.accent} selectionHandleColor={theme.accent} underlineColorAndroid="transparent" accessibilityLabel="Your name" value={name} maxLength={50} editable={!locked} onChangeText={(value) => { setName(value); setInvalidField(undefined); setError(''); }} placeholder="Your name" placeholderTextColor={theme.textSecondary} autoCapitalize="words" returnKeyType="next" onSubmitEditing={next} style={[inputStyle, { borderColor: invalidField === 'name' ? theme.error : theme.controlBorder }]} />
        </View> : null}
        {step === 0 ? <FieldError message={error} /> : null}
        {step === 1 ? <>
          <View style={{ gap: 8 }}>
          <ThemedText type="smallBold">First account name</ThemedText>
          <TextInput ref={accountInput} selectionColor={theme.accent} cursorColor={theme.accent} selectionHandleColor={theme.accent} underlineColorAndroid="transparent" accessibilityLabel="First account name" value={accountName} maxLength={50} editable={!locked} onChangeText={(value) => { setAccountName(value); setInvalidField(undefined); setError(''); }} placeholder="Cash" placeholderTextColor={theme.textSecondary} autoCapitalize="words" style={[inputStyle, { borderColor: invalidField === 'account' ? theme.error : theme.controlBorder }]} />
          <FieldError message={invalidField === 'account' ? error : undefined} />
          </View>
          <View style={{ gap: 8 }}>
          <ThemedText type="smallBold">Current balance</ThemedText>
          <MoneyField ref={amountInput} accessibilityLabel="Current balance in pesos" value={amount} editable={!locked} placeholder="0" placeholderTextColor={theme.textSecondary} style={{ ...inputStyle, borderColor: invalidField === 'amount' ? theme.error : theme.controlBorder, fontSize: 22 }}
            onValueChange={(value) => { setAmount(value); setRejected(false); setInvalidField(undefined); setError(''); }} onRejected={() => { setRejected(true); setInvalidField('amount'); setError('Use digits and up to two decimal places.'); }} />
          <FieldError message={invalidField === 'amount' ? error : undefined} />
          <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 12, lineHeight: 18 }}>Money you already have, not new income. Leave blank to start with zero; you can update it in Accounts later.</ThemedText>
          </View>
          <ThemedText type="small" themeColor="textSecondary">Currency: Philippine Peso (PHP)</ThemedText>
        </> : null}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 24, paddingVertical: 12, width: '100%', maxWidth: 520, alignSelf: 'center' }}>
        {step > 0 ? <View style={{ flex: 1 }}><ActionButton label="Back" disabled={locked} onPress={back} /></View> : null}
        <View style={{ flex: 2 }}><ActionButton primary label={saving ? 'Saving...' : step === 1 ? 'Start tracking' : 'Next'} disabled={locked || step === 1 && rejected} onPress={() => { if (step === 1) void finish(); else next(); }} /></View>
      </View>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
