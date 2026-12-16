import { palette } from '../../lib/theme';
import React, { useMemo, useRef, useState } from 'react';
import {
  Image,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import goalImage from '../../../assets/welcome-goal.png';
import { ShapewardWordmark } from '../brand/ShapewardWordmark';
import nowImage from '../../../assets/welcome-now.png';

// A2 Welcome — pixel-close to Imran's Stitch export a2_welcome.
// Interactive Now/Goal comparison slider, default split 50%, draggable
// between 15% and 85% like the design's range input.
const c = palette;

const MIN_SPLIT = 0.15;
const MAX_SPLIT = 0.85;

export function WelcomeScreen(props: {
  onStart: () => void;
  onSignIn: () => void;
  onContinueAsGuest: () => void;
}) {
  const [split, setSplit] = useState(0.5);
  const [hero, setHero] = useState({ width: 0, height: 0 });
  const heroWidthRef = useRef(0);

  const setSplitFromX = (x: number) => {
    const width = heroWidthRef.current;
    if (width <= 0) return;
    setSplit(Math.min(MAX_SPLIT, Math.max(MIN_SPLIT, x / width)));
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (event) => setSplitFromX(event.nativeEvent.locationX),
        onPanResponderMove: (event) => setSplitFromX(event.nativeEvent.locationX),
      }),
    [],
  );

  const onHeroLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    heroWidthRef.current = width;
    setHero({ width, height });
  };

  const splitX = hero.width * split;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.container}>
        <View style={styles.wordmarkWrap}>
          <ShapewardWordmark size={24} />
        </View>
        <View style={styles.topPillWrap}>
          <View style={styles.topPill}>
            <Text style={styles.topPillText}>Month 1 · Month 3 · Goal</Text>
          </View>
        </View>

        <View
          style={styles.hero}
          onLayout={onHeroLayout}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Compare Now and Goal body"
          accessibilityValue={{ min: 15, max: 85, now: Math.round(split * 100) }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(event) => {
            const delta = event.nativeEvent.actionName === 'increment' ? 0.05 : -0.05;
            setSplit((value) => Math.min(MAX_SPLIT, Math.max(MIN_SPLIT, value + delta)));
          }}
          {...panResponder.panHandlers}
        >
          {/* Goal layer (full bleed) */}
          <Image
            source={goalImage}
            style={styles.heroImage}
            resizeMode="contain"
            accessibilityLabel="Goal body preview"
          />
          {/* Now layer (clipped by slider) */}
          <View style={[styles.nowLayer, { width: splitX }]}>
            <Image
              source={nowImage}
              style={{ width: hero.width, height: hero.height, paddingVertical: 12 }}
              resizeMode="contain"
              accessibilityLabel="Now body preview"
            />
          </View>

          <View style={[styles.labelPill, styles.nowPill]}>
            <Text style={styles.nowPillText}>Now</Text>
          </View>
          <View style={[styles.labelPill, styles.goalPill]}>
            <Text style={styles.goalPillText}>Goal</Text>
          </View>

          <View style={[styles.handle, { left: splitX - 20 }]} pointerEvents="none">
            <View style={styles.handleCircle}>
              <View style={styles.dragDots}>
                {[0, 1, 2].map((row) => (
                  <View key={row} style={styles.dragDotRow}>
                    <View style={styles.dragDot} />
                    <View style={styles.dragDot} />
                  </View>
                ))}
              </View>
            </View>
            <View style={styles.dragPill}>
              <Text style={styles.dragPillText}>drag</Text>
            </View>
          </View>
        </View>

        <View style={styles.copyBlock}>
          <View style={styles.copyText}>
            <Text style={styles.headline}>See who you&apos;re becoming.</Text>
            <Text style={styles.sub}>
              Other apps count your calories. Shapeward shows you your future body and tells you what
              to eat next.
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Start my journey"
            onPress={props.onStart}
            style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}
          >
            <Text style={styles.ctaText}>Start my journey</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="I already have an account"
            onPress={props.onSignIn}
            style={styles.textButton}
          >
            <Text style={styles.textButtonText}>I already have an account</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Continue without an account"
            onPress={props.onContinueAsGuest}
            style={styles.guestButton}
          >
            <Text style={styles.guestButtonText}>Continue without an account</Text>
          </Pressable>

          <Text style={styles.caption}>
            A motivational projection based on your data. Real results vary.
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const labelSm = {
  fontFamily: 'Inter_500Medium',
  fontSize: 12,
  lineHeight: 16,
  letterSpacing: 0.1,
} as const;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.mist },
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 24,
    justifyContent: 'space-between',
    gap: 16,
  },
  wordmarkWrap: { alignItems: 'center' },
  topPillWrap: { alignItems: 'center' },
  topPill: {
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  topPillText: { ...labelSm, color: c.evergreen },
  hero: {
    flex: 1,
    minHeight: 280,
    borderRadius: 20,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.line,
    overflow: 'hidden',
    shadowColor: c.ink,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 1,
  },
  heroImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    paddingVertical: 12,
  },
  nowLayer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
    backgroundColor: c.surface,
    borderRightWidth: 2,
    borderRightColor: c.lime,
  },
  labelPill: {
    position: 'absolute',
    top: 12,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  nowPill: {
    left: 12,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderWidth: 1,
    borderColor: c.line,
  },
  nowPillText: { ...labelSm, color: c.ink },
  goalPill: { right: 12, backgroundColor: c.evergreen },
  goalPillText: { ...labelSm, color: '#FFFFFF' },
  handle: {
    position: 'absolute',
    top: '50%',
    marginTop: -34,
    width: 40,
    alignItems: 'center',
    gap: 4,
    zIndex: 10,
  },
  handleCircle: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: c.lime,
    borderWidth: 2,
    borderColor: c.surface,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: c.ink,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 3,
  },
  dragDots: { gap: 3 },
  dragDotRow: { flexDirection: 'row', gap: 3 },
  dragDot: { width: 3, height: 3, borderRadius: 999, backgroundColor: c.ink },
  dragPill: {
    borderRadius: 999,
    backgroundColor: 'rgba(20,32,28,0.8)',
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  dragPillText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.1,
    color: '#FFFFFF',
  },
  copyBlock: { gap: 12, alignItems: 'stretch' },
  copyText: { gap: 4 },
  headline: {
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.35,
    color: c.ink,
    textAlign: 'center',
  },
  sub: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: c.slate,
    textAlign: 'center',
  },
  cta: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: c.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaPressed: { opacity: 0.85 },
  ctaText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 15,
    lineHeight: 20,
    color: c.ink,
  },
  textButton: { minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  textButtonText: { ...labelSm, color: c.evergreen },
  guestButton: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: c.evergreen,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestButtonText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 15,
    lineHeight: 20,
    color: c.evergreen,
  },
  caption: {
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.1,
    color: c.slate,
    textAlign: 'center',
  },
});
