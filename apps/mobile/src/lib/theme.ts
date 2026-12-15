import { colors } from '@nextme/ui';

// Light mode always (Imran, 15 Dec 2026): the Stitch design system is the
// light Mist/Evergreen/Coral palette, so the app ignores the phone's system
// theme. Dark tokens remain in @nextme/ui if a toggle is added later.

export type Palette = typeof colors.light;

export const palette: Palette = colors.light;

export function isDarkScheme(): boolean {
  return false;
}
