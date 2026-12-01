import { Ionicons } from '@react-native-vector-icons/ionicons';
import { useRef, useState } from 'react';
import { Image as NativeImage, Modal, Platform, Pressable, ScrollView, Switch, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, G, Image as SvgImage, Line, LinearGradient as SvgGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { ActionButton } from '../shared/ui';
import { DEFAULT_RECAP_SHARE_OPTIONS, RECAP_IMAGE_FORMATS, shareableRecap, type MonthlyRecap, type RecapImageFormat, type RecapShareOptions } from '../../reporting/monthly-recap';
import { saveRecapImage, shareRecapImage } from '../../reporting/recap-image';

const mascotSource = require('../../../../../assets/images/mascot/friendly.png');

export function MonthlyRecapShare({ recap, onClose, onNotice }: {
  recap: MonthlyRecap; onClose: () => void; onNotice: (text: string, error?: boolean) => void;
}) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const svg = useRef<Svg>(null);
  const [options, setOptions] = useState<RecapShareOptions>({ ...DEFAULT_RECAP_SHARE_OPTIONS });
  const [imageLoaded, setImageLoaded] = useState(false);
  const [laidOut, setLaidOut] = useState(false);
  const ready = imageLoaded && laidOut;
  const [format, setFormat] = useState<RecapImageFormat>('post');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const exporting = useRef(false);
  const card = shareableRecap(recap, options);
  const previewWidth = Math.max(160, Math.min(width - 64, 420));
  const imageFormat = RECAP_IMAGE_FORMATS[format];
  const imageHeight = 600 * imageFormat.height / imageFormat.width;
  const metrics = [
    ...(card.income === undefined ? [] : [{ key: 'income', label: 'Income received', amount: card.income, color: theme.income, surface: 'url(#recap-income-fade)',
      count: card.counts?.income === undefined ? undefined : `${card.counts.income} income ${card.counts.income === 1 ? 'entry' : 'entries'}` }]),
    ...(card.expenses === undefined ? [] : [{ key: 'expenses', label: 'Money spent', amount: card.expenses, color: theme.expense, surface: 'url(#recap-expenses-fade)',
      count: card.counts?.expenses === undefined ? undefined : `${card.counts.expenses} ${card.counts.expenses === 1 ? 'expense' : 'expenses'} / ${card.counts.categories} ${card.counts.categories === 1 ? 'category' : 'categories'}` }]),
  ];
  const groups = [
    ...(card.incomeSources.length ? [{ title: 'Top income sources', rows: card.incomeSources, color: theme.income, surface: 'url(#recap-income-fade)' }] : []),
    ...(card.spendingCategories.length ? [{ title: 'Top spending categories', rows: card.spendingCategories, color: theme.expense, surface: 'url(#recap-expenses-fade)' }] : []),
  ];
  // One compact totals row; selected category groups flow below it without empty slots.
  const metricsHeight = metrics.length ? 156 : 0;
  const groupsHeight = groups.reduce((height, group) => height + 44 + group.rows.length * 36, 0);
  const contentHeight = 152 + metricsHeight + groupsHeight + 64;
  const contentTop = (imageHeight - contentHeight) / 2;
  const metricsTop = contentTop + 152;
  const groupsTop = metricsTop + metricsHeight;
  const footerTop = groupsTop + groupsHeight;
  const hasSelection = metrics.length > 0 || groups.length > 0;
  function toggle(key: keyof RecapShareOptions, value: boolean) {
    if (!exporting.current) { setOptions(previous => ({ ...previous, [key]: value })); setFeedback(''); }
  }
  async function exportImage(save: boolean) {
    if (!ready || exporting.current || !hasSelection) return;
    exporting.current = true;
    setBusy(true);
    setFeedback('');
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('The image is not ready. Please try again.')), 10000);
        try {
          if (!svg.current) throw new Error('The image is not ready.');
          svg.current.toDataURL(value => { clearTimeout(timer); value ? resolve(value) : reject(new Error('Could not create the image.')); }, { width: imageFormat.width, height: imageFormat.height });
        } catch (error) { clearTimeout(timer); reject(error); }
      });
      if (Platform.OS === 'web') {
        const link = document.createElement('a');
        link.href = 'data:image/png;base64,' + base64;
        link.download = 'kuwenta-recap-' + recap.month + '.png';
        link.click();
        setFeedback('Image download started.');
      } else if (save && Platform.OS === 'android') {
        if (await saveRecapImage(base64, recap.month)) {
          setFeedback('Recap image saved to your selected folder.');
          onNotice('Recap image saved.');
        }
      } else {
        await shareRecapImage(base64, recap.month);
        // A dismissed share sheet does not tell us whether the user saved anything.
      }
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Could not create the recap image. Please try again.');
    } finally { exporting.current = false; setBusy(false); }
  }
  return <Modal visible transparent animationType="fade" onRequestClose={() => { if (!exporting.current) onClose(); }}>
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.overlay, justifyContent: 'center', padding: 16 }}>
      <View accessibilityViewIsModal style={{ maxHeight: '100%', width: '100%', maxWidth: 520, alignSelf: 'center', borderRadius: 24, backgroundColor: theme.backgroundElement }}>
        {/* SVG skips onLoad for cached Android images. The native image also reports cached loads. */}
        <View pointerEvents="none" style={{ position: 'absolute', opacity: 0 }}>
          <NativeImage source={mascotSource} resizeMethod="none" accessible={false} style={{ width: 72, height: 72 }}
          onLoad={() => setImageLoaded(true)}
          onError={() => setFeedback('Could not load the preview image. Close and reopen this preview.')} />
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <ThemedText type="subtitle" accessibilityRole="header" style={{ flex: 1 }}>Share recap preview</ThemedText>
            <Pressable accessibilityRole="button" accessibilityLabel={options.amounts ? 'Hide amounts in the image' : 'Show amounts in the image'}
              accessibilityHint="Only changes the shared image" accessibilityState={{ disabled: busy, selected: options.amounts }} disabled={busy}
              onPress={() => toggle('amounts', !options.amounts)} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.backgroundSelected, opacity: pressed || busy ? 0.5 : 1 })}>
              <Ionicons accessible={false} name={options.amounts ? 'eye-outline' : 'eye-off-outline'} size={22} color={theme.accentPressed} />
            </Pressable>
          </View>
          <View style={{ alignSelf: 'center' }} accessibilityRole="image" accessibilityLabel={[
            'Recap image preview', imageFormat.label, card.monthLabel, card.periodLabel,
            ...metrics.map(item => `${item.label} ${item.amount}${item.count ? ', ' + item.count : ''}`),
            ...groups.flatMap(group => [group.title, ...group.rows.map(row => row.label + ' ' + row.amount)]),
          ].filter(Boolean).join('. ')}>
            <Svg ref={svg} onLayout={({ nativeEvent: { layout } }) => setLaidOut(layout.width > 0 && layout.height > 0)} accessible={false} width={previewWidth} height={previewWidth * imageFormat.height / imageFormat.width} viewBox={`0 0 600 ${imageHeight}`}>
              <Defs>
                {[{ id: 'income', color: theme.incomeSurface }, { id: 'expenses', color: theme.expenseSurface }].map(fade => <SvgGradient key={fade.id} id={'recap-' + fade.id + '-fade'} x1="0%" y1="0%" x2="100%" y2="0%">
                  <Stop offset="0%" stopColor={fade.color} /><Stop offset="100%" stopColor={theme.background} />
                </SvgGradient>)}
              </Defs>
              <Rect width="600" height={imageHeight} fill={theme.background} />
              <Circle cx="580" cy="40" r="200" fill={theme.income} opacity={0.07} />
              <Circle cx="0" cy={imageHeight - 30} r="180" fill={theme.expense} opacity={0.05} />
              <SvgImage x="264" y={contentTop} width="72" height="72" href={mascotSource} onLoad={() => setImageLoaded(true)} />
              <SvgText x="300" y={contentTop + 108} textAnchor="middle" fontSize="30" fontWeight="700" fill={theme.text}>{card.monthLabel}</SvgText>
              <SvgText x="300" y={contentTop + 136} textAnchor="middle" fontSize="18" fill={theme.textSecondary}>{card.periodLabel}</SvgText>
              {metrics.map((item, index) => {
                const cardWidth = metrics.length === 2 ? 260 : 536;
                const left = 32 + index * (cardWidth + 16);
                const center = left + cardWidth / 2;
                return <G key={item.key}>
                  <Rect x={left} y={metricsTop} width={cardWidth} height="144" rx="20" fill={item.surface} />
                  <SvgText x={center} y={metricsTop + (item.count ? 30 : 54)} textAnchor="middle" fontSize="20" fill={item.color}>{item.label}</SvgText>
                  <SvgText x={center} y={metricsTop + (item.count ? 86 : metrics.length === 2 ? 104 : 112)} textAnchor="middle" fontSize={item.amount.length > 18 ? 16 : item.amount.length > 14 ? 22 : item.amount.length > 9 ? 30 : metrics.length === 2 ? 40 : 52} fontWeight="700" fill={item.color}>{item.amount}</SvgText>
                  {item.count ? <SvgText x={center} y={metricsTop + 124} textAnchor="middle" fontSize={metrics.length === 2 ? 13 : 17} fill={theme.textSecondary}>{item.count}</SvgText> : null}
                </G>;
              })}
              {groups.map((group, index) => {
                const top = groupsTop + groups.slice(0, index).reduce((height, previous) => height + 44 + previous.rows.length * 36, 0);
                return <G key={group.title}>
                  <Rect x="32" y={top} width="536" height={32 + group.rows.length * 36} rx="16" fill={group.surface} />
                  <SvgText x="300" y={top + 26} textAnchor="middle" fontSize="19" fontWeight="700" fill={group.color}>{group.title}</SvgText>
                  {group.rows.map((row, rank) => {
                    const label = row.label.length > 24 ? row.label.slice(0, 23) + '\u2026' : row.label;
                    return <G key={row.label}>
                      <SvgText x="56" y={top + 56 + rank * 36} textAnchor="start" fontSize="18" fill={theme.text}>{`${rank + 1}. ${label}`}</SvgText>
                      <SvgText x="544" y={top + 56 + rank * 36} textAnchor="end" fontSize={row.amount.length > 14 ? 16 : 24} fontWeight="700" fill={group.color}>{row.amount}</SvgText>
                    </G>;
                  })}
                </G>;
              })}
              <Line x1="40" x2="560" y1={footerTop + 8} y2={footerTop + 8} stroke={theme.border} />
              <SvgText x="300" y={footerTop + 34} textAnchor="middle" fontSize="16" fill={theme.textSecondary}>Based on your records</SvgText>
              <SvgText x="300" y={footerTop + 60} textAnchor="middle" fontSize="18" fontWeight="700" fill={theme.income}>Tracked with Kuwenta</SvgText>
            </Svg>
          </View>
          <ThemedText type="small" themeColor="textSecondary">Use the eye to hide amounts. Account details, names and notes stay private.</ThemedText>
          <ThemedText type="smallBold" accessibilityRole="header">Image size</ThemedText>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {(['post', 'story'] as const).map(value => <View key={value} style={{ flex: 1 }}>
              <ActionButton label={value === 'post' ? 'Post (4:5)' : 'Story (9:16)'} selected={format === value} disabled={busy} compact
                onPress={() => { if (!exporting.current) { setFormat(value); setFeedback(''); } }} />
            </View>)}
          </View>
          <ThemedText type="smallBold" accessibilityRole="header">Include in your image</ThemedText>
          {([
            ['income', 'Income received'], ['expenses', 'Money spent'],
            ['incomeSources', 'Top income sources'], ['category', 'Top spending categories'], ['counts', 'Number of entries'],
          ] as const).map(([key, label]) => <View key={key} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 }}>
            <ThemedText style={{ flex: 1 }}>{label}</ThemedText>
            <Switch accessibilityLabel={label} value={!!options[key]} disabled={busy || key === 'category' && !recap.topCategories.length || key === 'incomeSources' && !recap.topIncomeSources.length || key === 'counts' && !options.income && !options.expenses} onValueChange={value => toggle(key, value)} trackColor={{ true: theme.accent }} />
          </View>)}
          <ThemedText type="small" themeColor="textSecondary">{Platform.OS === 'android' ? 'Save image lets you choose a folder on your phone.' : 'Save or share the image using your device options.'}</ThemedText>
          {feedback ? <ThemedText type="small" accessibilityLiveRegion="polite">{feedback}</ThemedText> : null}
          {!hasSelection ? <ThemedText type="small">Choose at least one detail to include.</ThemedText> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}><ActionButton label={busy ? 'Preparing image...' : 'Save image'} primary icon="download-outline" disabled={busy || !ready || !hasSelection} onPress={() => void exportImage(true)} /></View>
            <View style={{ flex: 1 }}><ActionButton label="Share" icon="share-outline" disabled={busy || !ready || !hasSelection} onPress={() => void exportImage(false)} /></View>
          </View>
          <ActionButton label="Cancel" disabled={busy} onPress={onClose} />
        </ScrollView>
      </View>
    </SafeAreaView>
  </Modal>;
}
