import {
  bmi,
  buildTimeline,
  canUse,
  daysUntil,
  paceUpdate,
  project,
  twoFuturesDates,
  weightAtScrub,
  whyItChanged,
  type AvatarConfig,
} from '@shapeward/domain';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Silhouette } from '../onboarding/components';
import { Icon, t } from '../onboarding/stitch';
import { c, card, limeSoft } from '../today/components';
import { useTodayStore } from '../today/store';
import { useToday } from '../today/useToday';

// F1 free preview / F2 premium live projection / F3 two futures /
// F4-F5 weekly pace update. AvatarRenderer is the drop-in point for the
// future 3D GLB morph renderer; today it renders the 2D silhouette whose
// width follows the domain BMI->morph mapping. Always labelled a
// motivational projection, never a prediction.

export interface AvatarRendererProps {
  avatar: AvatarConfig;
  bmiValue: number;
  size?: number;
}

export function AvatarRenderer(props: AvatarRendererProps) {
  return <Silhouette avatar={props.avatar} bmiValue={props.bmiValue} size={props.size} />;
}

const DEFAULT_AVATAR: AvatarConfig = {
  sexBase: 'f',
  skinTone: 3,
  bodyShape: 'C',
  clothing: 'relaxed',
  hijab: false,
  hair: 1,
};

function fmtDate(date: string | null): string {
  if (!date) return '—';
  return new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
  });
}

