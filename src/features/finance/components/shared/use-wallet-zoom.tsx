import { useRef, useState } from 'react';
import { PanResponder, type GestureResponderEvent } from 'react-native';
import { boundZoom } from '../../domain/kuwe-photo-layout';

/** Bounded gestures shared by photo cropping and open-wallet viewing. */
export function useWalletZoom(limits: (scale: number) => { x: number; y: number }) {
  const [value, setValue] = useState({ scale: 1, x: 0, y: 0 });
  const current = useRef(value);
  const bounds = useRef(limits);
  bounds.current = limits;
  const pan = useRef<ReturnType<typeof PanResponder.create> | null>(null);
  const origin = useRef({ ...value, count: 0, distance: 1, cx: 0, cy: 0 });
  function update(scale: number, x: number, y: number) {
    const safeScale = Math.max(1, Math.min(4, scale));
    current.current = boundZoom(safeScale, x, y, bounds.current(safeScale));
    setValue(current.current);
  }
  function touches(event: GestureResponderEvent) {
    const points = event.nativeEvent.touches;
    if (!points.length) return null;
    const a = points[0], b = points[1] ?? a;
    return { count: points.length, cx: (a.pageX + b.pageX) / 2, cy: (a.pageY + b.pageY) / 2, distance: Math.max(1, Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY)) };
  }
  function rebase(event: GestureResponderEvent) {
    const point = touches(event);
    if (point) origin.current = { ...current.current, ...point };
  }
  if (!pan.current) pan.current = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onStartShouldSetPanResponderCapture: () => true,
    onMoveShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponderCapture: () => true,
    onPanResponderGrant: rebase,
    onPanResponderStart: rebase,
    onPanResponderEnd: rebase,
    onPanResponderMove: event => {
      const point = touches(event); if (!point) return;
      if (point.count !== origin.current.count) { rebase(event); return; }
      const start = origin.current;
      update(start.scale * (point.count > 1 ? point.distance / start.distance : 1), start.x + point.cx - start.cx, start.y + point.cy - start.cy);
    },
    onPanResponderTerminationRequest: () => false,
    onShouldBlockNativeResponder: () => true,
  });
  function zoomBy(delta: number) { update(current.current.scale + delta, current.current.x, current.current.y); }
  return { value, handlers: pan.current.panHandlers, zoomBy, reset: () => update(1, 0, 0) };
}
