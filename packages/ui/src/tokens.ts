// Spec §5 design tokens — exact values. No colours outside this file.
export const colors = {
  light: {
    evergreen: '#1F6F5C',
    coral: '#FF7A59',
    lime: '#C6F24E',
    ink: '#14201C',
    slate: '#5B6B66',
    mist: '#F6F8F4',
    surface: '#FFFFFF',
    line: '#E2E8E4',
    evergreenTint: '#D8F3EA',
    coralTint: '#FFEDE9',
    limeTint: '#F1FBD3',
    fitGood: '#2E9E6B',
    fitGoodTint: '#E6F4EC',
    fitMid: '#F2A93B',
    fitMidTint: '#FDF3E1',
    fitLow: '#C2333F',
    fitLowTint: '#FBEAEA',
    protein: '#E0607E',
    carbs: '#F2B544',
    fat: '#6C8CFF',
    water: '#38BDF8',
  },
  dark: {
    // Same keys as light so components can swap palettes (M10).
    evergreen: '#4FD1A5',
    coral: '#FF8E72',
    lime: '#C6F24E',
    ink: '#E8EEEA',
    slate: '#9AABA5',
    mist: '#0E1513',
    surface: '#17211E',
    line: '#26332E',
    evergreenTint: '#1C3A30',
    coralTint: '#3A2620',
    limeTint: '#2C3616',
    fitGood: '#4FD1A5',
    fitGoodTint: '#17352A',
    fitMid: '#F2A93B',
    fitMidTint: '#3A2E16',
    fitLow: '#FF8E72',
    fitLowTint: '#3A2220',
    protein: '#E0607E',
    carbs: '#F2B544',
    fat: '#6C8CFF',
    water: '#38BDF8',
    // Legacy aliases from the original dark spec.
    background: '#0E1513',
    primary: '#4FD1A5',
    accent: '#FF8E72',
    text: '#E8EEEA',
    textSecondary: '#9AABA5',
  },
} as const;

export type ColorScheme = keyof typeof colors;

export const typography = {
  h1: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 28 },
  h2: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 22 },
  h3: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 18 },
  body: { fontFamily: 'Inter_400Regular', fontSize: 16 },
  bodyMedium: { fontFamily: 'Inter_500Medium', fontSize: 16 },
  small: { fontFamily: 'Inter_400Regular', fontSize: 14 },
  caption: { fontFamily: 'Inter_400Regular', fontSize: 12 },
  numberXL: { fontFamily: 'Inter_600SemiBold', fontSize: 56 },
  numberL: { fontFamily: 'Inter_600SemiBold', fontSize: 40 },
} as const;

export const spacing = [4, 8, 12, 16, 20, 24, 32, 40] as const;
export const screenPadding = 20;
export const radius = { card: 20, button: 14, input: 12, chip: 999 } as const;
export const minTouchTarget = 48;