export default function VisionScreen() {
  const view = useToday();
  const router = useRouter();
  const weighInsRecord = useTodayStore((s) => s.weighIns);
  const daysRecord = useTodayStore((s) => s.days);
  const [scrub, setScrub] = useState(0);
  const [twoFuturesOpen, setTwoFuturesOpen] = useState(false);
  const [paceOpen, setPaceOpen] = useState(false);
  const profile = view.profile;

  const data = useMemo(() => {
    if (!profile) return null;
    const raw = profile.raw.profile as Record<string, unknown>;
    const heightCm = Number(raw.heightCm ?? 175);
    const avatar = (raw.avatar as AvatarConfig | undefined) ?? DEFAULT_AVATAR;
    const weighIns = Object.entries(weighInsRecord).map(([date, weightKg]) => ({
      date,
      weightKg,
    }));
    const intakeDays = Object.entries(daysRecord).map(([date, day]) => ({
      date,
      kcal: day.logs.reduce((a, l) => a + l.totalKcal, 0),
      foodLogCount: day.logs.length,
    }));
    const tdee = Number(raw.tdeeKcal ?? profile.plan.dailyKcal + 550);
    const projection = project({
      startWeightKg: profile.startWeightKg,
      targetWeightKg: profile.plan.targetWeightKg,
      planPaceKgPerWeek: profile.plan.paceKgPerWeek,
      tdeeKcal: tdee,
      weighIns,
      intakeDays,
      today: view.date,
    });
    const stops = buildTimeline({
      today: view.date,
      currentWeightKg: projection.trendWeightKg,
      targetWeightKg: profile.plan.targetWeightKg,
      paceKgPerWeek: projection.blendedPaceKgPerWeek,
      goalDate: projection.projectedGoalDate ?? profile.plan.goalDate,
    });
    const last7 = intakeDays.filter((d) => d.foodLogCount > 0).slice(-7);
    const reasons = whyItChanged({
      daysLoggedThisWeek: last7.length,
      proteinGoalDays: 0,
      avgKcal:
        last7.length > 0
          ? Math.round(last7.reduce((a, d) => a + d.kcal, 0) / last7.length)
          : null,
      targetKcal: profile.plan.dailyKcal,
      waterGoalDays: 0,
      weighInsThisWeek: weighIns.slice(-7).length,
    });
    const futures = twoFuturesDates({
      today: view.date,
      currentWeightKg: projection.trendWeightKg,
      targetWeightKg: profile.plan.targetWeightKg,
      planPaceKgPerWeek: profile.plan.paceKgPerWeek,
      recentPaceKgPerWeek: projection.twoFutures.last7DaysPaceKgPerWeek,
    });
    const update = paceUpdate(profile.plan.goalDate, projection.projectedGoalDate);
    return { heightCm, avatar, projection, stops, reasons, futures, update };
  }, [profile, weighInsRecord, daysRecord, view.date]);

  if (!profile || !data) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: c.mist }} edges={['top']}>
        <View style={{ padding: 20, gap: 8 }}>
          <Text style={t.headline}>Your future you</Text>
          <Text style={t.bodySlate}>Finish onboarding to see your future body here.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const premium = canUse(
    'vision_live_projection',
    { premium: view.premium },
    { photoUsedToday: 0, menuUsedThisWeek: 0 },
  ).allowed;
  const scrubWeight = weightAtScrub(data.stops, premium ? scrub : scrub);
  const lostKg =
    Math.round((profile.startWeightKg - data.projection.trendWeightKg) * 10) / 10;
  const goalDate = data.projection.projectedGoalDate ?? profile.plan.goalDate;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.mist }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={[t.headline, { flex: 1 }]}>Your future you</Text>
          <View style={styles.privatePill}>
            <Icon name="lock" size={14} color={c.slate} />
            <Text style={t.caption}>Private</Text>
          </View>
        </View>

        <View style={[card, { alignItems: 'center', gap: 8, paddingVertical: 20 }]}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={styles.chip}>
              <Text style={t.labelSm}>Now · {data.projection.trendWeightKg} kg</Text>
            </View>
            <View style={[styles.chip, { backgroundColor: limeSoft }]}>
              <Text style={t.labelSm}>Goal · {profile.plan.targetWeightKg} kg</Text>
            </View>
          </View>
          <AvatarRenderer
            avatar={data.avatar}
            bmiValue={bmi(scrubWeight, data.heightCm)}
            size={190}
          />
          <Text style={t.title}>{scrubWeight} kg</Text>
          <View style={styles.scrubRow}>
            {data.stops.map((stop, i) => {
              const position = i / (data.stops.length - 1);
              const locked = !premium && i > 0 && i < data.stops.length - 1;
              return (
                <Pressable
                  key={stop.label}
                  accessibilityRole="button"
                  accessibilityLabel={
                    locked ? `${stop.label}, Premium` : `${stop.label}, ${stop.weightKg} kg`
                  }
                  accessibilityState={{ selected: Math.abs(scrub - position) < 0.01 }}
                  onPress={() => (locked ? router.push('/(tabs)/profile') : setScrub(position))}
                  style={[
                    styles.stopButton,
                    Math.abs(scrub - position) < 0.01 && {
                      backgroundColor: c.evergreen,
                    },
                  ]}
                >
                  <Text
                    style={[
                      t.labelSm,
                      { color: Math.abs(scrub - position) < 0.01 ? '#FFFFFF' : c.ink },
                    ]}
                  >
                    {stop.label}
                    {locked ? ' 🔒' : ''}
                  </Text>
                  <Text
                    style={[
                      t.caption,
                      { color: Math.abs(scrub - position) < 0.01 ? '#FFFFFF' : c.slate },
                    ]}
                  >
                    {premium || i === 0 || i === data.stops.length - 1
                      ? `${fmtDate(stop.date)} · ${stop.weightKg}`
                      : 'Premium'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={[card, styles.statCard]}>
            <Text style={t.headline}>{Math.max(0, lostKg)} kg</Text>
            <Text style={t.caption}>lost so far</Text>
          </View>
          <View style={[card, styles.statCard]}>
            <Text style={t.headline}>{fmtDate(goalDate)}</Text>
            <Text style={t.caption}>goal date</Text>
          </View>
        </View>

        {premium ? (
          <>
            <View style={[card, { gap: 8 }]}>
              <Text style={t.title}>
                {data.update.kind === 'positive'
                  ? `${Math.abs(data.update.daysShifted)} days sooner than your plan ↑`
                  : data.projection.paused
                    ? 'Your projection is paused — log a few days and it wakes up.'
                    : `At your current pace you'll reach Month 3 shape within ${daysUntil(view.date, data.stops[2]?.date ?? view.date)} days — shape your body, day by day.`}
              </Text>
              {data.reasons.length > 0 ? (
                <>
                  <Text style={t.labelLg}>Why it changed</Text>
                  {data.reasons.map((reason) => (
                    <View key={reason} style={{ flexDirection: 'row', gap: 8 }}>
                      <Icon name="check-circle" size={18} color={c.evergreen} />
                      <Text style={[t.body, { flex: 1 }]}>{reason}</Text>
                    </View>
                  ))}
                </>
              ) : (
                <Text style={t.bodySlate}>
                  Log meals and weigh in this week and your projection updates with your
                  habits.
                </Text>
              )}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="See two futures"
              onPress={() => setTwoFuturesOpen(true)}
              style={styles.secondaryButton}
            >
              <Text style={[t.labelLg, { color: c.evergreen }]}>See two futures</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Monday check-in"
              onPress={() => setPaceOpen(true)}
              style={styles.secondaryButton}
            >
              <Text style={[t.labelLg, { color: c.evergreen }]}>Monday check-in</Text>
            </Pressable>
          </>
        ) : (
          <View style={[card, { gap: 8, backgroundColor: c.evergreen }]}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <Icon name="auto-fix" size={20} color={c.lime} />
              <Text style={[t.labelSm, { color: c.lime }]}>Premium</Text>
            </View>
            <Text style={[t.title, { color: '#FFFFFF' }]}>
              See your future update with your habits every week
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Unlock live projection"
              onPress={() => router.push('/(tabs)/profile')}
              style={styles.primaryButton}
            >
              <Text style={t.labelLg}>Unlock live projection</Text>
            </Pressable>
          </View>
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Weigh in"
          onPress={() => router.push('/(tabs)/today')}
          style={styles.secondaryButton}
        >
          <Text style={[t.labelLg, { color: c.evergreen }]}>Weigh in</Text>
        </Pressable>
        <Text style={[t.caption, { textAlign: 'center' }]}>
          A motivational projection based on your data. Real results vary.
        </Text>
      </ScrollView>

      <Modal
        visible={twoFuturesOpen}
        animationType="slide"
        onRequestClose={() => setTwoFuturesOpen(false)}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: c.mist }} edges={['top', 'bottom']}>
          <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back"
                onPress={() => setTwoFuturesOpen(false)}
                style={styles.backCircle}
              >
                <Icon name="arrow-left" size={20} color={c.ink} />
              </Pressable>
              <Text style={[t.headline, { fontSize: 22, lineHeight: 28, flex: 1 }]}>
                Where your habits are heading
              </Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={[card, { flex: 1, alignItems: 'center', gap: 4 }]}>
                <Text style={t.labelLg}>Your plan</Text>
                <AvatarRenderer
                  avatar={data.avatar}
                  bmiValue={bmi(profile.plan.targetWeightKg, data.heightCm)}
                  size={110}
                />
                <Text style={t.body}>Month 3 shape</Text>
                <Text style={t.title}>{profile.plan.targetWeightKg} kg</Text>
                <Text style={t.caption}>by {fmtDate(data.futures.planDate)}</Text>
              </View>
              <View style={[card, { flex: 1, alignItems: 'center', gap: 4 }]}>
                <Text style={t.labelLg}>Your last 7 days</Text>
                <AvatarRenderer
                  avatar={data.avatar}
                  bmiValue={bmi(data.projection.trendWeightKg, data.heightCm)}
                  size={110}
                />
                <Text style={t.body}>Current pace</Text>
                <Text style={t.title}>
                  {data.futures.recentDate ? fmtDate(data.futures.recentDate) : '—'}
                </Text>
                <Text style={t.caption}>
                  {data.futures.differenceWeeks != null
                    ? `${data.futures.differenceWeeks > 0 ? '+' : ''}${data.futures.differenceWeeks} weeks`
                    : 'Log 4 days to see this'}
                </Text>
              </View>
            </View>
            <View style={[card, { gap: 6 }]}>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <Icon name="lightbulb-outline" size={20} color={c.evergreen} />
                <Text style={t.title}>A small weekend tweak</Text>
              </View>
              <Text style={t.bodySlate}>
                One lighter weekend meal a week is often enough to pull the date back in.
                Small, steady, kind.
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Got it"
              onPress={() => setTwoFuturesOpen(false)}
              style={styles.primaryButton}
            >
              <Text style={t.labelLg}>Got it</Text>
            </Pressable>
            <Text style={[t.caption, { textAlign: 'center' }]}>
              A motivational projection based on your data. Real results vary.
            </Text>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      <Modal visible={paceOpen} animationType="slide" onRequestClose={() => setPaceOpen(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: c.mist }} edges={['top', 'bottom']}>
          <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
            <Text style={t.caption}>Monday check-in</Text>
            <Text style={t.headline}>{data.update.headline}</Text>
            <View style={[card, { gap: 8, alignItems: 'center' }]}>
              <Text style={t.caption}>Your plan</Text>
              <Text style={t.title}>{fmtDate(profile.plan.goalDate)}</Text>
              <Icon name="arrow-down" size={20} color={c.evergreen} />
              <Text style={t.caption}>
                {data.update.kind === 'gentle' ? 'Updated' : 'Now'}
              </Text>
              <Text style={t.headline}>{fmtDate(goalDate)}</Text>
              {data.update.daysShifted !== 0 ? (
                <Text style={[t.labelLg, { color: c.evergreen }]}>
                  {data.update.daysShifted > 0 ? '+' : ''}
                  {data.update.daysShifted} days
                </Text>
              ) : null}
            </View>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={[card, styles.statCard]}>
                <Text style={t.title}>{view.streak.current}</Text>
                <Text style={t.caption}>day streak</Text>
              </View>
              <View style={[card, styles.statCard]}>
                <Text style={t.title}>{data.projection.trendWeightKg} kg</Text>
                <Text style={t.caption}>trend weight</Text>
              </View>
            </View>
            {data.update.kind === 'gentle' ? (
              <View style={[card, { gap: 6 }]}>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <Icon name="walk" size={20} color={c.evergreen} />
                  <Text style={t.title}>Gentle nudge</Text>
                </View>
                <Text style={t.bodySlate}>
                  A 20-minute walk after dinner helps more than cutting meals. One small
                  thing at a time.
                </Text>
              </View>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="See my timeline"
              onPress={() => setPaceOpen(false)}
              style={styles.primaryButton}
            >
              <Text style={t.labelLg}>See my timeline</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Share, weight hidden"
              onPress={() =>
                void Share.share({
                  message: `My Shapeward goal date ${data.update.kind === 'positive' ? 'moved closer' : 'is in sight'} — ${view.streak.current}-day streak. Shape your body, day by day.`,
                })
              }
              style={styles.secondaryButton}
            >
              <Text style={[t.labelLg, { color: c.evergreen }]}>Share (weight hidden)</Text>
            </Pressable>
            <Text style={[t.caption, { textAlign: 'center' }]}>
              A motivational projection based on your data. Real results vary.
            </Text>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  privatePill: {
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  chip: {
    backgroundColor: c.evergreenTint,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  scrubRow: { flexDirection: 'row', gap: 6, width: '100%' },
  stopButton: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.surface,
    alignItems: 'center',
    paddingVertical: 8,
    minHeight: 52,
    justifyContent: 'center',
  },
  statCard: { flex: 1, alignItems: 'center', gap: 2 },
  primaryButton: {
    width: '100%',
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: c.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButton: {
    width: '100%',
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: c.evergreen,
    backgroundColor: c.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backCircle: {
    width: 44,
    height: 44,
    borderRadius: 999,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
