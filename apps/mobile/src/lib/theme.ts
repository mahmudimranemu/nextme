import { colors } from '@shapeward/ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Light mode always (Imran, 15 Dec 2026): the Stitch design system is the
// light Mist/Evergreen/Coral palette, so the app ignores the phone's system
// theme. Dark tokens remain in @shapeward/ui if a toggle is added later.

export type Palette = typeof colors.light;

export const palette: Palette = colors.light;

export function isDarkScheme(): boolean {
  return false;
}

/**
 * Bottom system inset (Android 3-button/gesture nav bar, iOS home indicator).
 * Add this to design bottom padding on every bottom-anchored element so
 * buttons never sit under the phone's navigation buttons (Galaxy S23 FE).
 */
export function useBottomInset(): number {
  return useSafeAreaInsets().bottom;
}
