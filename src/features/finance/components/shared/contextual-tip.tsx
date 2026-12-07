import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { TIP_COPY, loadGuidance, saveGuidance, type TipId } from '../../domain/guidance';
export function ContextualTip({ id, used = false }: { id: TipId; used?: boolean }) {
  const theme = useTheme();
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => { if (used) { const state = loadGuidance(); if (!state.seenTips.includes(id)) { try { saveGuidance({ ...state, seenTips: [...state.seenTips, id] }); } catch { /* Existing use still suppresses the tip. */ } } } }, [id, used]);
  if (used || dismissed || loadGuidance().seenTips.includes(id)) return null;
  return <View style={{ padding: 12, gap: 8, borderRadius: 16, backgroundColor: theme.infoSurface, flexDirection: 'row', alignItems: 'center' }}>
    <ThemedText type="small" style={{ flex: 1 }}>{TIP_COPY[id]}</ThemedText>
    <Pressable accessibilityRole="button" accessibilityLabel="Dismiss tip" onPress={() => { const state = loadGuidance(); try { saveGuidance({ ...state, seenTips: [...state.seenTips, id] }); } catch { /* Dismiss for this session if storage is unavailable. */ } setDismissed(true); }} style={{ width: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' }}><Ionicons name="close" size={18} color={theme.textSecondary} /></Pressable>
  </View>;
}
