import { useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { colors } from '@/theme';

import { AppText } from './AppText';

/** 1, 2 or 5 × 10^n step giving about `target` intervals between min and max. */
function niceTicks(min: number, max: number, target = 3): number[] {
  if (min === max) {
    const pad = Math.max(1, Math.abs(min) * 0.1);
    min -= pad;
    max += pad;
  }
  const raw = (max - min) / target;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw;
  const ticks: number[] = [];
  for (let v = Math.floor(min / step) * step; v <= max + step * 0.001; v += step) ticks.push(Number(v.toFixed(6)));
  if (ticks[ticks.length - 1] < max) ticks.push(ticks[ticks.length - 1] + step);
  return ticks;
}

const fmt = (n: number) => String(Math.round(n * 10) / 10);

const PLOT_HEIGHT = 170;
const AXIS_WIDTH = 36;
const PAD = 10;

export type LinePoint = { label: string; value: number; detail?: string };

/**
 * Single-series line chart. Tap or drag across it to read any point (defaults to the latest).
 * Laid out left-to-right (time axis) inside the RTL app.
 */
export function LineChart({
  points,
  unitLabel,
  formatValue = fmt,
}: {
  points: LinePoint[];
  unitLabel: string;
  /** How values (readout and axis) are written, e.g. seconds as mm:ss. */
  formatValue?: (n: number) => string;
}) {
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const active = selected ?? points.length - 1;

  const values = points.map((p) => p.value);
  const ticks = niceTicks(Math.min(...values), Math.max(...values));
  const lo = ticks[0];
  const hi = ticks[ticks.length - 1];

  const plotW = Math.max(0, width - AXIS_WIDTH - PAD * 2);
  const x = (i: number) => AXIS_WIDTH + PAD + (points.length === 1 ? plotW / 2 : (i / (points.length - 1)) * plotW);
  const y = (v: number) => PAD + (1 - (v - lo) / (hi - lo)) * (PLOT_HEIGHT - PAD * 2);

  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const showDots = points.length <= 24;

  const pick = (e: GestureResponderEvent) => {
    if (points.length < 2) return;
    const rel = (e.nativeEvent.locationX - AXIS_WIDTH - PAD) / plotW;
    setSelected(Math.max(0, Math.min(points.length - 1, Math.round(rel * (points.length - 1)))));
  };

  const cur = points[active];

  return (
    <View>
      <View style={styles.readout}>
        <AppText weight="extrabold" size={24}>
          {formatValue(cur.value)} {unitLabel}
        </AppText>
        <AppText size={13} color={colors.muted}>
          {[cur.label, cur.detail].filter(Boolean).join(' · ')}
        </AppText>
      </View>

      <View
        style={styles.ltr}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={pick}
        onResponderMove={pick}
        onResponderTerminationRequest={() => true}
        accessibilityLabel={`رسم بياني: من ${formatValue(values[0])} لـ ${formatValue(values[values.length - 1])} ${unitLabel}`}
      >
        {width > 0 ? (
          <Svg width={width} height={PLOT_HEIGHT}>
            {ticks.map((t) => (
              <Line
                key={t}
                x1={AXIS_WIDTH}
                x2={width}
                y1={y(t)}
                y2={y(t)}
                stroke={colors.border}
                strokeWidth={1}
              />
            ))}
            <Line x1={x(active)} x2={x(active)} y1={PAD} y2={PLOT_HEIGHT - PAD} stroke={colors.borderStrong} strokeWidth={1} />
            <Path d={path} stroke={colors.accent} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            {showDots
              ? points.map((p, i) => <Circle key={i} cx={x(i)} cy={y(p.value)} r={3} fill={colors.accent} />)
              : null}
            {/* Selected point: 8px marker with a 2px surface ring. */}
            <Circle cx={x(active)} cy={y(cur.value)} r={6} fill={colors.accent} stroke={colors.surface} strokeWidth={2} />
          </Svg>
        ) : (
          <View style={{ height: PLOT_HEIGHT }} />
        )}
        {width > 0
          ? ticks.map((t) => (
              <AppText key={t} size={11} color={colors.muted} style={[styles.yLabel, { top: y(t) - 9 }]}>
                {formatValue(t)}
              </AppText>
            ))
          : null}
        <View style={[styles.xLabels, { paddingLeft: AXIS_WIDTH }]}>
          <AppText size={11} color={colors.muted}>
            {points[0].label}
          </AppText>
          {points.length > 1 ? (
            <AppText size={11} color={colors.muted}>
              {points[points.length - 1].label}
            </AppText>
          ) : null}
        </View>
      </View>
    </View>
  );
}

/** Small column chart with a value on each bar (few bars, e.g. months). */
export function BarChart({ bars }: { bars: { label: string; value: number }[] }) {
  const maxValue = Math.max(1, ...bars.map((b) => b.value));
  const height = 110;
  return (
    <View style={[styles.ltr, styles.bars]}>
      {bars.map((b, i) => (
        <View key={i} style={styles.barCol} accessibilityLabel={`${b.label}: ${b.value}`}>
          <AppText weight="bold" size={12} color={b.value ? colors.text : colors.muted}>
            {b.value}
          </AppText>
          <View style={[styles.barTrack, { height }]}>
            <View
              style={[
                styles.bar,
                { height: b.value ? Math.max(4, (b.value / maxValue) * height) : 0 },
                i === bars.length - 1 && styles.barCurrent,
              ]}
            />
          </View>
          <AppText size={11} color={colors.muted}>
            {b.label}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  ltr: {
    direction: 'ltr',
  },
  readout: {
    marginBottom: 6,
  },
  yLabel: {
    position: 'absolute',
    left: 0,
    width: AXIS_WIDTH - 6,
    textAlign: 'right',
    lineHeight: 18,
  },
  xLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: PAD,
  },
  bars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2, // surface gap between adjacent bars
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  barTrack: {
    width: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  bar: {
    width: '70%',
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    backgroundColor: colors.accent,
    opacity: 0.55,
  },
  barCurrent: {
    opacity: 1,
  },
});
