import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#000000',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
    accent: '#7C93F5',
    accentDark: '#1E2542',
    border: '#D4D6DC',
    warningBg: '#FEF7E6',
    warningBorder: '#D99B26',
    warningText: '#92600A',
    dangerBorder: '#E5484D',
    dangerText: '#CE2C31',
  },
  dark: {
    text: '#FFFFFF',
    background: '#121212',
    backgroundElement: '#1E1E1E',
    backgroundSelected: '#252B42',
    textSecondary: '#9BA1A6',
    accent: '#8298F8',
    accentDark: '#1C223B',
    border: '#2E3035',
    warningBg: '#262014',
    warningBorder: '#6E531E',
    warningText: '#E2B459',
    dangerBorder: '#5C2428',
    dangerText: '#E57373',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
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
