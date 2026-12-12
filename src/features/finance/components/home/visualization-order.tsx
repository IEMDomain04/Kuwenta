import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Animated, PanResponder, Pressable, Vibration, View, type ScrollView } from 'react-native';
import { useTheme } from '@/hooks/use-theme';
import { ThemedText } from '@/components/themed-text';
import type { HomeVisualization } from '../../reporting/home-visualizations';

const VISUAL_GAP = 8;
type ScrollArea = {
  ref: RefObject<ScrollView | null>;
  metrics: RefObject<{ top: number; height: number; offset: number; contentHeight: number }>;
};

type Row = { category: HomeVisualization; label: string };
function MovingVisual({ y, active, dragging, order, children }: { y: number; active: boolean; dragging: boolean; order: string; children: ReactNode }) {
  const [position] = useState(() => new Animated.Value(0));
  const previous = useRef(order);
  useLayoutEffect(() => {
    if (!dragging || active || previous.current !== order) { previous.current = order; position.setValue(y); return; }
    const animation = Animated.timing(position, { toValue: y, duration: 160, useNativeDriver: true });
    animation.start(); return () => animation.stop();
  }, [position, y, active, dragging, order]);
  return <Animated.View style={{ transform: [{ translateY: position }], zIndex: active ? 10 : 0, opacity: active ? 0.9 : 1 }}>{children}</Animated.View>;
}

