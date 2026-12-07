import { useEffect, useRef } from 'react';
import { Animated, type ViewProps } from 'react-native';
import { useRevealDuration } from './image-reveal';

/** Animate presentation only; fields and saved step state stay mounted. */
export function StepReveal({ changeKey, mascot = false, style, ...props }: ViewProps & { changeKey: string; mascot?: boolean }) {
  const duration = useRevealDuration();
  const opacity = useRef(new Animated.Value(1)).current;
  const offset = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    opacity.setValue(1); offset.setValue(0);
    if (!duration) return;
    opacity.setValue(0.85);
    const fade = Animated.timing(opacity, { toValue: 1, duration, useNativeDriver: true });
    if (!mascot) { fade.start(); return () => { fade.stop(); opacity.setValue(1); }; }
    offset.setValue(8);
    const entrance = Animated.parallel([fade, Animated.spring(offset, { toValue: 0, speed: 28, bounciness: 3, useNativeDriver: true })]);
    entrance.start();
    return () => { entrance.stop(); opacity.setValue(1); offset.setValue(0); };
  }, [changeKey, mascot, duration, opacity, offset]);
  return <Animated.View {...props} style={[style, { opacity, transform: [{ translateY: offset }] }]} />;
}
