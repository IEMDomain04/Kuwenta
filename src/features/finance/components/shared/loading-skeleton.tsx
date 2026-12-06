import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/hooks/use-theme';

/** Static placeholders avoid shimmer, timers, and reduced-motion work. */
export function SkeletonBlock({ style }: { style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return <View accessible={false} importantForAccessibility="no" pointerEvents="none" style={[{ borderRadius: 8, backgroundColor: theme.backgroundSelected }, style]} />;
}

export function KuweSkeleton() {
  return <View testID="kuwe-loading-skeleton" accessible={false} importantForAccessibility="no-hide-descendants" pointerEvents="none" style={{ position: 'absolute', inset: 0 }}>
    <SkeletonBlock style={{ position: 'absolute', left: '17%', top: '22%', width: '66%', height: '50%', borderRadius: 20 }} />
    <SkeletonBlock style={{ position: 'absolute', left: '14%', top: '16%', width: '48%', height: '8%', transform: [{ rotate: '-8deg' }] }} />
    <SkeletonBlock style={{ position: 'absolute', left: '30%', top: '74%', width: '12%', height: '8%' }} />
    <SkeletonBlock style={{ position: 'absolute', right: '30%', top: '74%', width: '12%', height: '8%' }} />
  </View>;
}