export function VisualizationOrder({ rows, disabled, onReorder, onDraggingChange, renderRow, scroll }: {
  scroll?: ScrollArea; rows: Row[]; disabled: boolean; onReorder: (categories: HomeVisualization[]) => Promise<void>;
  onDraggingChange?: (dragging: boolean) => void; renderRow: (row: Row, onHold: NonNullable<React.ComponentProps<typeof Pressable>['onLongPress']>) => ReactNode;
}) {
  const theme = useTheme();
  type Drag = { token: number; id: HomeVisualization; start: number; dy: number; target: HomeVisualization };
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const [preview, setPreview] = useState<string[] | null>(null);
  const saving = useRef(false);
  const gesture = useRef(0);
  const nodes = useRef<Record<string, View | null>>({});
  const bounds = useRef<Record<string, { top: number; height: number }>>({});
  const finish = useRef<(save: boolean) => void>(() => {});
  const move = useRef<(y: number) => void>(() => {});
  const scrollTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const finger = useRef(0);
  const scrollShift = useRef(0);
  function stopScrolling() {
    if (scrollTimer.current !== null) clearInterval(scrollTimer.current);
    scrollTimer.current = null;
  }
  function startScrolling() {
    if (!scroll) return;
    stopScrolling();
    scrollTimer.current = setInterval(() => {
      if (!dragRef.current) return;
      const area = scroll.metrics.current;
      if (!area.height || !scroll.ref.current) return;
      const edge = Math.min(64, area.height / 4);
      const distance = finger.current - area.top;
      const direction = distance < edge ? -Math.min(1, (edge - distance) / edge) : distance > area.height - edge ? Math.min(1, (distance - area.height + edge) / edge) : 0;
      const offset = Math.max(0, Math.min(Math.max(0, area.contentHeight - area.height), area.offset + direction * 16));
      const delta = offset - area.offset;
      if (!delta) return;
      area.offset = offset;
      scrollShift.current += delta;
      for (const bound of Object.values(bounds.current)) bound.top -= delta;
      scroll.ref.current.scrollTo({ y: offset, animated: false });
      move.current(finger.current);
    }, 32);
  }
  const order = rows.map(row => row.category);
  function reorder(id: HomeVisualization, target: HomeVisualization) {
    if (disabled || saving.current || id === target) return;
    const next: HomeVisualization[] = [...order];
    const from = next.indexOf(id), to = next.indexOf(target);
    if (from < 0 || to < 0) return;
    next.splice(from, 1); next.splice(to, 0, id);
    saving.current = true; setPreview(next);
    void (async () => {
      try { await onReorder(next); }
      catch { /* Keep the draft unchanged and allow another attempt. */ }
      finally { saving.current = false; bounds.current = {}; setPreview(null); }
    })();
  }
  finish.current = save => {
    stopScrolling();
    const current = dragRef.current;
    if (!current) return;
    dragRef.current = null; gesture.current++; setDrag(null); onDraggingChange?.(false); setPreview(null);
    if (save) reorder(current.id, current.target);
  };
  move.current = y => {
    finger.current = y;
    const current = dragRef.current;
    if (!current) return;
    const measured = order.filter(id => bounds.current[id]);
    if (!measured.length) return;
    const target = measured.reduce((best, id) => Math.abs(y - bounds.current[id].top - bounds.current[id].height / 2) < Math.abs(y - bounds.current[best].top - bounds.current[best].height / 2) ? id : best);
    const next: HomeVisualization[] = [...order]; next.splice(next.indexOf(current.id), 1); next.splice(order.indexOf(target), 0, current.id);
    const value = { ...current, dy: y - current.start + scrollShift.current, target };
    dragRef.current = value; setDrag(value); setPreview(next);
  };
  const [pan] = useState(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: () => !!dragRef.current,
    onPanResponderMove: (_event, gesture) => move.current(gesture.moveY),
    onPanResponderRelease: () => finish.current(true),
    onPanResponderTerminate: () => finish.current(false),
    onPanResponderTerminationRequest: () => false,
  }));
  useEffect(() => { if (disabled) finish.current(false); }, [disabled]);
  useEffect(() => () => { stopScrolling(); dragRef.current = null; gesture.current++; onDraggingChange?.(false); }, [onDraggingChange]);
  const projectedTops: Record<string, number> = {};
  let top = bounds.current[order[0]]?.top ?? 0;
  for (const id of preview ?? order) { projectedTops[id] = top; top += (bounds.current[id]?.height ?? 0) + VISUAL_GAP; }
  return <View style={{ gap: VISUAL_GAP }}>
    <View {...pan.panHandlers} onTouchEnd={() => finish.current(true)} onTouchCancel={() => finish.current(false)} style={{ gap: VISUAL_GAP }}>
      {rows.map(row => {
        const active = drag?.id === row.category;
        const hold: NonNullable<React.ComponentProps<typeof Pressable>['onLongPress']> = event => {
          if (disabled || rows.length < 2 || saving.current || dragRef.current) return;
          const current = { token: ++gesture.current, id: row.category, start: event.nativeEvent.pageY, dy: 0, target: row.category };
          finger.current = current.start; scrollShift.current = 0;
          bounds.current = {}; dragRef.current = current; setDrag(current); onDraggingChange?.(true); Vibration.vibrate(15);
          startScrolling();
          for (const [id, node] of Object.entries(nodes.current)) node?.measureInWindow((_x, top, _width, height) => { if (dragRef.current?.token === current.token) bounds.current[id] = { top, height }; });
        };
        return <MovingVisual key={row.category} order={order.join('|')} active={active} dragging={!!drag} y={active ? drag!.dy : drag && preview && bounds.current[row.category] ? projectedTops[row.category] - bounds.current[row.category].top : 0}>
          <Pressable collapsable={false} ref={node => { nodes.current[row.category] = node; }} accessibilityRole="button" accessibilityLabel={row.label} accessibilityHint="Hold and drag to rearrange."
            disabled={disabled} delayLongPress={350} onLongPress={hold}
            accessibilityActions={[{ name: 'increment', label: 'Move later' }, { name: 'decrement', label: 'Move earlier' }]}
            onAccessibilityAction={event => { const next = order[order.indexOf(row.category) + (event.nativeEvent.actionName === 'increment' ? 1 : -1)]; if (next) reorder(row.category, next); }}
            style={{ padding: 16, borderRadius: 16, backgroundColor: active ? theme.backgroundSelected : theme.backgroundElement, borderWidth: 1, borderColor: active ? theme.accent : theme.border, elevation: active ? 8 : 0, transform: [{ scale: active ? 1.025 : 1 }], gap: 6 }}>
            {active ? <ThemedText type="small" themeColor="accent" accessibilityLiveRegion="polite" style={{ position: 'absolute', top: -20, right: 8, fontSize: 10, lineHeight: 16, backgroundColor: theme.backgroundSelected, paddingHorizontal: 6, borderRadius: 6 }}>Move to rearrange</ThemedText> : null}
            {renderRow(row, hold)}
          </Pressable>
        </MovingVisual>;
      })}
    </View>
  </View>;
}
