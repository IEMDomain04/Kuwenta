/** Shared Kuwenta colors for light and dark appearance. */

import '@/global.css';

import { Platform } from 'react-native';

// Neutral surfaces keep green focused on actions and financial indicators.
const palette = {
  text: '#17221B', background: '#E2E8DF', backgroundElement: '#FAFBF7', backgroundInput: '#F0F3EE',
  backgroundSelected: '#D7E5D5', textSecondary: '#536157',
  accent: '#477A50', accentPressed: '#365F3E', onAccent: '#FFFFFF',
  navy: '#314C60', secondary: '#456579', budget: '#8B5263', navigationInactive: '#58665C',
  expectedIncome: '#456579', paymentsDue: '#85601D', transfer: '#32666A', savings: '#705181',
  transferSurface: '#E6F0EF', savingsSurface: '#EEE7F2',
  income: '#406E48', expense: '#B74450', border: '#C9D3C7', controlBorder: '#748476',
  incomeSurface: '#EDF3EC', incomeEnd: '#DFEBDF',
  expenseSurface: '#FAEFF0', expenseEnd: '#F1DDE0', balanceEnd: '#456579',
  warning: '#85601D', warningSurface: '#FAF3E3',
  success: '#406E48', successSurface: '#EDF3EC',
  info: '#456579', infoSurface: '#EEF3F6',
  error: '#B74450', errorSurface: '#FAEFF0',
  secondaryBackground: '#DDE3DC',
  disabledBackground: '#EDF0EC', disabledText: '#58665C',
  balanceSurface: '#E3EDDF', paymentsDueSurface: '#F5E9DD', expectedIncomeSurface: '#E7F0E2',
  cardShadow: '0 2px 8px rgba(23, 34, 27, 0.07)',
  overlay: '#17221B66',
} as const;
const darkPalette = {
  text: '#EDF2ED', background: '#111713', backgroundElement: '#1C2620', backgroundInput: '#1C2620',
  backgroundSelected: '#2B4032', textSecondary: '#B2BDB4',
  accent: '#9BC5A0', accentPressed: '#83AF89', onAccent: '#132217',
  navy: '#ADC0D2', secondary: '#A3BDCF', budget: '#C9A2AD', navigationInactive: '#B2BDB4',
  expectedIncome: '#A3BDCF', paymentsDue: '#DCC38E', transfer: '#9FC8C4', savings: '#C7ADD9',
  transferSurface: '#233936', savingsSurface: '#302639',
  income: '#9BC5A0', expense: '#ECA0A8', border: '#344239', controlBorder: '#718476',
  incomeSurface: '#25382B', incomeEnd: '#2D4233',
  expenseSurface: '#38292E', expenseEnd: '#443035', balanceEnd: '#2B3B48',
  warning: '#DCC38E', warningSurface: '#352F23',
  success: '#9BC5A0', successSurface: '#25382B',
  info: '#A3BDCF', infoSurface: '#27343F',
  error: '#ECA0A8', errorSurface: '#38292E',
  balanceSurface: '#1C2620', paymentsDueSurface: '#1C2620', expectedIncomeSurface: '#1C2620',
  cardShadow: 'none',
  secondaryBackground: '#334038',
  disabledBackground: '#29342D', disabledText: '#A4B1A7', overlay: '#00000099',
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
