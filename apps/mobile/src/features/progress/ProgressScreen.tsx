import {
  celebrationFor,
  milestones,
  progressPercent,
  streakCalendar,
} from '@shapeward/domain';
import { useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import React, { useMemo, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import ViewShot, { captureRef, type ViewShotRef } from 'react-native-view-shot';
import { Icon, t } from '../onboarding/stitch';
import { ShapewardWordmark } from '../brand/ShapewardWordmark';
import { useBottomInset } from '../../lib/theme';
import { c, card, limeSoft } from '../today/components';
import { useTodayStore } from '../today/store';
import { useToday } from '../today/useToday';

// H1 progress tab, H2 milestone celebration, H3 streak celebration,
// H4 share-card maker (view-shot + system sharing; user chooses exactly
// what is shown — weight hidden by default).

export default function ProgressScreen() {
  const bottomInset = useBottomInset();
  const view = useToday();
  const router = useRouter();
  const weighInsRecord = useTodayStore((s) => s.weighIns);
  const daysRecord = useTodayStore((s) => s.days);
  const [shareOpen, setShareOpen] = useState(false);
  const [celebrationDismissed, setCelebrationDismissed] = useState(false);
  const [showWeight, setShowWeight] = useState(false);
  const [showPercent, setShowPercent] = useState(true);
  const [shareTab, setShareTab] = useState<'streak' | 'milestone' | 'vision'>('milestone');
  const cardRef = useRef<ViewShotRef>(null);
  const profile = view.profile;

  const data = useMemo(() => {
    if (!profile) return null;
    const weighIns = Object.entries(weighInsRecord)
      .map(([date, weightKg]) => ({ date, weightKg }))
      .sort((a, b) => a.date.localeCompare(b.date));
    const current = weighIns[weighIns.length - 1]?.weightKg ?? profile.currentWeightKg;
    const percent = progressPercent(profile.startWeightKg, current, profile.plan.targetWeightKg);
    const loggedDates = Object.entries(daysRecord)
      .filter(([, day]) => day.logs.length > 0 || day.waterMl > 0)
      .map(([date]) => date);
    return {
      weighIns,
      current,
      percent,
      lost: Math.round((profile.startWeightKg - current) * 10) / 10,
      milestoneList: milestones(profile.startWeightKg, current, profile.plan.targetWeightKg),
      calendar: streakCalendar(view.date, loggedDates),
      celebration: celebrationFor({
        percent,
        streakDays: view.streak.current,
        seenMilestones: [],
        seenStreaks: [],
      }),
    };
  }, [profile, weighInsRecord, daysRecord, view.date, view.streak.current]);

  if (!profile || !data) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: c.mist }} edges={['top']}>
        <View style={{ padding: 20, gap: 8 }}>
          <Text style={t.headline}>Progress</Text>
          <Text style={t.bodySlate}>Finish onboarding to see your progress here.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const chartPoints = [
    { date: profile.plan.startDate, weightKg: profile.startWeightKg },
    ...data.weighIns,
  ];
  const weights = chartPoints.map((p) => p.weightKg);
  const minW = Math.min(profile.plan.targetWeightKg, ...weights) - 1;
  const maxW = Math.max(...weights) + 1;
  const chartW = 320;
  const chartH = 140;
  const toX = (i: number) =>
    chartPoints.length === 1 ? chartW / 2 : (i / (chartPoints.length - 1)) * (chartW - 24) + 12;
  const toY = (w: number) => chartH - ((w - minW) / (maxW - minW)) * (chartH - 24) - 12;
  const polyline = chartPoints.map((p, i) => `${toX(i)},${toY(p.weightKg)}`).join(' ');

  const shareCard = async () => {
    try {
      const uri = await captureRef(cardRef, { format: 'png', quality: 1 });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'image/png' });
        return;
      }
      throw new Error('sharing unavailable');
    } catch {
      await Share.share({
        message: `${data.percent}% to my goal on Shapeward — ${view.streak.current}-day streak. Shape your body, day by day.`,
      });
    }
  };

  const celebration = celebrationDismissed ? null : data.celebration;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.mist }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={[t.headline, { flex: 1 }]}>Progress</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Share progress"
            onPress={() => setShareOpen(true)}
            style={styles.shareButton}
          >
            <Icon name="share-variant-outline" size={18} color={c.evergreen} />
            <Text style={[t.labelSm, { color: c.evergreen }]}>Share</Text>
          </Pressable>
        </View>

        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={[card, styles.statCard]}>
            <Text style={t.headline}>{Math.max(0, data.lost)} kg</Text>
            <Text style={t.caption}>Lost</Text>
          </View>
          <View style={[card, styles.statCard]}>
            <Text style={t.headline}>{data.percent}%</Text>
            <Text style={t.caption}>to goal</Text>
          </View>
          <View style={[card, styles.statCard]}>
            <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
              <Icon name="fire" size={20} color={c.coral} />
              <Text style={t.headline}>{view.streak.current}</Text>
            </View>
            <Text style={t.caption}>Streak</Text>
          </View>
        </View>

        <View style={[card, { gap: 8 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={[t.title, { flex: 1 }]}>Weight trend</Text>
            <Text style={t.caption}>Goal {profile.plan.targetWeightKg} kg</Text>
          </View>
          <Svg
            width="100%"
            height={chartH}
            viewBox={`0 0 ${chartW} ${chartH}`}
            accessibilityLabel={`Weight trend chart, currently ${data.current} kilograms, goal ${profile.plan.targetWeightKg} kilograms`}
          >
            <Line
              x1={12}
              x2={chartW - 12}
              y1={toY(profile.plan.targetWeightKg)}
              y2={toY(profile.plan.targetWeightKg)}
              stroke={c.lime}
              strokeWidth={2}
              strokeDasharray="6 4"
            />
            {chartPoints.length > 1 ? (
              <Polyline points={polyline} fill="none" stroke={c.evergreen} strokeWidth={3} />
            ) : null}
            {chartPoints.map((p, i) => (
              <Circle key={`${p.date}-${i}`} cx={toX(i)} cy={toY(p.weightKg)} r={4} fill={c.evergreen} />
            ))}
          </Svg>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={t.caption}>{profile.startWeightKg} kg start</Text>
            <Text style={t.caption}>
              {data.current} kg now · goal {profile.plan.goalDate}
            </Text>
          </View>
          {data.weighIns.length === 0 ? (
            <Text style={t.bodySlate}>
              Weigh in on Today and your trend line appears here.
            </Text>
          ) : null}
        </View>

        <View style={{ gap: 8 }}>
          <Text style={t.title}>Milestones</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {data.milestoneList.map((m) => (
              <View
                key={m.percent}
                style={[
                  card,
                  styles.milestoneCard,
                  m.state === 'reached' && { backgroundColor: limeSoft },
                ]}
                accessible
                accessibilityLabel={`${m.percent} percent milestone, ${m.state}, ${m.weightKg} kilograms`}
              >
                <Text style={t.title}>{m.percent}%</Text>
                <Text style={t.caption}>
                  {m.state === 'reached'
                    ? 'Reached'
                    : m.state === 'next'
                      ? 'Next'
                      : m.state === 'goal'
                        ? 'Goal'
                        : 'Ahead'}
                </Text>
                <Text style={t.caption}>{m.weightKg} kg</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={[card, { gap: 8 }]}>
          <Text style={t.title}>Streak calendar</Text>
          <Text style={t.caption}>{data.calendar.monthLabel}</Text>
          <View style={{ flexDirection: 'row' }}>
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
              <Text key={i} style={[t.caption, styles.calendarCell]}>
                {d}
              </Text>
            ))}
          </View>
          {data.calendar.weeks.map((week, wi) => (
            <View key={wi} style={{ flexDirection: 'row' }}>
              {week.map((day) => (
                <View key={day.date} style={styles.calendarCellWrap}>
                  <View
                    style={[
                      styles.calendarDay,
                      day.logged && { backgroundColor: c.evergreen },
                      day.isToday && { borderWidth: 2, borderColor: c.coral },
                      !day.inMonth && { opacity: 0.35 },
                    ]}
                    accessible
                    accessibilityLabel={`${day.date}${day.logged ? ', logged' : ''}`}
                  >
                    <Text
                      style={[
                        t.caption,
                        { color: day.logged ? '#FFFFFF' : c.ink },
                      ]}
                    >
                      {day.dayOfMonth}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>

      <Modal
        visible={celebration != null}
        transparent
        animationType="slide"
        onRequestClose={() => setCelebrationDismissed(true)}
      >
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { alignItems: 'center', gap: 12, paddingBottom: 24 + bottomInset }]}>
            <View style={styles.handle} />
            {celebration?.kind === 'milestone' ? (
              <>
                <View style={styles.celebrationBadge}>
                  <Text style={[t.headline, { color: c.ink }]}>{celebration.percent}%</Text>
                </View>
                <Text style={t.title}>{Math.max(0, data.lost)} kg down</Text>
                <Text style={[t.headline, { fontSize: 22, lineHeight: 28, textAlign: 'center' }]}>
                  {celebration.percent === 25
                    ? 'A quarter of the way there!'
                    : celebration.percent === 100
                      ? 'Goal reached — you shaped it, day by day!'
                      : `${celebration.percent}% of the way there!`}
                </Text>
                <Text style={[t.bodySlate, { textAlign: 'center' }]}>
                  Your future body just took a step closer.
                </Text>
                <Text style={t.caption}>
                  Now vs today · {profile.startWeightKg} kg → {data.current} kg
                </Text>
              </>
            ) : (
              <>
                <View style={styles.celebrationBadge}>
                  <Icon name="fire" size={40} color={c.coral} />
                </View>
                <Text style={[t.headline, { fontSize: 22, lineHeight: 28, textAlign: 'center' }]}>
                  {celebration?.kind === 'streak' ? celebration.days : view.streak.current} days
                  in a row!
                </Text>
                <Text style={[t.bodySlate, { textAlign: 'center' }]}>
                  Habits are forming. Keep it going tomorrow.
                </Text>
                <View style={[card, { flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: limeSoft }]}>
                  <Icon name="auto-fix" size={20} color={c.evergreen} />
                  <Text style={t.body}>Reward unlocked</Text>
                </View>
              </>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                celebration?.kind === 'milestone' ? 'Share my milestone' : 'Share my streak'
              }
              onPress={() => {
                setCelebrationDismissed(true);
                setShareOpen(true);
              }}
              style={styles.primaryButton}
            >
              <Text style={t.labelLg}>
                {celebration?.kind === 'milestone' ? 'Share my milestone' : 'Share my streak'}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back to today"
              onPress={() => {
                setCelebrationDismissed(true);
                router.push('/(tabs)/today');
              }}
              style={styles.textButton}
            >
              <Text style={[t.labelSm, { color: c.evergreen }]}>Back to today</Text>
            </Pressable>
            <Text style={t.caption}>
              A motivational projection based on your data. Real results vary.
            </Text>
          </View>
        </View>
      </Modal>

      <Modal visible={shareOpen} animationType="slide" onRequestClose={() => setShareOpen(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: c.mist }} edges={['top', 'bottom']}>
          <ScrollView contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 32 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back"
                onPress={() => setShareOpen(false)}
                style={styles.backCircle}
              >
                <Icon name="arrow-left" size={20} color={c.ink} />
              </Pressable>
              <Text style={[t.headline, { fontSize: 22, lineHeight: 28 }]}>
                Share your progress
              </Text>
            </View>
            <ViewShot ref={cardRef} options={{ format: 'png', quality: 1 }}>
              <View style={styles.shareCard}>
                <Text style={[t.labelSm, { color: c.lime }]}>On track</Text>
                {shareTab === 'streak' ? (
                  <>
                    <Icon name="fire" size={56} color={c.coral} />
                    <Text style={[t.headline, { color: '#FFFFFF', fontSize: 34 }]}>
                      {view.streak.current}-day streak
                    </Text>
                  </>
                ) : shareTab === 'vision' ? (
                  <>
                    <Icon name="human-handsup" size={56} color={c.lime} />
                    <Text style={[t.headline, { color: '#FFFFFF', fontSize: 30 }]}>
                      Shape your body, day by day
                    </Text>
                  </>
                ) : (
                  <Text style={[t.headline, { color: '#FFFFFF', fontSize: 40 }]}>
                    {showPercent ? `${data.percent}%` : 'On my way'}
                  </Text>
                )}
                {showPercent && shareTab !== 'milestone' ? (
                  <Text style={[t.body, { color: '#FFFFFF' }]}>{data.percent}% to my goal</Text>
                ) : null}
                {showWeight ? (
                  <Text style={[t.body, { color: '#FFFFFF' }]}>{data.current} kg</Text>
                ) : null}
                <ShapewardWordmark size={20} color="#FFFFFF" />
                <Text style={[t.caption, { color: '#FFFFFF' }]}>
                  Day {Math.max(1, view.streak.current)} · shapeward.app
                </Text>
              </View>
            </ViewShot>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(
                [
                  ['streak', 'Streak'],
                  ['milestone', 'Milestone'],
                  ['vision', 'Vision'],
                ] as const
              ).map(([key, label]) => (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel={`${label} card${key === 'vision' && !view.premium ? ', Premium' : ''}`}
                  accessibilityState={{ selected: shareTab === key }}
                  onPress={() =>
                    key === 'vision' && !view.premium
                      ? router.push('/(tabs)/profile')
                      : setShareTab(key)
                  }
                  style={[
                    styles.chip,
                    shareTab === key && { backgroundColor: c.evergreen, borderColor: c.evergreen },
                  ]}
                >
                  <Text style={[t.labelSm, { color: shareTab === key ? '#FFFFFF' : c.ink }]}>
                    {label}
                    {key === 'vision' && !view.premium ? ' 🔒' : ''}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={[card, { gap: 12 }]}>
              <View style={styles.toggleRow}>
                <Text style={[t.body, { flex: 1 }]}>Show weight numbers</Text>
                <Switch
                  accessibilityLabel="Show weight numbers"
                  value={showWeight}
                  onValueChange={setShowWeight}
                  trackColor={{ true: c.evergreen }}
                />
              </View>
              <View style={styles.toggleRow}>
                <Text style={[t.body, { flex: 1 }]}>Show progress %</Text>
                <Switch
                  accessibilityLabel="Show progress percent"
                  value={showPercent}
                  onValueChange={setShowPercent}
                  trackColor={{ true: c.evergreen }}
                />
              </View>
              <Text style={t.caption}>You choose exactly what's shown.</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Share card"
              onPress={() => void shareCard()}
              style={styles.primaryButton}
            >
              <Text style={t.labelLg}>Share</Text>
            </Pressable>
            <Text style={[t.caption, { textAlign: 'center' }]}>
              Stories, TikTok, WhatsApp, Facebook — pick in the share sheet.
            </Text>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  shareButton: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    minHeight: 44,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.surface,
    paddingHorizontal: 14,
  },
  statCard: { flex: 1, alignItems: 'center', gap: 2 },
  milestoneCard: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: 4 },
  calendarCell: { flex: 1, textAlign: 'center' },
  calendarCellWrap: { flex: 1, alignItems: 'center', paddingVertical: 2 },
  calendarDay: {
    width: 34,
    height: 34,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.mist,
  },
  backdrop: { flex: 1, backgroundColor: 'rgba(20,32,28,0.4)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: c.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: c.line,
    alignSelf: 'center',
    marginBottom: 16,
  },
  celebrationBadge: {
    width: 96,
    height: 96,
    borderRadius: 999,
    backgroundColor: limeSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButton: {
    width: '100%',
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: c.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textButton: { minHeight: 44, justifyContent: 'center', alignItems: 'center' },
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
  shareCard: {
    backgroundColor: c.evergreen,
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    gap: 10,
    minHeight: 320,
    justifyContent: 'center',
  },
  chip: {
    flex: 1,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.surface,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleRow: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
});
