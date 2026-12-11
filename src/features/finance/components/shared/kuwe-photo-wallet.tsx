import { KuweCroppedPhoto } from './kuwe-cropped-photo';
import type { PhotoCrop } from '../../domain/kuwe-photo-layout';
import { KuwePress } from './kuwe-press';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { KuweImage, type KuweExpression } from './kuwe-image';
import { kuwePhotoUri } from '../../kuwe-photo';
import type { KuweColor } from '../../domain/kuwe-appearance';

export function KuwePhotoWallet({ photo, color, expression = 'friendly', hidden = false, size = 260, compact = false, crop, onPhotoPress, onCustomize }: { photo: string | null; color?: KuweColor; expression?: KuweExpression; hidden?: boolean; size?: number; compact?: boolean; crop?: PhotoCrop; onPhotoPress?: () => void; onCustomize?: () => void }) {
  const theme = useTheme();
  const [failed, setFailed] = useState<string | null>(null);
  const posedPhoto = !hidden && expression !== 'friendly';
  const placement = posedPhoto
    ? { left: expression === 'thinking' ? '30%' : '34%', top: '15%', width: '32%', rotate: expression === 'thinking' ? '-14deg' : '-8deg' } as const
    : { left: '30%', top: '8%', width: '36%', rotate: '-8deg' } as const;
  const uri = photo !== failed ? kuwePhotoUri(photo) : undefined;
  return <View style={{ width: size, maxWidth: '100%', aspectRatio: compact ? 1 / 0.88 : 1, alignSelf: 'center', overflow: compact ? 'hidden' : 'visible' }}>
    <View style={{ position: 'absolute', top: 0, left: 0, width: '100%', aspectRatio: 1 }}>
    <KuwePress onPress={onCustomize}>
      <KuweImage color={color} expression={hidden ? 'covering-eyes' : expression} asset={uri && !hidden && !posedPhoto ? require('../../../../../assets/images/Kuwe/wallet-photo-base.png') : undefined} style={{ width: '100%', height: '100%' }} />
    {/* Keep the photo in front of the flap so every pose reveals it. */}
    {uri ? <View pointerEvents="none" style={{ position: 'absolute', left: placement.left, top: placement.top, width: placement.width, transform: [{ rotate: placement.rotate }], borderWidth: 5, borderColor: '#FFF3DC', borderRadius: 8, backgroundColor: '#FFF3DC', overflow: 'hidden' }}>
      <KuweCroppedPhoto photo={photo!} crop={crop} onError={() => setFailed(photo)} />
    </View> : null}
    {photo && onPhotoPress ? <Pressable accessibilityRole="button" accessibilityLabel="Open Kuwe's photo" onPress={event => { event.stopPropagation(); onPhotoPress(); }} hitSlop={8} style={{ position: 'absolute', left: placement.left, top: placement.top, width: placement.width, height: '20%', minHeight: 44 }} /> : null}
    {photo && onPhotoPress ? <View pointerEvents="none" style={{ position: 'absolute', top: posedPhoto ? '7%' : 0, left: '26%', width: '48%', alignItems: 'center' }}><ThemedText type="small" style={{ fontSize: 10, lineHeight: 14, color: theme.textSecondary }}>Press to view</ThemedText></View> : null}
    </KuwePress>
    </View>
  </View>;
}
