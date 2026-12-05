import { useEffect, useRef, type ReactNode } from 'react';
import { AccessibilityInfo, Animated } from 'react-native';

/** One short entrance; reduced motion and unmounting stop it immediately. */
export function KuweEntrance({ children }: { children: ReactNode }) {
  const progress = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    let active = true;
    const show = () => { progress.stopAnimation(); progress.setValue(1); };
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', reduced => { if (reduced) show(); });
    AccessibilityInfo.isReduceMotionEnabled().then(reduced => {
      if (!active || reduced) return;
      progress.setValue(0);
      Animated.timing(progress, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    }).catch(() => { if (active) show(); });
    return () => { active = false; subscription.remove(); progress.stopAnimation(); };
  }, [progress]);
  return <Animated.View style={{ width: '100%', alignItems: 'center', opacity: progress, transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>{children}</Animated.View>;
}
