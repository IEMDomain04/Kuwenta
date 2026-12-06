import { useEffect, useRef, type ReactNode } from 'react';
import { AccessibilityInfo, Animated } from 'react-native';

/** Keep Kuwe visible in its final position; only soften the initial reveal. */
export function KuweEntrance({ children }: { children: ReactNode }) {
  const progress = useRef(new Animated.Value(0.85)).current;
  useEffect(() => {
    let active = true;
    const show = () => { progress.stopAnimation(); progress.setValue(1); };
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', reduced => { if (reduced) show(); });
    AccessibilityInfo.isReduceMotionEnabled().then(reduced => {
      if (!active) return;
      if (reduced) { show(); return; }
      Animated.timing(progress, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    }).catch(() => { if (active) show(); });
    return () => { active = false; subscription.remove(); progress.stopAnimation(); };
  }, [progress]);
  return <Animated.View style={{ width: '100%', alignItems: 'center', opacity: progress }}>{children}</Animated.View>;
}
