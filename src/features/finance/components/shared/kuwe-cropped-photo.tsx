import { SkeletonBlock } from './loading-skeleton';
import { useEffect, useState } from 'react';
import { Image as NativeImage, View } from 'react-native';
import { Image } from 'expo-image';
import { kuwePhotoUri } from '../../kuwe-photo';
import { DEFAULT_PHOTO_CROP, KUWE_POCKET_RATIO, photoPlacement, type PhotoCrop } from '../../domain/kuwe-photo-layout';

export function usePhotoSize(photo: string) {
  const uri = kuwePhotoUri(photo);
  const [result, setResult] = useState<{ uri: string; width: number; height: number; failed?: boolean } | null>(null);
  useEffect(() => {
    let active = true;
    if (uri) NativeImage.getSize(uri).then(size => { if (active) setResult({ uri, ...size }); }).catch(() => { if (active) setResult({ uri, width: 0, height: 0, failed: true }); });
    return () => { active = false; };
  }, [uri]);
  return result?.uri === uri ? result : null;
}
export function KuweCroppedPhoto({ photo, crop = DEFAULT_PHOTO_CROP, onError }: { photo: string; crop?: PhotoCrop; onError?: () => void }) {
  const size = usePhotoSize(photo);
  const [displayedUri, setDisplayedUri] = useState<string | null>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => { if (size?.failed) onError?.(); }, [size?.failed, onError]);
  const placement = size && !size.failed && width > 0 ? photoPlacement(size.width, size.height, width, width / KUWE_POCKET_RATIO, crop) : null;
  return <View onLayout={event => setWidth(event.nativeEvent.layout.width)} style={{ width: '100%', aspectRatio: KUWE_POCKET_RATIO, overflow: 'hidden' }}>
    {!placement || displayedUri !== size?.uri ? <SkeletonBlock style={{position:'absolute',inset:0}} /> : null}
    {placement && size ? <Image source={{ uri: size.uri }} contentFit="fill" recyclingKey={size.uri} transition={0} onDisplay={() => setDisplayedUri(size.uri)} onError={onError} style={{ position: 'absolute', width: placement.width, height: placement.height, left: placement.left, top: placement.top }} /> : null}
  </View>;
}
