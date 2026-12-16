import { palette } from '../../lib/theme';
import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ShapewardWordmark } from '../brand/ShapewardWordmark';

// A1 Splash — centred Shapeward wordmark (Plus Jakarta Sans 700, Ink,
// lime forward arrow in the "w"), tagline below.
// Brief splash: auto-advances to A2, tap skips.
const c = palette;

export function SplashScreen(props: { onDone: () => void }) {
  useEffect(() => {
    const timer = setTimeout(props.onDone, 1600);
    return () => clearTimeout(timer);
  }, []);

  return (
    <SafeAreaView style={styles.screen}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Shapeward. Shape your body, day by day. Continue"
        onPress={props.onDone}
        style={styles.container}
      >
        <ShapewardWordmark size={40} />
        <Text style={styles.tagline}>Shape your body, day by day.</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.mist },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    gap: 12,
  },
  tagline: {
    fontFamily: 'Inter_400Regular',
    fontSize: 16,
    lineHeight: 24,
    color: c.slate,
    textAlign: 'center',
  },
});
