import { Text, type TextProps } from 'react-native';

import { colors, fonts, type FontWeight } from '@/theme';

type Props = TextProps & {
  weight?: FontWeight;
  size?: number;
  color?: string;
};

/** Cairo text. Alignment follows the screen's RTL direction (see Screen). */
export function AppText({ weight = 'regular', size = 15, color = colors.text, style, ...rest }: Props) {
  return (
    <Text
      {...rest}
      style={[{ fontFamily: fonts[weight], fontSize: size, color, lineHeight: Math.round(size * 1.5) }, style]}
    />
  );
}
