import { View } from 'react-native';

import { colors } from '@/theme';

type Direction = 'right' | 'left' | 'up' | 'down';

const ROTATION: Record<Direction, string> = {
  right: '45deg',
  down: '135deg',
  left: '225deg',
  up: '-45deg',
};

/**
 * Line chevron drawn with borders, so no icon/SVG dependency is needed. `direction: 'ltr'` keeps the
 * RTL screen from swapping its right border to the left, which would turn every arrow by 90°.
 */
export function Chevron({ direction, size = 10, color = colors.text }: { direction: Direction; size?: number; color?: string }) {
  return (
    <View
      style={{
        direction: 'ltr',
        width: size,
        height: size,
        borderTopWidth: 2,
        borderRightWidth: 2,
        borderColor: color,
        transform: [{ rotate: ROTATION[direction] }],
      }}
    />
  );
}

export function CheckIcon({ size = 30, color = colors.onAccent }: { size?: number; color?: string }) {
  return (
    <View
      style={{
        direction: 'ltr', // see Chevron
        width: size * 0.45,
        height: size * 0.8,
        borderBottomWidth: 3,
        borderRightWidth: 3,
        borderColor: color,
        marginTop: -size * 0.15,
        transform: [{ rotate: '45deg' }],
      }}
    />
  );
}

export function CloseIcon({ size = 16, color = colors.text }: { size?: number; color?: string }) {
  const bar = { position: 'absolute' as const, width: size, height: 2, borderRadius: 1, backgroundColor: color };
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={[bar, { transform: [{ rotate: '45deg' }] }]} />
      <View style={[bar, { transform: [{ rotate: '-45deg' }] }]} />
    </View>
  );
}
