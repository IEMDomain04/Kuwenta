import { useCallback, useState } from 'react';
import { AccessibilityInfo, AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import type { KuweExpression } from './kuwe-image';

const poses: KuweExpression[] = ['friendly', 'waving', 'celebrating', 'coin-wink', 'holding-coin', 'thinking'];

/** Rotate only while Home is visible; no background work or changes to the saved pose. */
export function useHomeKuwePose(enabled: boolean, savedPose: KuweExpression = 'friendly'): KuweExpression {
  const [pose, setPose] = useState<KuweExpression>(savedPose);
  useFocusEffect(useCallback(() => {
    setPose(savedPose);
    if (!enabled) return;
    let focused = true;
    let foreground = AppState.currentState === 'active';
    let reduced = true;
    let motionChanged = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    function stop() {
      if (timer !== undefined) clearInterval(timer);
      timer = undefined;
    }
    function sync() {
      stop();
      if (!focused || !foreground || reduced) return;
      timer = setInterval(() => setPose(previous => {
        const choices = poses.filter(item => item !== previous);
        return choices[Math.floor(Math.random() * choices.length)];
      }), 16000);
    }
    const app = AppState.addEventListener('change', state => { foreground = state === 'active'; sync(); });
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', value => {
      motionChanged = true; reduced = value; sync();
    });
    AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (!focused || motionChanged) return;
      reduced = value; sync();
    }).catch(() => {});
    return () => { focused = false; stop(); app.remove(); motion.remove(); };
  }, [enabled, savedPose]));
  return pose;
}
