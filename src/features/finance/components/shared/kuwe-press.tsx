import { useEffect, useRef, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Pressable, View } from 'react-native';

/** Finish one short press bounce before opening customization. */
export function KuwePress({ onPress, children }: { onPress?: () => void; children: ReactNode }) {
  const scale = useRef(new Animated.Value(1)).current;
  const reduced = useRef(true);
  const active = useRef(true);
  const pending = useRef(false);
  const action = useRef(onPress);
  action.current = onPress;
  const animation = useRef<Animated.CompositeAnimation | null>(null);
  function finish() {
    if (!active.current || !pending.current) return;
    pending.current = false; scale.setValue(1); action.current?.();
  }
  useEffect(() => {
    active.current = true;
    let changed = false;
    function update(value: boolean) {
      reduced.current = value;
      if (value) {
        const open = pending.current;
        pending.current = false;
        animation.current?.stop(); scale.setValue(1);
        if (open && active.current) action.current?.();
      }
    }
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', value => { changed = true; update(value); });
    AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active.current && !changed) update(value); }).catch(() => {});
    return () => { active.current = false; pending.current = false; listener.remove(); animation.current?.stop(); };
  }, [scale]);
  function press() {
    if (!action.current || pending.current) return;
    if (reduced.current) { action.current(); return; }
    pending.current = true;
    animation.current = Animated.sequence([
      Animated.timing(scale, { toValue: 0.93, duration: 80, useNativeDriver: true }),
      Animated.timing(scale, { toValue: 1.04, duration: 110, useNativeDriver: true }),
      Animated.timing(scale, { toValue: 1, duration: 90, useNativeDriver: true }),
    ]);
    animation.current.start(({ finished }) => { if (finished) finish(); else pending.current = false; });
  }
  if (!onPress) return <View style={{ flex: 1 }}>{children}</View>;
  return <Pressable accessibilityRole="button" accessibilityLabel="Customize Kuwe appearance" disabled={!onPress} onPress={press} style={{ flex: 1 }}>
    <Animated.View style={{ flex: 1, transform: [{ scale }] }}>{children}</Animated.View>
  </Pressable>;
}
