import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { Image, type ImageProps } from 'expo-image';

let cachedDuration: number | null = null;

export function useRevealDuration(): number | null {
  const [duration, setDuration] = useState<number | null>(cachedDuration);
  useEffect(() => {
    let active = true, changed = false;
    function update(reduced: boolean) { cachedDuration = reduced ? 0 : 150; setDuration(cachedDuration); }
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', reduced => {
      changed = true; if (active) update(reduced);
    });
    AccessibilityInfo.isReduceMotionEnabled().then(reduced => {
      if (active && !changed) update(reduced);
    }).catch(() => { if (active) update(true); });
    return () => { active = false; listener.remove(); };
  }, []);
  return duration;
}

export function FadingImage(props: ImageProps) {
  const duration = useRevealDuration();
  return <Image {...props} transition={duration ?? 0} />;
}
