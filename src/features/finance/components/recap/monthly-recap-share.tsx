import { useRef, useState } from 'react';
import { Modal, Platform, ScrollView, Switch, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, G, Image as SvgImage, Line, Rect, Text as SvgText } from 'react-native-svg';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { ActionButton } from '../shared/ui';
import { DEFAULT_RECAP_SHARE_OPTIONS, RECAP_IMAGE_FORMATS, shareableRecap, type MonthlyRecap, type RecapImageFormat, type RecapShareOptions } from '../../reporting/monthly-recap';
import { saveRecapImage, shareRecapImage } from '../../reporting/recap-image';

export function MonthlyRecapShare({ recap, onClose, onNotice }: {
  recap: MonthlyRecap; onClose: () => void; onNotice: (text: string, error?: boolean) => void;
}) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const svg = useRef<Svg>(null);
  const [options, setOptions] = useState<RecapShareOptions>({ ...DEFAULT_RECAP_SHARE_OPTIONS });
  const [ready, setReady] = useState(false);
  const [format, setFormat] = useState<RecapImageFormat>('post');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const exporting = useRef(false);
  const card = shareableRecap(recap, options);
  const previewWidth = Math.max(160, Math.min(width - 64, 420));
  const imageFormat = RECAP_IMAGE_FORMATS[format];
  const imageHeight = 600 * imageFormat.height / imageFormat.width;
  const metrics = [
    ...(card.income === undefined ? [] : [{ key: 'income', label: 'Income received', amount: card.income, color: theme.income, surface: theme.incomeSurface,
      count: card.counts?.income === undefined ? undefined : `${card.counts.income} income ${card.counts.income === 1 ? 'entry' : 'entries'}` }]),
    ...(card.expenses === undefined ? [] : [{ key: 'expenses', label: 'Money spent', amount: card.expenses, color: theme.expense, surface: theme.expenseSurface,
      count: card.counts?.expenses === undefined ? undefined : `${card.counts.expenses} ${card.counts.expenses === 1 ? 'expense' : 'expenses'} / ${card.counts.categories} ${card.counts.categories === 1 ? 'category' : 'categories'}` }]),
  ];
  // Center the selected highlights. Story content stays away from social-app controls.
  const contentHeight = 140 + metrics.length * 144 + (card.category ? 128 : 0) + 72;
  const contentTop = (imageHeight - contentHeight) / 2;
  const categoryTop = contentTop + 140 + metrics.length * 144;
  const footerTop = categoryTop + (card.category ? 128 : 0);
  const hasSelection = options.income || options.expenses || options.category && !!recap.topCategory;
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
        <ScrollView contentContainerStyle={{ padding: 16, gap: 8 }}>
          <ThemedText type="subtitle" accessibilityRole="header">Share recap preview</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">Only the image below will be shared. Amounts start hidden. Account details, names and notes stay private.</ThemedText>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {(['post', 'story'] as const).map(value => <View key={value} style={{ flex: 1 }}>
              <ActionButton label={value === 'post' ? 'Post (4:5)' : 'Story (9:16)'} selected={format === value} disabled={busy} compact
                onPress={() => { if (!exporting.current) { setFormat(value); setFeedback(''); } }} />
            </View>)}
          </View>
          {([
            ['income', 'Income received'], ['expenses', 'Money spent'],
            ['category', 'Top spending category'], ['counts', 'Number of entries'], ['amounts', 'Show amounts in the image'],
          ] as const).map(([key, label]) => <View key={key} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 }}>
            <ThemedText style={{ flex: 1 }}>{label}</ThemedText>
            <Switch accessibilityLabel={label} value={!!options[key]} disabled={busy || key === 'category' && !recap.topCategory || key === 'counts' && !options.income && !options.expenses} onValueChange={value => toggle(key, value)} trackColor={{ true: theme.accent }} />
          </View>)}
          <View style={{ alignSelf: 'center' }} accessibilityRole="image" accessibilityLabel={[
            'Recap image preview', imageFormat.label, card.monthLabel, card.periodLabel,
            ...metrics.map(item => `${item.label} ${item.amount}${item.count ? ', ' + item.count : ''}`),
            card.category && 'Top spending category ' + card.category.label + ' ' + card.category.amount,
          ].filter(Boolean).join('. ')}>
            <Svg ref={svg} accessible={false} width={previewWidth} height={previewWidth * imageFormat.height / imageFormat.width} viewBox={`0 0 600 ${imageHeight}`}>
              <Rect width="600" height={imageHeight} fill={theme.background} />
              <Circle cx="580" cy="40" r="200" fill={theme.income} opacity={0.07} />
              <Circle cx="0" cy={imageHeight - 30} r="180" fill={theme.expense} opacity={0.05} />
              <Rect x="16" y="16" width="568" height={imageHeight - 32} rx="24" fill="none" stroke={theme.border} />
              <SvgImage x="432" y={contentTop - 12} width="136" height="136" href={require('../../../../../assets/images/mascot/friendly.png')} onLoad={() => setReady(true)} />
              <SvgText x="40" y={contentTop + 18} fontSize="18" fontWeight="700" letterSpacing="2" fill={theme.income}>MY MONTH</SvgText>
              <SvgText x="40" y={contentTop + 62} fontSize="32" fontWeight="700" fill={theme.text}>{card.monthLabel}</SvgText>
              <SvgText x="40" y={contentTop + 96} fontSize="19" fill={theme.textSecondary}>{card.periodLabel}</SvgText>
              {metrics.map((item, index) => <G key={item.key}>
                <Rect x="32" y={contentTop + 140 + index * 144} width="536" height="132" rx="20" fill={item.surface} />
                <SvgText x="56" y={contentTop + 174 + index * 144} fontSize="21" fill={item.color}>{item.label}</SvgText>
                <SvgText x="56" y={contentTop + 224 + index * 144} fontSize={item.amount.length > 18 ? 29 : item.amount.length > 14 ? 36 : 52} fontWeight="700" fill={item.color}>{item.amount}</SvgText>
                {item.count ? <SvgText x="56" y={contentTop + 254 + index * 144} fontSize="17" fill={theme.textSecondary}>{item.count}</SvgText> : null}
              </G>)}
              {card.category ? <G>
                <Rect x="32" y={categoryTop} width="536" height="116" rx="20" fill={theme.backgroundElement} />
                <SvgText x="56" y={categoryTop + 30} fontSize="18" fill={theme.textSecondary}>Top spending category</SvgText>
                <SvgText x="56" y={categoryTop + 66} fontSize="26" fontWeight="700" fill={theme.text}>{card.category.label.length > 30 ? card.category.label.slice(0, 29) + '?' : card.category.label}</SvgText>
                <SvgText x="56" y={categoryTop + 100} fontSize={card.category.amount.length > 18 ? 22 : 28} fontWeight="700" fill={theme.expense}>{card.category.amount}</SvgText>
              </G> : null}
              <Line x1="40" x2="560" y1={footerTop + 12} y2={footerTop + 12} stroke={theme.border} />
              <SvgText x="40" y={footerTop + 40} fontSize="17" fill={theme.textSecondary}>Based on recorded activity</SvgText>
              <SvgText x="40" y={footerTop + 68} fontSize="18" fontWeight="700" fill={theme.income}>Tracked with Kuwenta</SvgText>
            </Svg>
          </View>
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
