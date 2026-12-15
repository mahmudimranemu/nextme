import { palette } from '../../lib/theme';
import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

// A1 Splash — Stitch export a1_splash: centred NextMe wordmark (Plus Jakarta
// Sans 40/46 bold, Ink) with a lime upward arrow on the M, tagline below.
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
        accessibilityLabel="NextMe. See who you're becoming. Continue"
        onPress={props.onDone}
        style={styles.container}
      >
        <View style={styles.wordmark}>
          <Text style={styles.wordmarkText}>Next</Text>
          <View>
            <Text style={styles.wordmarkText}>M</Text>
            <Svg width={16} height={16} viewBox="0 0 20 20" style={styles.arrow}>
              <Path
                d="M5 14L14 5M14 5H7.5M14 5V11.5"
                stroke={c.lime}
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            </Svg>
          </View>
          <Text style={[styles.wordmarkText, styles.wordmarkE]}>e</Text>
        </View>
        <Text style={styles.tagline}>See who you&apos;re becoming.</Text>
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
  wordmark: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  wordmarkText: {
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 40,
    lineHeight: 46,
    letterSpacing: -0.6,
    color: c.ink,
  },
  wordmarkE: { marginLeft: -6 },
  arrow: { position: 'absolute', right: -10, top: 2 },
  tagline: {
    fontFamily: 'Inter_400Regular',
    fontSize: 16,
    lineHeight: 24,
    color: c.slate,
    textAlign: 'center',
  },
});
