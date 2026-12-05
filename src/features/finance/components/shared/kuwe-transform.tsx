import { useEffect, useRef, type ReactNode } from 'react';
import { AccessibilityInfo, Animated } from 'react-native';

/** Bounce only the draft preview, never the controls or saved preferences. */
export function KuweTransform({ appearance, children }: { appearance: string; children: ReactNode }) {
  const scale = useRef(new Animated.Value(1)).current;
  const previous = useRef(appearance);
  const reducedMotion = useRef(true);
  const animation = useRef<Animated.CompositeAnimation | null>(null);
  useEffect(() => {
    let active = true;
    let changed = false;
    function update(reduced: boolean) {
      reducedMotion.current = reduced;
      if (reduced) { animation.current?.stop(); scale.setValue(1); }
    }
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', reduced => { changed = true; update(reduced); });
    AccessibilityInfo.isReduceMotionEnabled().then(reduced => { if (active && !changed) update(reduced); }).catch(() => {});
    return () => { active = false; listener.remove(); animation.current?.stop(); };
  }, [scale]);
  useEffect(() => {
    if (previous.current === appearance) return;
    previous.current = appearance;
    animation.current?.stop();
    scale.setValue(1);
    if (reducedMotion.current) return;
    animation.current = Animated.sequence([
      Animated.timing(scale, { toValue: 0.92, duration: 80, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, speed: 28, bounciness: 8, useNativeDriver: true }),
    ]);
    animation.current.start();
  }, [appearance, scale]);
  return <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>;
}
