import { colors } from '@nextme/ui';
import { Appearance } from 'react-native';

// M10 dark mode: `palette` is a live proxy over the light/dark token sets.
// Inline styles read the current scheme on every render; StyleSheet.create
// blocks capture the scheme at module load, so dark is fully correct on
// launch and a live system-theme switch applies completely after restart
// (root layout remounts on scheme change for inline styles + chrome).

export type Palette = typeof colors.light;

export const palette: Palette = new Proxy(colors.light, {
  get(_target, prop: string) {
    const scheme = Appearance.getColorScheme() === 'dark' ? colors.dark : colors.light;
    return (scheme as Record<string, string>)[prop];
  },
}) as Palette;

export function isDarkScheme(): boolean {
  return Appearance.getColorScheme() === 'dark';
}
