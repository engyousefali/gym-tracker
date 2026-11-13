export const colors = {
  background: '#0F1113',
  bar: '#15181B', // bottom action bars
  surface: '#1A1D21',
  surface2: '#24282D',
  border: '#2E3338',
  borderStrong: '#3A4046',
  text: '#F2F4F5',
  textSecondary: '#D5DADE',
  muted: '#9AA3AB',
  accent: '#C8F25A',
  onAccent: '#0F1113',
  danger: '#FF8A80',
} as const;

// One family per weight: Android ignores fontWeight for custom fonts.
export const fonts = {
  regular: 'Cairo_400Regular',
  semibold: 'Cairo_600SemiBold',
  bold: 'Cairo_700Bold',
  extrabold: 'Cairo_800ExtraBold',
} as const;
export type FontWeight = keyof typeof fonts;
