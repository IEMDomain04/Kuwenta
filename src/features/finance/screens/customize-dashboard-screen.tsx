import { useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { ActionButton, BackButton, FinanceScreen } from '../components/shared/ui';
import { VisualizationPicker, VisualizationPreview, visualizationColors } from '../components/home/visualization-picker';
import { VisualizationOrder } from '../components/home/visualization-order';
import { HOME_VISUALIZATIONS, type HomeVisualization } from '../reporting/home-visualizations';
import { useFinance } from '../provider';

export default function CustomizeDashboardScreen() {
  const { homeVisualizations, saveHomeVisualizations, showNotice, busy } = useFinance();
  const theme = useTheme();
  const [draft, setDraft] = useState<HomeVisualization[]>(() => [...homeVisualizations]);
  const [saving, setSaving] = useState(false);
  const [dragging, setDragging] = useState(false);
  const pending = useRef(false);
  const scrollRef = useRef<ScrollView>(null);
  const viewport = useRef<View>(null);
  const scrollMetrics = useRef({ top: 0, height: 0, offset: 0, contentHeight: 0 });
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => pending.current);
    return () => subscription.remove();
  }, []);
  const disabled = busy || saving;
  async function save() {
    if (pending.current || busy || dragging) return;
    pending.current = true; setSaving(true);
    try { await saveHomeVisualizations(draft); showNotice('Dashboard updated.'); router.back(); }
    catch (error) { showNotice(error instanceof Error ? error.message : 'Could not save your dashboard. Try again.', true); }
    finally { pending.current = false; setSaving(false); }
  }
  return <FinanceScreen title="Customize dashboard" titleSingleLine tabScreen={false} scroll={false} headerLeading={<BackButton disabled={disabled} />}>
    <View ref={viewport} style={{ flex: 1 }} onLayout={event => {
      scrollMetrics.current.height = event.nativeEvent.layout.height;
      viewport.current?.measureInWindow((_x, top) => { scrollMetrics.current.top = top; });
    }}>
    <ScrollView removeClippedSubviews={false} ref={scrollRef} scrollEventThrottle={16} onScroll={event => { scrollMetrics.current.offset = event.nativeEvent.contentOffset.y; }} onContentSizeChange={(_width, height) => { scrollMetrics.current.contentHeight = height; }} style={{ flex: 1 }} scrollEnabled={!dragging && !saving} contentContainerStyle={{ gap: 24, paddingBottom: 16 }}>
      <View style={{ padding: 16, gap: 8, borderRadius: 16, backgroundColor: theme.backgroundSelected }}>
        <ThemedText type="smallBold">Your dashboard, your way</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">Choose what helps you track your money. Changes appear after you save.</ThemedText>
      </View>
      <VisualizationPicker selected={draft} disabled={disabled || dragging} onChange={async value => setDraft(value)}>
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <ThemedText type="smallBold" accessibilityRole="header">Selected visuals</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">{draft.length} selected</ThemedText>
          </View>
          <ThemedText type="small" themeColor="textSecondary">Hold and drag to change the order. Place tiles beside the income and expense summary to share a row.</ThemedText>
          {!draft.length ? <ThemedText type="small" themeColor="textSecondary">Nothing selected. Add a visual below or choose a preset.</ThemedText> : null}
          <VisualizationOrder scroll={{ ref: scrollRef, metrics: scrollMetrics }} disabled={disabled} onDraggingChange={setDragging} rows={draft.map(id => ({ category: id, label: HOME_VISUALIZATIONS.find(option => option.id === id)!.label }))} onReorder={async value => setDraft(value)} renderRow={(row, onHold) => {
            const option = HOME_VISUALIZATIONS.find(value => value.id === row.category)!;
            const colors = visualizationColors(option.group, theme);
            return <>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Pressable onLongPress={onHold} delayLongPress={350} disabled={disabled} accessibilityLabel={'Rearrange ' + option.label} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="reorder-three" size={24} color={theme.textSecondary} /></Pressable>
                <View style={{ flex: 1, gap: 4 }}><ThemedText type="small" style={{ color: colors.accent }}>{option.group}</ThemedText><ThemedText type="smallBold">{option.label}</ThemedText></View>
                <Pressable disabled={disabled || dragging} onPress={() => setDraft(value => value.filter(id => id !== option.id))} accessibilityRole="button" accessibilityLabel={'Remove ' + option.label} style={({ pressed }) => ({ minWidth: 44, minHeight: 44, paddingHorizontal: 8, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? theme.backgroundSelected : 'transparent', opacity: pressed ? 0.6 : 1 })}><ThemedText type="smallBold" themeColor="textSecondary" style={{ fontSize: 12 }}>Remove</ThemedText></Pressable>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}><VisualizationPreview id={option.id} /><ThemedText type="small" themeColor="textSecondary" style={{ flex: 1 }}>{option.description}</ThemedText></View>
            </>;
          }} />
        </View>
      </VisualizationPicker>
    </ScrollView>
    </View>
    <View style={{ flexDirection: 'row', gap: 8, paddingTop: 8, borderTopWidth: 1, borderColor: theme.border }}>
      <View style={{ flex: 1 }}><ActionButton label="Cancel" disabled={disabled || dragging} onPress={() => router.back()} /></View>
      <View style={{ flex: 1 }}><ActionButton primary label={saving ? 'Saving...' : 'Save changes'} disabled={disabled || dragging} onPress={() => { void save(); }} /></View>
    </View>
  </FinanceScreen>;
}
