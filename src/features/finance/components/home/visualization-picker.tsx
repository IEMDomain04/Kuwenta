import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect } from 'react-native-svg';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { SelectionSheet } from '../shared/selection-sheet';
import { HOME_VISUALIZATIONS, VISUALIZATION_PRESETS, type HomeVisualization } from '../../reporting/home-visualizations';

export function visualizationColors(group: string, theme: ReturnType<typeof useTheme>) {
  if (group === 'Spending') return { accent: theme.expense, surface: theme.expenseSurface };
  if (group === 'Income') return { accent: theme.income, surface: theme.incomeSurface };
  if (group === 'Accounts') return { accent: theme.transfer, surface: theme.transferSurface };
  return { accent: theme.budget, surface: theme.warningSurface };
}

/** Decorative UI-only examples. Never passed to reports, persistence or backup code. */
export function VisualizationPreview({ id }: { id: HomeVisualization }) {
  const theme = useTheme();
  const colors = visualizationColors(HOME_VISUALIZATIONS.find(option => option.id === id)!.group, theme);
  const lines = <>{[14, 30, 46].map((y, i) => <Rect key={y} x={16} y={y} width={[100, 72, 44][i]} height={8} rx={3} fill={id === 'balances' ? [theme.income, theme.transfer, theme.savings][i] : theme.income} opacity={1 - i * 0.2} />)}</>;
  return <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ gap: 2, width: 112, maxWidth: '100%' }}>
    <Svg width="100%" height={58} viewBox="0 0 140 64" accessible={false}>
      <Rect width={140} height={64} rx={8} fill={colors.surface} />
      {id === 'activity' ? Array.from({ length: 21 }, (_, i) => <Rect key={i} x={16 + i % 7 * 16} y={10 + Math.floor(i / 7) * 15} width={11} height={11} rx={2} fill={theme.income} opacity={[0.12, 0.3, 0.55, 0.8][i % 4]} />)
        : id === 'categories' ? <><Rect x={12} y={8} width={64} height={48} fill={theme.expense} /><Rect x={79} y={8} width={48} height={23} fill={theme.budget} /><Rect x={79} y={34} width={28} height={22} fill={theme.transfer} /><Rect x={110} y={34} width={17} height={22} fill={theme.savings} /></>
        : id === 'trend' ? <><Polyline points="12,53 36,42 60,39 84,22 108,19 128,8" stroke={theme.expense} strokeWidth={3} fill="none" /><Polyline points="12,54 36,49 60,35 84,29 108,18 128,16" stroke={theme.textSecondary} strokeDasharray="4,3" strokeWidth={2} fill="none" /></>
        : id === 'summary' ? <><Line x1={12} y1={32} x2={128} y2={32} stroke={theme.border} />{[18, 30, 22, 35, 12, 25].map((height, i) => <Rect key={i} x={18 + i * 18} y={32 - height * 0.7} width={10} height={height * 0.7} fill={theme.income} />)}{[20, 13, 25, 18, 10, 19].map((height, i) => <Rect key={i} x={18 + i * 18} y={33} width={10} height={height} fill={theme.expense} />)}</>
        : id === 'daily-spending' ? [18, 32, 24, 42, 16, 35, 26].map((height, i) => <Rect key={i} x={14 + i * 16} y={56 - height} width={10} height={height} fill={theme.expense} />)
        : id === 'budgets' ? <><Rect x={14} y={12} width={110} height={8} rx={3} fill={theme.border} /><Rect x={14} y={12} width={85} height={8} rx={3} fill={theme.budget} /><Rect x={14} y={30} width={110} height={8} rx={3} fill={theme.border} /><Rect x={14} y={30} width={50} height={8} rx={3} fill={theme.income} /></>
        : id === 'debts' ? <><Rect x={12} y={12} width={53} height={40} rx={6} fill={theme.incomeSurface} /><Rect x={73} y={12} width={53} height={40} rx={6} fill={theme.expenseSurface} /><Rect x={20} y={28} width={36} height={8} fill={theme.income} /><Rect x={81} y={28} width={36} height={8} fill={theme.expense} /></>
        : id === 'next-income' || id === 'upcoming-payments' ? <>{[18, 44].map(y => <Circle key={y} cx={24} cy={y} r={8} fill={id === 'next-income' ? theme.expectedIncome : theme.paymentsDue} />)}<Rect x={40} y={13} width={80} height={7} rx={2} fill={theme.textSecondary} /><Rect x={40} y={39} width={56} height={7} rx={2} fill={theme.textSecondary} /></>
        : lines}
    </Svg>
    <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 10, textAlign: 'center' }}>Sample</ThemedText>
  </View>;
}

