import { KuweImage } from './kuwe-image';
import type { KuweColor } from '../../domain/kuwe-appearance';
import { useWalletZoom } from './use-wallet-zoom';
import { DEFAULT_PHOTO_CROP, type PhotoCrop } from '../../domain/kuwe-photo-layout';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { chooseKuwePhoto, removeKuwePhoto, kuwePhotoUri } from '../../kuwe-photo';
import { ActionButton } from './ui';

export function KuwePhotoViewer({ photo, color, onClose, onReplace, onRemove, embedded = false, onBusyChange }: { color?: KuweColor; embedded?: boolean; onBusyChange?: (busy: boolean) => void; photo: string; onClose: () => void; onReplace: (photo: string, crop: PhotoCrop) => void | Promise<void>; onRemove: () => void | Promise<void> }) {
  const theme = useTheme();
  const [failed, setFailed] = useState(false);
  const [frame, setFrame] = useState({ width: 1, height: 1 });
  const walletWidth = Math.max(1, Math.min(frame.width, frame.height * 1.6));
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  useEffect(() => { onBusyChange?.(busy); }, [busy, onBusyChange]);
  const owned = useRef<string | null>(null), active = useRef(true), pending = useRef(false);
  const limits = useCallback((scale: number) => ({ x: walletWidth * (scale - 1) / 2, y: walletWidth / 1.6 * (scale - 1) / 2 }), [walletWidth]);
  const { value, handlers, reset, toggleZoom } = useWalletZoom(limits);
  useEffect(() => { active.current = true; return () => { active.current = false; if (owned.current) void removeKuwePhoto(owned.current).catch(() => {}); }; }, []);
  async function replace() {
    if (pending.current) return;
    pending.current = true; setBusy(true); setError('');
    try {
      const next = await chooseKuwePhoto();
      if (next && !active.current) { await removeKuwePhoto(next).catch(() => {}); return; }
      if (next) {
        owned.current = next;
        await onReplace(next, DEFAULT_PHOTO_CROP);
        owned.current = null;
        onClose();
      }
    } catch (cause) {
      const next = owned.current; owned.current = null;
      if (next) await removeKuwePhoto(next).catch(() => {});
      if (active.current) setError((cause instanceof Error && cause.message.startsWith('Choose ') ? cause.message : 'Could not open this photo. Try another image from your gallery.') + ' Your previous image is still saved.');
    }
    finally { pending.current = false; if (active.current) setBusy(false); }
  }
  async function remove() {
    if (pending.current) return;
    pending.current = true; setBusy(true); setError('');
    try { await onRemove(); onClose(); }
    catch { if (active.current) setError('Could not remove the image. Please try again.'); }
    finally { pending.current = false; if (active.current) setBusy(false); }
  }
  function close() { if (!pending.current) onClose(); }
  const uri = kuwePhotoUri(photo);
  const content = <SafeAreaView style={{ flex: 1, backgroundColor: theme.overlay, justifyContent: 'center', padding: 16, gap: 8, overflow: 'hidden' }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close photo" disabled={busy} onPress={close} style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }} />
      <View accessibilityViewIsModal style={{ width: '100%', flex: 1, gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', zIndex: 2 }}>
          <ThemedText type="smallBold" style={{ flex: 1 }}>Your photo</ThemedText>
          <Pressable accessibilityRole="button" accessibilityLabel="Close photo" disabled={busy} onPress={close} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <View pointerEvents="none" style={{ position: 'absolute', inset: 0, borderRadius: 22, backgroundColor: theme.backgroundElement, opacity: 0.5 }} />
            <Ionicons name="close" size={22} color={theme.text} />
          </Pressable>
        </View>
        <View style={{ flex: 1, justifyContent: 'center', gap: 8 }} onLayout={event => setFrame({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })}>
        <View collapsable={false} {...handlers} accessible accessibilityRole="imagebutton" accessibilityLabel="Wallet photo" accessibilityHint="Double-tap to zoom in or out." accessibilityActions={[{ name: 'activate', label: 'Zoom in or out' }]} onAccessibilityAction={event => { if (event.nativeEvent.actionName === 'activate') toggleZoom(); }} style={{ width: frame.width > 1 ? walletWidth : '100%', maxWidth: '100%', alignSelf: 'center', aspectRatio: 1.6, overflow: 'visible' }}>
          <View pointerEvents="none" style={{ width: '100%', height: '100%', transform: [{ translateX: value.x }, { translateY: value.y }, { scale: value.scale }] }}>
          <View style={{ position: 'absolute', width: '109.04%', height: '174.17%', left: '-4.35%', top: '-37.5%' }}>
            <KuweImage color={color} asset={require('../../../../../assets/images/Kuwe/wallet-open-base.png')} style={{ position: 'absolute', width: '100%', height: '100%' }} />
            <View style={{ position: 'absolute', left: '14%', top: '36%', width: '32%', height: '31%', borderRadius: 8, backgroundColor: '#FFF3DC', overflow: 'hidden' }}>
              <Image accessibilityLabel="Your saved photo" source={failed || !uri ? require('../../../../../assets/images/Kuwe/wallet-open-photo-placeholder.png') : { uri }} contentFit="contain" onError={() => setFailed(true)} style={{ width: '100%', height: '100%' }} />
            </View>
          </View>
        </View>
          </View>
        </View>
        <View style={{ zIndex: 2, gap: 8 }}>
          <View style={{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,flexWrap:'wrap'}}>
            <ThemedText type="small" themeColor="textSecondary" style={{fontSize:10}}>Double-tap or pinch to zoom. Drag to move.</ThemedText>
            <Pressable accessibilityRole="button" accessibilityLabel="Reset zoom" disabled={busy} onPress={reset} hitSlop={6} style={{minHeight:32,paddingHorizontal:4,justifyContent:'center'}}><ThemedText type="smallBold" themeColor="accent" style={{fontSize:10}}>Reset</ThemedText></Pressable>
          </View>
          {busy ? <View accessibilityRole="progressbar" accessibilityLabel="Updating photo" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}><ActivityIndicator size="small" color={theme.accent} /><ThemedText type="small" themeColor="textSecondary">Updating photo...</ThemedText></View> : null}
          {error ? <ThemedText type="small" accessibilityRole="alert" themeColor="error">{error}</ThemedText> : null}
        {failed || !uri ? <ThemedText type="small" accessibilityRole="alert">This photo is unavailable. You can choose another one.</ThemedText> : null}
        <View style={{flexDirection:'row',gap:8}}>
          <View style={{flex:1}}><ActionButton compact secondary label="Remove image" disabled={busy} onPress={() => { void remove(); }} /></View>
          <View style={{flex:1}}><ActionButton compact primary label="Replace image" disabled={busy} onPress={() => { void replace(); }} /></View>
        </View>
        </View>
      </View>
    </SafeAreaView>;
  return embedded ? content : <Modal visible transparent animationType="fade" onRequestClose={close}>{content}</Modal>;
}
