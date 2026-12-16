import { palette } from '../../lib/theme';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

// Shapeward wordmark (Imran, 16 Dec 2026): Plus Jakarta Sans 700, Ink,
// with a small lime forward-pointing arrow built into the "w".
// Placeholder until final logo files arrive — swap assets in
// apps/mobile/assets/brand/ (see README there) and/or this component.
const c = palette;

export function ShapewardWordmark(props: {
  /** Font size of the wordmark text. Default 40 (splash). */
  size?: number;
  /** Text colour; defaults to Ink. Use white on evergreen/dark surfaces. */
  color?: string;
}) {
  const size = props.size ?? 40;
  const color = props.color ?? c.ink;
  const arrowW = size * 0.44;
  const arrowH = size * 0.27;
  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole="image"
      accessibilityLabel="Shapeward"
    >
      <Text style={[styles.text, { fontSize: size, lineHeight: size * 1.15, color }]}>
        Shape
      </Text>
      <View>
        <Text style={[styles.text, { fontSize: size, lineHeight: size * 1.15, color }]}>w</Text>
        <Svg
          width={arrowW}
          height={arrowH}
          viewBox="0 0 44 27"
          style={[styles.arrow, { top: size * 0.16, left: size * 0.18 }]}
        >
          <Polygon
            points="0,9.5 24.6,9.5 24.6,0 44,13.5 24.6,27 24.6,17.5 0,17.5"
            fill={c.lime}
          />
        </Svg>
      </View>
      <Text style={[styles.text, { fontSize: size, lineHeight: size * 1.15, color }]}>ard</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  text: {
    fontFamily: 'PlusJakartaSans_700Bold',
    letterSpacing: -0.6,
  },
  arrow: { position: 'absolute' },
});
