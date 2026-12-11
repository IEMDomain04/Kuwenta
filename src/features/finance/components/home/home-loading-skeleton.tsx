import { View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '@/hooks/use-theme';
import { FinanceScreen } from '../shared/ui';
import { KuweSkeleton, SkeletonBlock } from '../shared/loading-skeleton';

/** The initial database load occupies the same frames as the Home screen. */
export function HomeLoadingSkeleton() {
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  return <View testID="home-loading-skeleton" accessibilityLabel="Loading your dashboard" accessibilityRole="progressbar" style={{ flex: 1 }}>
    <FinanceScreen title="Home" headerAccessory={<SkeletonBlock style={{ width: 44, height: 44, borderRadius: 14 }} />}>
      <View style={{ gap: 0 }}>
        <SkeletonBlock style={{ width: '50%', height: 18 * fontScale }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: Math.max(44, 28 * fontScale) }}>
          <SkeletonBlock style={{ flex: 1, height: 28 * fontScale }} />
          <SkeletonBlock style={{ width: 44, height: 44, borderRadius: 22 }} />
        </View>
      </View>
      <LinearGradient colors={[theme.incomeSurface, theme.background]} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={{ borderRadius: 24, alignItems: 'center', padding: 12, gap: 0 }}>
        <View style={{ width: 260, maxWidth: '100%', aspectRatio: 1 / 0.88 }}><KuweSkeleton /></View>
        <View style={{ height: 44, justifyContent: 'center' }}><SkeletonBlock style={{ width: 112, height: 18 * fontScale }} /></View>
      </LinearGradient>
      <View style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>{[0, 1].map(column => <View key={column} style={{ flex: 1, gap: 8 }}>{[0, 1].map(row => <SkeletonBlock key={row} style={{ height: 72, borderRadius: 16 }} />)}</View>)}</View>
      <View style={{ padding: 16, borderRadius: 20, gap: 8, backgroundColor: theme.balanceSurface, boxShadow: theme.cardShadow }}>
        <View style={{ gap: 4 }}>
          <SkeletonBlock style={{ width: '45%', height: 18 * fontScale }} />
          <SkeletonBlock style={{ width: '70%', height: 40 * fontScale }} />
        </View>
        <View style={{ gap: 4 }}>
          <SkeletonBlock style={{ width: '30%', height: 18 * fontScale }} />
          <SkeletonBlock style={{ width: '50%', height: 28 * fontScale }} />
        </View>
        <SkeletonBlock style={{ width: '85%', height: 16 * fontScale }} />
      </View>

      <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16, gap: 4, borderRadius: 20, backgroundColor: theme.backgroundElement, boxShadow: theme.cardShadow }}>
        <SkeletonBlock style={{ width: '40%', height: 44 }} />
        {[0, 1, 2].map(index => <SkeletonBlock key={index} style={{ height: 64 * fontScale, borderRadius: 8 }} />)}
      </View>
      </View>
    </FinanceScreen>
  </View>;
}