export function VisualizationPicker({ selected, disabled, onChange, children }: { children?: ReactNode; selected: readonly HomeVisualization[]; disabled: boolean; onChange: (value: HomeVisualization[]) => Promise<void> }) {
  const theme = useTheme();
  const [pending, setPending] = useState(false), [custom, setCustom] = useState(false);
  const [presetOpen, setPresetOpen] = useState(false);
  const matched = VISUALIZATION_PRESETS.find(preset => preset.visuals.length === selected.length && preset.visuals.every((id, index) => selected[index] === id));
  async function apply(value: HomeVisualization[], manual: boolean) { if (pending || disabled) return; setCustom(manual); setPending(true); try { await onChange(value); } finally { setPending(false); } }
  return <View style={{ gap: 16 }}>
    <ThemedText type="small" themeColor="textSecondary">Start with a preset or choose individual visuals. Previews use sample data.</ThemedText>
    <View style={{ gap: 8 }}>
      <ThemedText type="smallBold">Preset</ThemedText>
      <Pressable accessibilityRole="button" accessibilityLabel="Choose dashboard preset" accessibilityState={{ expanded: presetOpen }} disabled={disabled || pending} onPress={() => setPresetOpen(true)} style={{ minHeight: 48, paddingHorizontal: 16, borderRadius: 12, backgroundColor: theme.backgroundElement, borderWidth: 1, borderColor: theme.border, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <ThemedText type="smallBold" style={{ flex: 1 }}>{!custom && matched ? matched.name : 'Custom'}</ThemedText>
        <Ionicons name="chevron-down" size={16} color={theme.textSecondary} />
      </Pressable>
      <SelectionSheet visible={presetOpen} title="Dashboard preset" selected={!custom && matched ? matched.name : 'Custom'} disabled={disabled || pending} onClose={() => setPresetOpen(false)} options={[...VISUALIZATION_PRESETS.map(preset => ({ value: preset.name, label: preset.name })), { value: 'Custom', label: 'Custom' }]} onSelect={name => {
        const preset = VISUALIZATION_PRESETS.find(value => value.name === name);
        if (preset) void apply([...preset.visuals], false);
        else setCustom(true);
      }} />
    </View>
    {children}
    {selected.length < HOME_VISUALIZATIONS.length ? <ThemedText type="smallBold" accessibilityRole="header">Add visuals</ThemedText> : null}
    {(['Spending', 'Income', 'Accounts', 'Planning'] as const).filter(group => HOME_VISUALIZATIONS.some(option => option.group === group && !selected.includes(option.id))).map(group => <View key={group} style={{ gap: 8 }}>
      <ThemedText type="smallBold" accessibilityRole="header" style={{ color: visualizationColors(group, theme).accent }}>{group}</ThemedText>
      {HOME_VISUALIZATIONS.filter(option => option.group === group && !selected.includes(option.id)).map(option => {
        const checked = selected.includes(option.id);
        return <View key={option.id} style={{ padding: 12, gap: 8, borderRadius: 14, backgroundColor: visualizationColors(option.group, theme).surface }}>
          <Pressable accessibilityRole="checkbox" accessibilityLabel={option.label} accessibilityHint={option.description} accessibilityState={{ checked, disabled: disabled || pending }} disabled={disabled || pending} onPress={() => { void apply(checked ? selected.filter(id => id !== option.id) : [...selected, option.id], true); }} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={20} color={checked ? theme.accent : theme.textSecondary} />
            <View style={{ flex: 1, gap: 4 }}><ThemedText type="smallBold">{option.label}</ThemedText><ThemedText type="small" themeColor="textSecondary">{option.description}</ThemedText></View>
          </Pressable>
          <VisualizationPreview id={option.id} />
        </View>;
      })}
    </View>)}
    <View style={{ gap: 8 }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Select no dashboard visuals" accessibilityState={{ disabled: disabled || pending || !selected.length }} disabled={disabled || pending || !selected.length} onPress={() => { void apply([], true); }} style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 16, borderRadius: 10, borderWidth: 1, borderColor: theme.controlBorder, backgroundColor: pressed ? theme.backgroundSelected : theme.secondaryBackground, alignItems: 'center', justifyContent: 'center', opacity: disabled || pending || !selected.length ? 0.5 : pressed ? 0.7 : 1 })}>
        <ThemedText type="smallBold">Select none</ThemedText>
      </Pressable>
      <ThemedText type="small" themeColor="textSecondary">Hides all dashboard visuals after you save. Your records stay saved.</ThemedText>
    </View>
  </View>;
}
