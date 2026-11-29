/** Shared Kuwenta colors for light and dark appearance. */

import '@/global.css';

import { Platform } from 'react-native';

// Neutral surfaces keep green focused on actions and financial indicators.
const palette = {
  text: '#17221B', background: '#F6F8F5', backgroundElement: '#FFFFFF',
  backgroundSelected: '#DFEBDF', textSecondary: '#58665C',
  accent: '#477A50', accentPressed: '#365F3E', onAccent: '#FFFFFF',
  navy: '#314C60', secondary: '#456579', budget: '#466D70', navigationInactive: '#58665C',
  income: '#416F49', expense: '#B74450', border: '#D7E0D6', controlBorder: '#7D8D80',
  incomeSurface: '#EDF3EC', incomeEnd: '#DFEBDF',
  expenseSurface: '#FAEFF0', expenseEnd: '#F1DDE0', balanceEnd: '#456579',
  warning: '#85601D', warningSurface: '#FAF3E3',
  success: '#416F49', successSurface: '#EDF3EC',
  info: '#456579', infoSurface: '#EEF3F6',
  error: '#B74450', errorSurface: '#FAEFF0',
  disabledBackground: '#EDF0EC', disabledText: '#58665C',
  overlay: '#17221B66',
} as const;
const darkPalette = {
  text: '#F1F7F3', background: '#0C1711', backgroundElement: '#192A21',
  backgroundSelected: '#264937', textSecondary: '#B8CDC0',
  accent: '#74DCA6', accentPressed: '#54C88D', onAccent: '#082417',
  navy: '#ADC9FF', secondary: '#92BDFA', budget: '#7FD3E1', navigationInactive: '#ADC4B5',
  income: '#74DCA6', expense: '#FF91A1', border: '#728E7D', controlBorder: '#728E7D',
  incomeSurface: '#203F2E', incomeEnd: '#294C37',
  expenseSurface: '#42252E', expenseEnd: '#502D37', balanceEnd: '#25415C',
  warning: '#F4CF7C', warningSurface: '#3C311D',
  success: '#74DCA6', successSurface: '#203F2E',
  info: '#92BDFA', infoSurface: '#203347',
  error: '#FF91A1', errorSurface: '#42252E',
  disabledBackground: '#29382F', disabledText: '#9EB2A5', overlay: '#00000099',
} as const;
export const Colors = { light: palette, dark: darkPalette } as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
