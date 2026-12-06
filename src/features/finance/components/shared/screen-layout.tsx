import { useContext, useEffect, useRef, type ReactNode } from 'react';
import { Animated } from 'react-native';
import { NavigationContext } from 'expo-router/react-navigation';
import { useRevealDuration } from './image-reveal';

/** Fade on tab focus without remounting content or showing loading placeholders. */
export function ScreenLayout({ children, animate = true }: { children: ReactNode; animate?: boolean }) {
  const duration = useRevealDuration();
  const navigation = useContext(NavigationContext);
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    let animation: Animated.CompositeAnimation | undefined;
    function stop() { animation?.stop(); opacity.setValue(1); }
    function show() {
      stop();
      if (!animate || !duration) return;
      opacity.setValue(0.85);
      animation = Animated.timing(opacity, { toValue: 1, duration, useNativeDriver: true });
      animation.start();
    }
    if (!navigation || !animate) { stop(); return; }
    const focus = navigation.addListener('focus', show);
    const blur = navigation.addListener('blur', stop);
    if (navigation.isFocused()) show();
    return () => { focus(); blur(); stop(); };
  }, [duration, navigation, opacity, animate]);
  return <Animated.View testID="screen-content" style={{ flex: 1, minWidth: 0, opacity }}>{children}</Animated.View>;
}
