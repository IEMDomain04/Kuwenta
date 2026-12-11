import { useRef, useState } from 'react';
import { PanResponder, type GestureResponderEvent } from 'react-native';
import { boundZoom } from '../../domain/kuwe-photo-layout';

/** Bounded pinch, drag and double-tap gestures for the open wallet. */
export function useWalletZoom(limits: (scale: number) => { x: number; y: number }) {
  const [value, setValue] = useState({ scale: 1, x: 0, y: 0 });
  const current = useRef(value);
  const bounds = useRef(limits);
  bounds.current = limits;
  const pan = useRef<ReturnType<typeof PanResponder.create> | null>(null);
  const origin = useRef({ ...value, count: 0, distance: 1, cx: 0, cy: 0 });
  const lastTap = useRef<{ time: number; x: number; y: number } | null>(null);
  const tap = useRef({ time: 0, x: 0, y: 0, valid: false });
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
  function toggleZoom() { lastTap.current = null; update(current.current.scale > 1 ? 1 : 2, 0, 0); }
  if (!pan.current) pan.current = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onStartShouldSetPanResponderCapture: () => true,
    onMoveShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponderCapture: () => true,
    onPanResponderGrant: event => {
      rebase(event);
      const point = touches(event);
      tap.current = { time: Date.now(), x: point?.cx ?? 0, y: point?.cy ?? 0, valid: point?.count === 1 };
    },
    onPanResponderStart: event => {
      rebase(event);
      if (event.nativeEvent.touches.length > 1) { tap.current.valid = false; lastTap.current = null; }
    },
    onPanResponderEnd: rebase,
    onPanResponderMove: event => {
      const point = touches(event); if (!point) return;
      if (point.count > 1 || Math.hypot(point.cx - tap.current.x, point.cy - tap.current.y) > 8) {
        tap.current.valid = false; lastTap.current = null;
      }
      if (point.count !== origin.current.count) { rebase(event); return; }
      const start = origin.current;
      update(start.scale * (point.count > 1 ? point.distance / start.distance : 1), start.x + point.cx - start.cx, start.y + point.cy - start.cy);
    },
    onPanResponderRelease: () => {
      const now = Date.now(), gesture = tap.current, previous = lastTap.current;
      if (!gesture.valid || now - gesture.time > 250) { lastTap.current = null; return; }
      if (previous && now - previous.time <= 300 && Math.hypot(gesture.x - previous.x, gesture.y - previous.y) <= 24) toggleZoom();
      else lastTap.current = { time: now, x: gesture.x, y: gesture.y };
      gesture.valid = false;
    },
    onPanResponderTerminate: () => { tap.current.valid = false; lastTap.current = null; },
    onPanResponderTerminationRequest: () => false,
    onShouldBlockNativeResponder: () => true,
  });
  function zoomBy(delta: number) { update(current.current.scale + delta, current.current.x, current.current.y); }
  return { value, handlers: pan.current.panHandlers, zoomBy, toggleZoom, reset: () => { lastTap.current = null; update(1, 0, 0); } };
}
