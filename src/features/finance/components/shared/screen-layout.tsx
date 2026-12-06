import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { useTheme } from '@/hooks/use-theme';
import { MaxContentWidth } from '@/constants/theme';
import { SkeletonBlock } from './loading-skeleton';

/** Keep the real screen mounted while its first width-dependent layout settles. */
export function ScreenLayout({ children, title, tabScreen, skeleton = true }: { children: ReactNode; title?: string; tabScreen: boolean; skeleton?: boolean }) {
  const [ready, setReady] = useState(!skeleton);
  const width = useRef(0);
  const frame = useRef<number | null>(null);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; if (frame.current !== null) cancelAnimationFrame(frame.current); };
  }, []);
  function measure(event: LayoutChangeEvent) {
    const next = Math.round(event.nativeEvent.layout.width);
    if (!skeleton || next <= 0 || next === width.current) return;
    width.current = next;
    setReady(false);
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    // Child onLayout updates can affect the following native layout pass.
    frame.current = requestAnimationFrame(() => {
      frame.current = requestAnimationFrame(() => {
        frame.current = null;
        if (active.current) setReady(true);
      });
    });
  }
  return <View testID="screen-layout" onLayout={measure} style={{ flex: 1, minWidth: 0 }}>
    <View testID="screen-content" pointerEvents={ready ? 'auto' : 'none'} accessibilityElementsHidden={!ready} importantForAccessibility={ready ? 'auto' : 'no-hide-descendants'} style={{ flex: 1, opacity: ready ? 1 : 0 }}>{children}</View>
    {!ready ? <ScreenSkeleton title={title} tabScreen={tabScreen} /> : null}
  </View>;
}

function ScreenSkeleton({ title, tabScreen }: { title?: string; tabScreen: boolean }) {
  const theme = useTheme();
  const history = title === 'Transaction history';
  const home = title === 'Home';
  const accounts = title === 'Accounts';
  const plans = title === 'Plans';
  return <View testID="screen-loading-skeleton" accessibilityRole="progressbar" accessibilityLabel={'Loading ' + (title || 'page')} style={{ position: 'absolute', inset: 0, backgroundColor: theme.background, overflow: 'hidden' }}>
    <View style={{ width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: 16, gap: 16 }}>
      <View style={{ height: tabScreen ? 44 : 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <SkeletonBlock style={{ width: '48%', height: 30 }} /><SkeletonBlock style={{ width: 44, height: 44, borderRadius: 14 }} />
      </View>
      {history ? <>
        <View style={{ flexDirection: 'row', gap: 4 }}>{[0, 1, 2, 3].map(key => <SkeletonBlock key={key} style={{ flex: 1, height: 44, borderRadius: 12 }} />)}</View>
        <SkeletonBlock style={{ height: 44, borderRadius: 12 }} />
        <View style={{ gap: 6 }}><View style={{ flexDirection: 'row', gap: 6 }}>{[0, 1, 2].map(key => <SkeletonBlock key={key} style={{ flex: 1, height: 44, borderRadius: 12 }} />)}</View><SkeletonBlock style={{ height: 3 }} /></View>
        {[0, 1, 2, 3].map(key => <SkeletonBlock key={key} style={{ height: 76, borderRadius: 16 }} />)}
      </> : plans ? <>
        <SkeletonBlock style={{ width: '70%', height: 40 }} />
        <View style={{gap:8}}>{[0, 1, 2].map(key => <View key={key} style={{ flexDirection: 'row', gap: 8 }}><SkeletonBlock style={{ flex: 1, height: 64, borderRadius: 14 }} /><SkeletonBlock style={{ flex: 1, height: 64, borderRadius: 14 }} /></View>)}</View>
        <SkeletonBlock style={{ height: 180, borderRadius: 20 }} />
      </> : home || accounts || title === 'Dashboards' ? <>
        {home || title === 'Dashboards' ? <SkeletonBlock style={{ height: home ? 62 : 44 }} /> : null}
        <SkeletonBlock style={{ height: home ? 260 * 0.88 + 68 : accounts ? 146 : 160, borderRadius: 24 }} />
        <SkeletonBlock style={{ height: accounts ? 44 : 92, borderRadius: 20 }} />
        <View style={{ flexDirection: 'row', gap: 8 }}>{(home ? [0,1,2] : [0,1]).map(key=><SkeletonBlock key={key} style={{ flex: 1, height: accounts ? 154 : 88, borderRadius: 16 }} />)}</View>
        <SkeletonBlock style={{ height: 180, borderRadius: 20 }} />
      </> : <>
        {!tabScreen && title !== 'Settings' ? <SkeletonBlock style={{ height: 144, borderRadius: 20 }} /> : null}
        {[0, 1, 2, 3, 4].map(key => <SkeletonBlock key={key} style={{ height: 64, borderRadius: 12 }} />)}
      </>}
    </View>
  </View>;
}
