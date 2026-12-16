import { palette } from '../../src/lib/theme';
import {
  HAIR_STYLES,
  ONBOARDING_STEPS,
  accountStepVariant,
  avatarBaseForSex,
  bmiBand,
  bmr,
  cmToFtIn,
  computeOnboardingPlan,
  daysUntil,
  draftBmi,
  draftToProfileRow,
  effectiveGoalType,
  firstIncompleteStep,
  goalWithinHeadline,
  healthyRangeKg,
  isPregnant,
  kgToLb,
  localDateString,
  loseBlockedUnderweight,
  paceOptions,
  suggestedTargetKg,
  tdeeDisplay,
  validateStep,
  type ActivityLevel,
  type DietPref,
  type DietStyle,
  type GoalType,
  type HealthFlag,
  type OnboardingDraft,
  type OnboardingStepId,
  type AccountStepVariant,
  type SexForCalc,
} from '@shapeward/domain';
import { Disclaimer, MacroBar, PrimaryButton, SecondaryButton } from '@shapeward/ui';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Image, PanResponder, Pressable, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, Line, Path } from 'react-native-svg';
import { hasCompletedProfile, saveProfileRow } from '../../src/data/profileRepository';
import { isSupabaseConfigured, supabase } from '../../src/data/supabaseClient';
import { useSession } from '../../src/features/auth/useSession';
import { formatWeight, shiftTime } from '../../src/features/onboarding/components';
import { SplashScreen } from '../../src/features/onboarding/SplashScreen';
import {
  BigStepper,
  CheckboxRow,
  ChipWrap,
  ErrorCard,
  Icon,
  InfoCard,
  SectionCard,
  StitchChip,
  StitchInput,
  StitchOptionCard,
  StitchScaffold,
  StitchSlider,
  StitchToggleRow,
  c as sc,
  evergreenSoft70,
  onEvergreenSoft,
  t,
  type IconName,
} from '../../src/features/onboarding/stitch';
import {
  activateGuestToday,
  draftToLocalProfile,
  migrateGuestToAccount,
} from '../../src/features/onboarding/guest';
import { useOnboardingStore } from '../../src/features/onboarding/store';
import { WelcomeScreen } from '../../src/features/onboarding/WelcomeScreen';
import goalImage from '../../assets/welcome-goal.png';
import nowImage from '../../assets/welcome-now.png';
import paywallImage from '../../assets/paywall-avatar.png';

const c = palette;

// Paywall UI stub (M2). Final prices MUST come from Google Play / RevenueCat
// in M7 (spec §10.1) — these placeholders only show the layout.
const PAYWALL_STUB = {
  yearly: { label: 'Yearly', priceLabel: '$59.99 / year', note: '7-day free trial' },
  monthly: { label: 'Monthly', priceLabel: '$9.99 / month', note: 'No trial' },
} as const;

const TITLES: Record<OnboardingStepId, { title: string; subtitle?: string }> = {
  A1: { title: 'Shapeward' },
  A2: { title: "See who you're becoming." },
  B1: { title: "What's your goal?" },
  B2: { title: 'A little about you', subtitle: 'We use this to calculate your calorie needs.' },
  B3: { title: 'Your height and weight' },
  B4: { title: 'How active is your normal day?' },
  B5: { title: 'How do you eat?' },
  B6: { title: 'Anything we should know? (optional)' },
  B7: { title: 'Your body status' },
  B8: { title: 'Set your target' },
  B10: { title: 'Choose your eating style' },
  B11: { title: 'Plan around your day' },
  B12: { title: 'Before we shape your future body' },
  B13: { title: 'Create your future you' },
  B14: { title: 'Meet your future you' },
  B15: { title: 'Unlock your full journey' },
  B16: { title: 'Your plan is ready' },
  B17: { title: 'Save your plan so you never lose your progress.' },
  B18: { title: 'Gentle reminders, never spam' },
};

// Stitch progress: B1..B14 map to 1..14 of 14 (B8 target+timeframe is
// step 8; Stitch B9 is that screen's unsafe guardrail state, not a step);
// B15/B17/B18 have no progress header in the designs.
const PROGRESS_STEP: Partial<Record<OnboardingStepId, number>> = {
  B1: 1,
  B2: 2,
  B3: 3,
  B4: 4,
  B5: 5,
  B6: 6,
  B7: 7,
  B8: 8,
  B10: 9,
  B11: 10,
  B12: 11,
  B13: 12,
  B14: 13,
  B16: 14,
};

export default function OnboardingScreen() {
  const router = useRouter();
  const {
    draft,
    update,
    goToStep,
    markCompleted,
    guestMode,
    guestDraft,
    completedPlan,
    setGuestMode,
    markGuestCompleted,
  } = useOnboardingStore();
  const { session } = useSession();
  const [authMode, setAuthMode] = useState<'signup' | 'signin'>('signup');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showErrors, setShowErrors] = useState(false);

  const timeZone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', []);
  const today = useMemo(() => localDateString(new Date(), timeZone), [timeZone]);
  const stepId = draft.stepId;
  const stepIndex = ONBOARDING_STEPS.indexOf(stepId);
  const validation = validateStep(draft, stepId, today);
  const planResult = useMemo(() => computeOnboardingPlan(draft, today), [draft, today]);

  // Pre-fill a sensible target when arriving at B8.
  useEffect(() => {
    if (stepId === 'B8' && draft.targetWeightKg == null) {
      const suggested = suggestedTargetKg(draft);
      if (suggested != null) update({ targetWeightKg: suggested });
    }
  }, [stepId, draft, update]);

  const goNext = () => {
    if (!validation.ok) {
      setShowErrors(true);
      return;
    }
    setShowErrors(false);
    const next = ONBOARDING_STEPS[stepIndex + 1];
    if (next) goToStep(next);
  };
  const goBack = () => {
    setShowErrors(false);
    const prev = ONBOARDING_STEPS[stepIndex - 1];
    if (prev) goToStep(prev);
  };

  const finishOnboarding = async (draftOverride?: OnboardingDraft) => {
    setSaveError(null);
    // Guest mode: save the plan on this phone only — no account, no Supabase.
    if (guestMode && !session) {
      if (!planResult?.ok) {
        setSaveError('Your plan needs a quick fix in the earlier steps. Your answers are saved.');
        return;
      }
      const finalDraft = draftOverride ?? draft;
      markGuestCompleted(finalDraft, planResult.plan);
      activateGuestToday(draftToLocalProfile(finalDraft, planResult.plan, timeZone));
      router.replace('/(tabs)/today');
      return;
    }
    if (!isSupabaseConfigured || !supabase) {
      setSaveError(
        'The app is not connected to Supabase yet (missing .env). Your answers are saved on this phone — add the keys and tap again.',
      );
      return;
    }
    if (!session) {
      goToStep('B17');
      return;
    }
    if (!planResult?.ok) {
      setSaveError('Your plan needs a quick fix in the earlier steps. Your answers are saved.');
      return;
    }
    setSaving(true);
    try {
      const row = draftToProfileRow(draftOverride ?? draft, planResult.plan, {
        userId: session.user.id,
        timeZone,
        nowIso: new Date().toISOString(),
      });
      await saveProfileRow(row);
      markCompleted(session.user.id, planResult.plan);
      router.replace('/(tabs)/today');
    } catch (error) {
      setSaveError(
        `We could not save your plan (${error instanceof Error ? error.message : 'network error'}). ` +
          'Your answers are safe on this phone — check your connection and tap "Save my plan" again.',
      );
    } finally {
      setSaving(false);
    }
  };

  // A1 splash and A2 welcome have their own full-screen Stitch layouts.
  if (stepId === 'A1') {
    return <SplashScreen onDone={goNext} />;
  }
  if (stepId === 'A2') {
    return (
      <WelcomeScreen
        onStart={() => {
          setGuestMode(false);
          goNext();
        }}
        onSignIn={() => {
          setGuestMode(false);
          setAuthMode('signin');
          goToStep('B17');
        }}
        onContinueAsGuest={() => {
          setGuestMode(true);
          goNext();
        }}
      />
    );
  }

  // B17 variant: welcome guests still onboarding get the two-button choice
  // (Imran, 15 Dec 2026); everyone else gets the full account options.
  const b17Variant = accountStepVariant({
    guestMode,
    hasSession: !!session,
    guestPlanComplete: !!(guestDraft && completedPlan),
  });
  const guestChoiceB17 = stepId === 'B17' && b17Variant === 'guest_choice';

  const ctaLabel =
    stepId === 'B7'
      ? 'Set my target'
      : stepId === 'B12'
        ? 'Sounds good'
        : stepId === 'B13'
          ? 'See my future body'
          : stepId === 'B15'
            ? 'Continue free'
            : stepId === 'B16'
              ? 'Start Day 1'
              : stepId === 'B18'
                ? saving
                  ? 'Saving…'
                  : 'Turn on reminders'
                : 'Continue';

  return (
    <StitchScaffold
      progressStep={PROGRESS_STEP[stepId]}
      hideProgress={stepId === 'B15' || stepId === 'B17' || stepId === 'B18'}
      title={
        guestChoiceB17
          ? 'Your future starts today.'
          : stepId === 'B16' && draft.displayName.trim()
            ? `Your plan is ready, ${draft.displayName.trim().split(' ')[0]}`
            : TITLES[stepId].title
      }
      subtitle={
        guestChoiceB17
          ? 'Shape your body, day by day — with or without an account.'
          : TITLES[stepId].subtitle
      }
      titleRight={stepId === 'B3' ? <UnitToggle draft={draft} update={update} /> : undefined}
      ctaLabel={ctaLabel}
      hideCta={stepId === 'B17' && !session}
      ctaDisabled={saving || (stepId === 'B17' && !session)}
      onCta={stepId === 'B18' ? () => void finishOnboarding() : goNext}
      onBack={stepId === 'B15' || stepId === 'B18' ? undefined : goBack}
      secondaryLabel={stepId === 'B6' ? 'Skip' : stepId === 'B18' ? 'Maybe later' : undefined}
      onSecondary={
        stepId === 'B6'
          ? goNext
          : stepId === 'B18'
            ? () => {
                const off = { meals: false, water: false, weighIn: false, streak: false };
                update({ notificationPrefs: off });
                void finishOnboarding({ ...draft, notificationPrefs: off });
              }
            : undefined
      }
      footerNote={
        stepId === 'B17' ? 'By continuing you agree to our Terms and Privacy Policy.' : undefined
      }
    >
      {showErrors && !validation.ok
        ? validation.errors.map((e) => <ErrorCard key={e} message={e} />)
        : null}
      <StepBody
        stepId={stepId}
        draft={draft}
        update={update}
        today={today}
        planResult={planResult}
        authMode={authMode}
        setAuthMode={setAuthMode}
        sessionEmail={session?.user.email ?? null}
        guestMode={guestMode}
        accountVariant={b17Variant}
        onContinueAsGuest={() => {
          setGuestMode(true);
          goToStep('B18');
        }}
        onSignedIn={async (userId) => {
          // Completed guest creating an account: migrate local plan + logs.
          try {
            if (await migrateGuestToAccount(userId, timeZone)) {
              router.replace('/(tabs)/today');
              return;
            }
          } catch {
            setSaveError(
              'Your account is ready, but we could not move your guest plan over yet. ' +
                'It is still saved on this phone — check your connection and sign in again.',
            );
            return;
          }
          try {
            if (await hasCompletedProfile(userId)) {
              router.replace('/(tabs)/today');
              return;
            }
          } catch {
            // Offline profile check: fall through to the draft flow.
          }
          const first = firstIncompleteStep(draft, today);
          goToStep(first === 'B17' ? 'B18' : first);
        }}
        saveError={saveError}
      />
    </StitchScaffold>
  );
}

interface StepProps {
  stepId: OnboardingStepId;
  draft: OnboardingDraft;
  update: (patch: Partial<OnboardingDraft>) => void;
  today: string;
  planResult: ReturnType<typeof computeOnboardingPlan>;
  authMode: 'signup' | 'signin';
  setAuthMode: (mode: 'signup' | 'signin') => void;
  sessionEmail: string | null;
  onSignedIn: (userId: string) => Promise<void>;
  onContinueAsGuest: () => void;
  guestMode: boolean;
  accountVariant: AccountStepVariant;
  saveError: string | null;
}

function StepBody(props: StepProps) {
  const { stepId, draft, update } = props;
  switch (stepId) {
    case 'A1':
    case 'A2':
      return null; // full-screen Stitch layouts, handled above
    case 'B1': {
      const goals: { value: GoalType; icon: IconName; title: string; subtitle: string }[] = [
        {
          value: 'lose',
          icon: 'trending-down',
          title: 'Lose weight',
          subtitle: 'Feel lighter and more energetic',
        },
        {
          value: 'maintain',
          icon: 'scale-balance',
          title: 'Maintain my weight',
          subtitle: 'Stay where I am, eat better',
        },
        {
          value: 'gain',
          icon: 'trending-up',
          title: 'Gain healthy weight',
          subtitle: 'Build up steadily',
        },
        {
          value: 'lean_muscle',
          icon: 'weight-lifter',
          title: 'Build lean muscle',
          subtitle: 'More strength, same weight',
        },
      ];
      return (
        <>
          {goals.map((g) => (
            <StitchOptionCard
              key={g.value}
              icon={g.icon}
              title={g.title}
              subtitle={g.subtitle}
              selected={draft.goalType === g.value}
              onPress={() =>
                update({ goalType: g.value, targetWeightKg: null, requestedDate: null })
              }
            />
          ))}
        </>
      );
    }
    case 'B2':
      return <AboutYouStep draft={draft} update={update} />;
    case 'B3':
      return <HeightWeightStep draft={draft} update={update} />;
    case 'B4': {
      const levels: { value: ActivityLevel; icon: IconName; title: string; subtitle: string }[] = [
        {
          value: 'sedentary',
          icon: 'chair-rolling',
          title: 'Mostly sitting',
          subtitle: 'Desk job, little walking',
        },
        {
          value: 'light',
          icon: 'walk',
          title: 'Lightly active',
          subtitle: 'Some walking, standing work',
        },
        { value: 'active', icon: 'run', title: 'Active', subtitle: 'On your feet most of the day' },
        {
          value: 'very_active',
          icon: 'run-fast',
          title: 'Very active',
          subtitle: 'Physical job or daily training',
        },
      ];
      return (
        <>
          {levels.map((l) => (
            <StitchOptionCard
              key={l.value}
              icon={l.icon}
              title={l.title}
              subtitle={l.subtitle}
              selected={draft.activity === l.value}
              onPress={() => update({ activity: l.value })}
            />
          ))}
        </>
      );
    }
    case 'B5':
      return <FoodPrefsStep draft={draft} update={update} />;
    case 'B6':
      return <HealthNotesStep draft={draft} update={update} />;
    default:
      return <StepBodyPart2 {...props} />;
  }
}

// ---------- Stitch display helpers ----------
export function formatDateShort(yyyyMmDd: string): string {
  const [y, m, d] = yyyyMmDd.split('-').map(Number);
  const date = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

export function formatTime12h(hhmm: string): string {
  const [hRaw, mRaw] = hhmm.split(':').map(Number);
  const h = hRaw ?? 0;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(mRaw ?? 0).padStart(2, '0')} ${suffix}`;
}

/** B7 BMI gauge — exact arc geometry from the Stitch export (viewBox 260×145). */
function BmiGauge(props: { bmiValue: number; band: string }) {
  // Needle angle: BMI 14 → 180°, 40 → 0° (linear across the semicircle).
  const fraction = Math.min(1, Math.max(0, (props.bmiValue - 14) / 26));
  const angle = Math.PI * (1 - fraction);
  const needleX = 130 + 88 * Math.cos(angle);
  const needleY = 125 - 88 * Math.sin(angle);
  const active = (zone: string, color: string) =>
    props.band === zone ? color : zone === 'healthy' ? '#D8F3EA' : color;
  return (
    <Svg width={280} height={156} viewBox="0 0 260 145">
      <Path
        d="M 25 125 A 105 105 0 0 1 65 44"
        stroke="#E3F3FF"
        strokeWidth={18}
        fill="none"
        strokeLinecap="round"
      />
      <Path
        d="M 71 39 A 105 105 0 0 1 142 21"
        stroke={active('healthy', '#2E9E6B')}
        strokeWidth={18}
        fill="none"
      />
      <Path d="M 148 22 A 105 105 0 0 1 206 53" stroke="#F2A93B" strokeWidth={18} fill="none" />
      <Path
        d="M 211 59 A 105 105 0 0 1 235 125"
        stroke="#FFEEDD"
        strokeWidth={18}
        fill="none"
        strokeLinecap="round"
      />
      <Line
        x1={130}
        y1={125}
        x2={needleX}
        y2={needleY}
        stroke={sc.ink}
        strokeWidth={4}
        strokeLinecap="round"
      />
      <Circle cx={130} cy={125} r={7} fill={sc.ink} />
    </Svg>
  );
}

function StepBodyPart2(props: StepProps) {
  const { stepId, draft, update, today, planResult } = props;
  const goal = effectiveGoalType(draft);

  switch (stepId) {
    case 'B7': {
      const value = draftBmi(draft);
      if (
        value == null ||
        draft.heightCm == null ||
        draft.weightKg == null ||
        !draft.sexForCalc ||
        !draft.activity ||
        draft.birthYear == null
      ) {
        return <ErrorCard message="Finish the earlier steps so we can show your starting point." />;
      }
      const healthy = healthyRangeKg(draft.heightCm);
      const age = new Date(`${today}T00:00:00Z`).getUTCFullYear() - draft.birthYear;
      const maintenance = tdeeDisplay(
        bmr({
          sexForCalc: draft.sexForCalc,
          weightKg: draft.weightKg,
          heightCm: draft.heightCm,
          age,
        }),
        draft.activity,
      );
      const band = bmiBand(value);
      const bandMessage = {
        underweight:
          "You're currently below the healthy range. A steady plan can help you build up safely.",
        healthy:
          "You're currently in the healthy range. Let's keep it that way, with better daily rhythm.",
        overweight:
          "You're currently in the overweight range. The good news: a steady plan can change this in a few months.",
        obese:
          "You're currently well above the healthy range. The good news: a steady plan can change this, step by step.",
      }[band];
      const suggested = planResult?.ok ? planResult.plan.dailyKcal : null;
      const infoRow = (label: string, rowValue: string, highlight = false) => (
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: highlight ? 'rgba(31,111,92,0.3)' : sc.line,
            backgroundColor: highlight ? evergreenSoft70 : sc.surface,
            paddingHorizontal: 20,
            paddingVertical: 16,
          }}
        >
          <Text style={highlight ? [t.labelLg, { color: onEvergreenSoft }] : t.bodySlate}>
            {label}
          </Text>
          <Text
            style={highlight ? [t.title, { color: sc.evergreen }] : [t.labelLg, { color: sc.ink }]}
          >
            {rowValue}
          </Text>
        </View>
      );
      return (
        <>
          <SectionCard>
            <View style={{ alignItems: 'center' }}>
              <BmiGauge bmiValue={value} band={band} />
              <View style={{ flexDirection: 'row', width: '100%', maxWidth: 280, marginTop: -8 }}>
                {(
                  [
                    ['Under', 'underweight'],
                    ['Healthy', 'healthy'],
                    ['Over', 'overweight'],
                    ['High', 'obese'],
                  ] as const
                ).map(([label, zone]) => (
                  <Text
                    key={label}
                    style={[
                      band === zone ? t.labelSm : t.caption,
                      {
                        flex: 1,
                        textAlign: 'center',
                        color:
                          band === zone
                            ? zone === 'healthy'
                              ? sc.evergreen
                              : '#8A5A00'
                            : sc.slate,
                      },
                    ]}
                  >
                    {label}
                  </Text>
                ))}
              </View>
            </View>
            <Text style={[t.displayNum, { textAlign: 'center' }]}>
              BMI {Math.round(value * 10) / 10}
            </Text>
            <View
              style={{
                borderRadius: 12,
                backgroundColor: band === 'healthy' ? evergreenSoft70 : '#FFF3DE',
                padding: 16,
              }}
            >
              <Text
                style={[
                  t.body,
                  { textAlign: 'center', color: band === 'healthy' ? onEvergreenSoft : '#8A5A00' },
                ]}
              >
                {bandMessage}
              </Text>
            </View>
          </SectionCard>
          <View style={{ gap: 8 }}>
            {infoRow(
              `Healthy weight for ${Math.round(draft.heightCm)} cm`,
              `${healthy.minKg}–${healthy.maxKg} kg`,
            )}
            {infoRow('Calories to maintain', `≈ ${maintenance.toLocaleString()} kcal/day`)}
            {suggested != null
              ? infoRow('Suggested target', `${suggested.toLocaleString()} kcal/day`, true)
              : null}
          </View>
          {isPregnant(draft) && draft.goalType === 'lose' ? (
            <InfoCard
              title="We will keep you steady"
              message="During pregnancy or breastfeeding, Shapeward builds a maintain plan instead of a weight-loss plan. Please also talk to your doctor or midwife about what is right for you."
            />
          ) : null}
          {loseBlockedUnderweight(draft) ? (
            <>
              <ErrorCard message="Your BMI is below the healthy range, so a weight-loss goal is not available. That is a safety rule, not a judgement — maintain or gain are open to you." />
              <SecondaryButton
                label="Switch to maintain"
                onPress={() => update({ goalType: 'maintain', targetWeightKg: null })}
              />
              <SecondaryButton
                label="Switch to gain"
                onPress={() => update({ goalType: 'gain', targetWeightKg: null })}
              />
            </>
          ) : null}
          <Text
            style={[
              t.labelSm,
              { color: sc.evergreen, textAlign: 'center', textDecorationLine: 'underline' },
            ]}
          >
            How we calculate this
          </Text>
          <Text style={[t.caption, { textAlign: 'center' }]}>
            BMI is a rough guide, not a verdict. It does not see muscle, bone or where you carry
            weight.
          </Text>
        </>
      );
    }
    case 'B8': {
      // Single "Set your target" step: Stitch B8 (target + timeframe +
      // summary), with B9's unsafe guardrail card shown inline below when
      // the chosen timeframe is unsafe. Safe pace → straight to B10.
      if (
        goal === 'maintain' ||
        goal === 'lean_muscle' ||
        draft.weightKg == null ||
        draft.heightCm == null
      ) {
        return (
          <InfoCard
            title="Holding steady"
            message={`Your target is your current weight (${draft.weightKg != null ? formatWeight(draft.weightKg, draft.weightUnit) : '—'}). We will focus on daily rhythm, protein and water instead. No deadline pressure — consistency is the whole game.`}
          />
        );
      }
      const healthy = healthyRangeKg(draft.heightCm);
      const target = draft.targetWeightKg ?? suggestedTargetKg(draft) ?? draft.weightKg;
      const unit = draft.weightUnit;
      const targetDisplay =
        unit === 'kg' ? String(Math.round(target)) : String(Math.round(kgToLb(target)));
      const scaleMin = Math.floor((healthy.minKg - 7) / 10) * 10;
      const scaleMax = Math.ceil((Math.max(draft.weightKg, healthy.maxKg) + 6) / 10) * 10;
      const pct = (kg: number) =>
        `${Math.min(100, Math.max(0, ((kg - scaleMin) / (scaleMax - scaleMin)) * 100))}%` as const;
      const unsafe =
        planResult && !planResult.ok && planResult.reason === 'unsafe_pace' ? planResult : null;
      const dateChip = (label: string, days: number) => {
        const date = new Date(`${today}T00:00:00Z`);
        date.setUTCDate(date.getUTCDate() + days);
        return { label, iso: date.toISOString().slice(0, 10) };
      };
      const timeframeOptions = [
        {
          label: 'Healthy pace (rec.)',
          selected: draft.requestedDate == null,
          onPress: () =>
            update({
              requestedDate: null,
              paceKgPerWeek: draft.paceKgPerWeek ?? paceOptions(draft)[1]?.pace ?? 0.5,
            }),
        },
        ...[dateChip('3 months', 90), dateChip('6 months', 180)].map((d) => ({
          label: d.label,
          selected: draft.requestedDate === d.iso,
          onPress: () => update({ requestedDate: d.iso, paceKgPerWeek: null }),
        })),
        {
          label:
            draft.requestedDate != null &&
            ![90, 180].some((days) => dateChip('', days).iso === draft.requestedDate)
              ? `Custom · ${formatDateShort(draft.requestedDate)}`
              : 'Custom date',
          selected:
            draft.requestedDate != null &&
            ![90, 180].some((days) => dateChip('', days).iso === draft.requestedDate),
          onPress: () => {
            // Custom = 6 weeks out, which exercises the guardrail honestly.
            const d = dateChip('Custom', 42);
            update({ requestedDate: d.iso, paceKgPerWeek: null });
          },
        },
      ];
      const plan = planResult?.ok ? planResult.plan : null;
      const statWell = (label: string, statValue: string, valueColor?: string) => (
        <View
          style={{
            flex: 1,
            borderRadius: 12,
            backgroundColor: sc.mist,
            padding: 16,
            gap: 2,
          }}
        >
          <Text style={t.caption}>{label}</Text>
          <Text style={[t.title, valueColor ? { color: valueColor } : null]}>{statValue}</Text>
        </View>
      );
      return (
        <>
          <SectionCard>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <View
                style={{
                  borderRadius: 999,
                  backgroundColor: sc.mist,
                  borderWidth: 1,
                  borderColor: sc.line,
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                }}
              >
                <Text style={t.labelSm}>Now · {formatWeight(draft.weightKg, unit)}</Text>
              </View>
              <Icon name="arrow-right" size={20} color={sc.slate} />
              <View
                style={{
                  borderRadius: 999,
                  backgroundColor: sc.evergreenTint,
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                }}
              >
                <Text style={[t.labelSm, { color: onEvergreenSoft }]}>
                  Healthy: {healthy.minKg}–{healthy.maxKg} kg
                </Text>
              </View>
            </View>
            <BigStepper
              valueLabel={targetDisplay}
              unitLabel={unit}
              onMinus={() => update({ targetWeightKg: Math.round((target - 1) * 10) / 10 })}
              onPlus={() => update({ targetWeightKg: Math.round((target + 1) * 10) / 10 })}
              minusLabel="Decrease target weight"
              plusLabel="Increase target weight"
            />
            <View style={{ gap: 4 }}>
              <View
                style={{
                  height: 12,
                  borderRadius: 999,
                  backgroundColor: sc.line,
                  overflow: 'hidden',
                }}
              >
                <View
                  style={{
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    left: pct(healthy.minKg),
                    right: `${100 - parseFloat(pct(healthy.maxKg))}%`,
                    backgroundColor: sc.evergreenTint,
                    borderRadius: 999,
                  }}
                />
                <View
                  style={{
                    position: 'absolute',
                    top: -1,
                    left: pct(target),
                    marginLeft: -7,
                    width: 14,
                    height: 14,
                    borderRadius: 999,
                    backgroundColor: sc.evergreen,
                    borderWidth: 2,
                    borderColor: sc.surface,
                  }}
                />
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={t.caption}>
                  {unit === 'kg' ? `${scaleMin} kg` : `${Math.round(kgToLb(scaleMin))} lb`}
                </Text>
                <Text style={[t.caption, { color: sc.evergreen, fontFamily: 'Inter_500Medium' }]}>
                  Healthy range
                </Text>
                <Text style={t.caption}>
                  {unit === 'kg' ? `${scaleMax} kg` : `${Math.round(kgToLb(scaleMax))} lb`}
                </Text>
              </View>
            </View>
          </SectionCard>

          <View style={{ gap: 8 }}>
            <Text style={t.title}>Timeframe</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {timeframeOptions.map((option) => {
                const isUnsafeSelected = !!unsafe && option.selected;
                return (
                  <Pressable
                    key={option.label}
                    accessibilityRole="button"
                    accessibilityState={{ selected: option.selected }}
                    accessibilityLabel={option.label}
                    onPress={option.onPress}
                    style={{
                      width: '48%',
                      flexGrow: 1,
                      minHeight: 48,
                      borderRadius: 14,
                      paddingHorizontal: 12,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: isUnsafeSelected
                        ? '#FFF3DE'
                        : option.selected
                          ? sc.evergreen
                          : sc.surface,
                      borderWidth: isUnsafeSelected ? 2 : option.selected ? 0 : 1,
                      borderColor: isUnsafeSelected ? '#F2A93B' : sc.line,
                    }}
                  >
                    <Text
                      style={[
                        t.labelSm,
                        {
                          color: isUnsafeSelected
                            ? '#8A5A00'
                            : option.selected
                              ? '#FFFFFF'
                              : sc.ink,
                        },
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {unsafe ? (
            <View
              style={{
                borderRadius: 20,
                backgroundColor: '#FFF3DE',
                borderWidth: 1,
                borderColor: 'rgba(242,169,59,0.4)',
                padding: 20,
                gap: 16,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 16 }}>
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 999,
                    backgroundColor: sc.surface,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon name="shield-check-outline" size={22} color="#8A5A00" />
                </View>
                <Text style={[t.body, { flex: 1, color: '#8A5A00' }]}>
                  We can&apos;t set this pace. Losing{' '}
                  {formatWeight(Math.abs(draft.weightKg - target), unit)} that fast isn&apos;t safe
                  and usually comes back.
                </Text>
              </View>
              <View
                style={{
                  borderRadius: 12,
                  backgroundColor: sc.surface,
                  borderWidth: 1,
                  borderColor: 'rgba(242,169,59,0.3)',
                  padding: 16,
                  gap: 8,
                }}
              >
                <Text style={t.caption}>Recommended option</Text>
                <Text style={t.title}>
                  Healthy pace: {unsafe.suggestedPaceKgPerWeek} kg/week · reach{' '}
                  {formatWeight(target, unit)} by{' '}
                  {unsafe.suggestedGoalDate ? formatDateShort(unsafe.suggestedGoalDate) : '—'}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Use healthy pace"
                  onPress={() =>
                    update({
                      requestedDate: unsafe.suggestedGoalDate ?? null,
                      paceKgPerWeek: null,
                    })
                  }
                  style={{
                    minHeight: 48,
                    borderRadius: 14,
                    backgroundColor: sc.coral,
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginTop: 4,
                  }}
                >
                  <Text style={[t.labelLg, { color: sc.ink }]}>Use healthy pace</Text>
                </Pressable>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Pick another date"
                onPress={() => update({ requestedDate: null })}
                style={{
                  alignItems: 'center',
                  paddingVertical: 4,
                  minHeight: 40,
                  justifyContent: 'center',
                }}
              >
                <Text style={[t.labelSm, { color: sc.evergreen }]}>Pick another date</Text>
              </Pressable>
            </View>
          ) : plan ? (
            <SectionCard>
              <View style={{ flexDirection: 'row', gap: 16 }}>
                {statWell('Daily target', `${plan.dailyKcal.toLocaleString()} kcal/day`)}
                {statWell(
                  'Steady pace',
                  plan.paceKgPerWeek > 0 ? `${plan.paceKgPerWeek} kg/week` : 'Steady',
                )}
              </View>
              <View style={{ flexDirection: 'row', gap: 16 }}>
                {statWell('Goal date', formatDateShort(plan.goalDate), sc.evergreen)}
                {statWell('Water target', `${plan.waterGlasses} glasses`)}
              </View>
            </SectionCard>
          ) : null}
        </>
      );
    }
    case 'B10': {
      const styles: { value: DietStyle; icon: IconName; title: string; subtitle: string }[] = [
        {
          value: 'balanced',
          icon: 'silverware-fork-knife',
          title: 'Balanced',
          subtitle: 'A bit of everything, easiest to keep',
        },
        {
          value: 'higher_protein',
          icon: 'egg-outline',
          title: 'Higher protein',
          subtitle: 'Keeps you full, protects muscle',
        },
        {
          value: 'lower_carb',
          icon: 'leaf',
          title: 'Lower carb',
          subtitle: 'Fewer starches and sugars',
        },
        {
          value: 'moderate_carb',
          icon: 'grain',
          title: 'Moderate carb',
          subtitle: 'Steady energy, smaller portions',
        },
        {
          value: 'plant_protein',
          icon: 'spa-outline',
          title: 'Plant-based protein',
          subtitle: 'Vegetarian or vegan, protein-rich',
        },
      ];
      return (
        <>
          {styles.map((s) => (
            <View key={s.value}>
              <StitchOptionCard
                icon={s.icon}
                title={s.title}
                subtitle={s.subtitle}
                selected={draft.dietStyle === s.value}
                onPress={() => update({ dietStyle: s.value })}
              />
              {s.value === 'balanced' ? (
                <View
                  style={{
                    position: 'absolute',
                    top: 16,
                    right: 16,
                    borderRadius: 999,
                    backgroundColor: sc.lime,
                    paddingHorizontal: 10,
                    paddingVertical: 2,
                  }}
                >
                  <Text style={[t.labelSm, { color: sc.ink }]}>Recommended</Text>
                </View>
              ) : null}
            </View>
          ))}
          <Text style={[t.caption, { textAlign: 'center' }]}>You can change this anytime.</Text>
        </>
      );
    }
    case 'B11': {
      const slotLabels: Record<string, string> = {
        breakfast: 'Breakfast',
        lunch: 'Lunch',
        snack: 'Afternoon snack',
        dinner: 'Dinner',
        evening_snack: 'Evening snack',
      };
      const setMeal = (index: number, patch: Partial<(typeof draft.schedule.meals)[number]>) =>
        update({
          schedule: {
            ...draft.schedule,
            meals: draft.schedule.meals.map((m, i) => (i === index ? { ...m, ...patch } : m)),
          },
        });
      const timeCard = (
        label: string,
        icon: IconName,
        value: string,
        onShift: (delta: number) => void,
      ) => (
        <View
          style={{
            flex: 1,
            backgroundColor: sc.surface,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: sc.line,
            padding: 20,
            gap: 6,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon name={icon} size={18} color={sc.evergreen} />
            <Text style={t.caption}>{label}</Text>
          </View>
          <Text style={t.title}>{formatTime12h(value)}</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[-30, 30].map((delta) => (
              <Pressable
                key={delta}
                accessibilityRole="button"
                accessibilityLabel={`${label} ${delta < 0 ? 'earlier' : 'later'} by 30 minutes`}
                onPress={() => onShift(delta)}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  backgroundColor: sc.mist,
                  borderWidth: 1,
                  borderColor: sc.line,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon name={delta < 0 ? 'minus' : 'plus'} size={18} color={sc.ink} />
              </Pressable>
            ))}
          </View>
        </View>
      );
      return (
        <>
          <View style={{ flexDirection: 'row', gap: 16 }}>
            {timeCard('I usually wake up', 'weather-sunny', draft.schedule.wake, (delta) =>
              update({
                schedule: { ...draft.schedule, wake: shiftTime(draft.schedule.wake, delta) },
              }),
            )}
            {timeCard('I usually sleep', 'bed-outline', draft.schedule.sleep, (delta) =>
              update({
                schedule: { ...draft.schedule, sleep: shiftTime(draft.schedule.sleep, delta) },
              }),
            )}
          </View>
          <View
            style={{
              backgroundColor: sc.surface,
              borderRadius: 20,
              borderWidth: 1,
              borderColor: sc.line,
              overflow: 'hidden',
            }}
          >
            <Text style={[t.title, { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 8 }]}>
              Your meal times
            </Text>
            {draft.schedule.meals.map((meal, i) => (
              <View
                key={meal.slot}
                style={{
                  minHeight: 56,
                  paddingHorizontal: 20,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  borderTopWidth: 1,
                  borderTopColor: sc.line,
                  backgroundColor: meal.enabled ? sc.surface : 'rgba(246,248,244,0.6)',
                }}
              >
                <Text style={[t.bodyLg, { color: meal.enabled ? sc.ink : sc.slate }]}>
                  {slotLabels[meal.slot] ?? meal.slot}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  {meal.enabled ? (
                    <>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`${slotLabels[meal.slot]} earlier`}
                        onPress={() => setMeal(i, { time: shiftTime(meal.time, -30) })}
                        style={{
                          minWidth: 32,
                          minHeight: 40,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Icon name="minus" size={16} color={sc.slate} />
                      </Pressable>
                      <Text style={[t.labelSm, { color: sc.evergreen }]}>
                        {formatTime12h(meal.time)}
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`${slotLabels[meal.slot]} later`}
                        onPress={() => setMeal(i, { time: shiftTime(meal.time, 30) })}
                        style={{
                          minWidth: 32,
                          minHeight: 40,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Icon name="plus" size={16} color={sc.slate} />
                      </Pressable>
                    </>
                  ) : (
                    <Text style={[t.labelSm, { color: sc.slate }]}>Off</Text>
                  )}
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: meal.enabled }}
                    accessibilityLabel={`${slotLabels[meal.slot]} reminders`}
                    onPress={() => setMeal(i, { enabled: !meal.enabled })}
                    style={{
                      width: 28,
                      height: 28,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <View
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: 4,
                        borderWidth: 1,
                        borderColor: meal.enabled ? sc.evergreen : sc.line,
                        backgroundColor: meal.enabled ? sc.evergreen : sc.surface,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {meal.enabled ? <Icon name="check" size={14} color="#FFFFFF" /> : null}
                    </View>
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
          <Text style={[t.caption, { textAlign: 'center' }]}>
            We&apos;ll time your meal and water reminders to fit.
          </Text>
        </>
      );
    }
    case 'B12': {
      const promises: { icon: IconName; title: string; body: string }[] = [
        {
          icon: 'lock-outline',
          title: 'Private by default',
          body: 'Your data and progress are never shared unless you tap share.',
        },
        {
          icon: 'scale-balance',
          title: 'Honest numbers',
          body: "Calories are shown as ranges, because photos can't be exact.",
        },
        {
          icon: 'shield-check-outline',
          title: 'Safe goals only',
          body: "We won't set a pace that harms you.",
        },
        {
          icon: 'auto-fix',
          title: 'Real projections, not filters',
          body: 'Your future body follows your data.',
        },
      ];
      return (
        <>
          {promises.map((promise) => (
            <View
              key={promise.title}
              style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                gap: 16,
                backgroundColor: sc.surface,
                borderRadius: 20,
                borderWidth: 1,
                borderColor: sc.line,
                padding: 20,
              }}
            >
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  backgroundColor: sc.evergreenTint,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon name={promise.icon} size={22} color={sc.evergreen} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={t.title}>{promise.title}</Text>
                <Text style={t.bodySlate}>{promise.body}</Text>
              </View>
            </View>
          ))}
          <StitchToggleRow
            label="Personalised suggestions"
            subtitle="Use my answers to tailor meals and reminders."
            value={draft.personalisationConsent}
            onValueChange={(personalisationConsent) => update({ personalisationConsent })}
          />
          <StitchToggleRow
            label="Anonymous analytics"
            subtitle="Helps us improve Shapeward. Never includes your weight or health notes."
            value={draft.analyticsConsent}
            onValueChange={(analyticsConsent) => update({ analyticsConsent })}
          />
          <Text
            style={[
              t.labelSm,
              { color: sc.evergreen, textAlign: 'center', textDecorationLine: 'underline' },
            ]}
          >
            Read our privacy policy
          </Text>
        </>
      );
    }
    case 'B13':
      return <AvatarStep draft={draft} update={update} />;
    case 'B14':
      return <FutureBodyStep draft={draft} today={today} planResult={planResult} />;
    case 'B15': {
      const nowKg = draft.weightKg;
      const goalKg = planResult?.ok ? planResult.plan.targetWeightKg : draft.targetWeightKg;
      const benefits = [
        'Live future body that updates with your habits',
        'Month 1, Month 3 and Goal timeline',
        'Unlimited photo logging',
        'Unlimited menu scans when you eat out',
        'Personal meal alternatives and full-day plan',
      ];
      const planCard = (title: string, sub: string, selected: boolean, badge?: string) => (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            borderRadius: 20,
            backgroundColor: sc.surface,
            borderWidth: selected ? 2 : 1,
            borderColor: selected ? sc.evergreen : sc.line,
            padding: 20,
          }}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={t.title}>{title}</Text>
              {badge ? (
                <View
                  style={{
                    borderRadius: 999,
                    backgroundColor: sc.lime,
                    paddingHorizontal: 10,
                    paddingVertical: 2,
                  }}
                >
                  <Text style={[t.labelSm, { color: sc.ink }]}>{badge}</Text>
                </View>
              ) : null}
            </View>
            <Text style={t.bodySlate}>{sub}</Text>
          </View>
          <Icon
            name={selected ? 'check-circle' : 'radiobox-blank'}
            size={22}
            color={selected ? sc.evergreen : sc.line}
          />
        </View>
      );
      return (
        <>
          <SectionCard>
            <View style={{ flexDirection: 'row', gap: 16 }}>
              <View
                style={{
                  width: 80,
                  height: 96,
                  borderRadius: 12,
                  backgroundColor: sc.mist,
                  overflow: 'hidden',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Image
                  source={paywallImage}
                  style={{ width: 80, height: 96 }}
                  resizeMode="contain"
                  accessibilityLabel="Avatar preview"
                />
              </View>
              <View style={{ flex: 1, flexDirection: 'row', gap: 8 }}>
                {['Month 1', 'Month 3'].map((label) => (
                  <View
                    key={label}
                    style={{
                      flex: 1,
                      borderRadius: 12,
                      backgroundColor: 'rgba(238,255,191,0.7)',
                      borderWidth: 1,
                      borderColor: sc.lime,
                      padding: 8,
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 4,
                    }}
                  >
                    <Icon name="lock-outline" size={16} color={sc.ink} />
                    <Text style={t.labelSm}>{label}</Text>
                  </View>
                ))}
              </View>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={t.caption}>
                Now {nowKg != null ? formatWeight(nowKg, draft.weightUnit) : '—'}
              </Text>
              <Text style={t.caption}>→</Text>
              <Text style={[t.caption, { color: sc.evergreen }]}>
                Goal {goalKg != null ? formatWeight(goalKg, draft.weightUnit) : '—'}
              </Text>
            </View>
          </SectionCard>
          <SectionCard gap={8}>
            {benefits.map((line) => (
              <View key={line} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                <Icon name="check-circle" size={20} color="#2E9E6B" />
                <Text style={[t.body, { flex: 1 }]}>{line}</Text>
              </View>
            ))}
          </SectionCard>
          <View style={{ gap: 8 }}>
            {planCard(
              `Yearly · ${PAYWALL_STUB.yearly.priceLabel.replace(' / year', '')}`,
              'About $5/month · 7-day free trial',
              true,
              'Save 50%',
            )}
            {planCard(
              `Monthly · ${PAYWALL_STUB.monthly.priceLabel.replace(' / month', '')}`,
              'Billed monthly',
              false,
            )}
          </View>
          <Text style={[t.caption, { textAlign: 'center' }]}>
            Premium billing is not switched on yet — everything in this version is free, and final
            local prices will come from Google Play. Cancel anytime.
            {props.guestMode
              ? ' Premium will need a free account first so it can attach to you.'
              : ''}
          </Text>
          <Text style={[t.caption, { textAlign: 'center' }]}>
            Restore purchase · Terms · Privacy
          </Text>
        </>
      );
    }
    case 'B16': {
      if (!planResult?.ok) {
        return (
          <ErrorCard message="Your plan could not be built yet — go back and check the earlier steps." />
        );
      }
      const plan = planResult.plan;
      const tile = (
        label: string,
        tileValue: string,
        unitLabel: string,
        bg: string,
        labelColor: string,
      ) => (
        <View style={{ flex: 1, borderRadius: 12, backgroundColor: bg, padding: 16, gap: 4 }}>
          <Text style={[t.caption, { color: labelColor }]}>{label}</Text>
          <Text style={t.displayNum}>{tileValue}</Text>
          <Text style={t.caption}>{unitLabel}</Text>
        </View>
      );
      return (
        <>
          <SectionCard>
            <View style={{ flexDirection: 'row', gap: 16 }}>
              {tile(
                'Daily target',
                plan.dailyKcal.toLocaleString(),
                'kcal a day',
                'rgba(216,243,234,0.6)',
                onEvergreenSoft,
              )}
              {tile(
                'Hydration',
                String(plan.waterGlasses),
                'glasses of water',
                'rgba(227,243,255,0.7)',
                '#00354A',
              )}
            </View>
            <View style={{ flexDirection: 'row', gap: 16 }}>
              {tile(
                'Steady pace',
                plan.paceKgPerWeek > 0 ? String(plan.paceKgPerWeek) : '—',
                'kg a week',
                sc.mist,
                sc.slate,
              )}
              {tile(
                'Target date',
                formatDateShort(plan.goalDate),
                `${daysUntil(today, plan.goalDate)} days to go`,
                '#EEFFBF',
                '#273500',
              )}
            </View>
            <View style={{ gap: 8 }}>
              <MacroBar
                label="Protein"
                grams={plan.macros.proteinG}
                targetG={plan.macros.proteinG}
                color={sc.protein}
              />
              <MacroBar
                label="Carbs"
                grams={plan.macros.carbsG}
                targetG={plan.macros.carbsG}
                color={sc.carbs}
              />
              <MacroBar
                label="Fat"
                grams={plan.macros.fatG}
                targetG={plan.macros.fatG}
                color={sc.fat}
              />
              <Text style={t.caption}>
                Plus about {plan.macros.fibreG} g of fibre and {plan.waterMl.toLocaleString()} ml of
                water a day.
              </Text>
            </View>
          </SectionCard>
          <SectionCard>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
              <Image
                source={nowImage}
                style={{ width: 56, height: 64, borderRadius: 12, backgroundColor: sc.mist }}
                resizeMode="contain"
                accessibilityLabel="Your avatar"
              />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={t.caption}>Your trajectory</Text>
                <Text style={t.title}>
                  Now{' '}
                  {draft.weightKg != null ? formatWeight(draft.weightKg, draft.weightUnit) : '—'} →
                  Goal {formatWeight(plan.targetWeightKg, draft.weightUnit)}
                </Text>
              </View>
            </View>
          </SectionCard>
          {props.guestMode ? (
            <InfoCard
              title="No account needed"
              message="Your plan will be saved only on this phone. Create a free account anytime in Profile to back it up and unlock AI logging."
            />
          ) : null}
          <SectionCard>
            <Text style={t.title}>What happens next</Text>
            {[
              "We'll suggest every meal",
              'One-tap water and food logging',
              'Your future body updates every weigh-in',
            ].map((line) => (
              <View key={line} style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                <View
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 999,
                    backgroundColor: '#EEFFBF',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon name="check" size={16} color={sc.evergreen} />
                </View>
                <Text style={[t.body, { flex: 1 }]}>{line}</Text>
              </View>
            ))}
          </SectionCard>
          {planResult.notes.includes('kcal_floor_applied') ? (
            <InfoCard message="We raised your daily budget to a safe minimum. Eating below that is not something Shapeward will plan for you." />
          ) : null}
          {planResult.notes.includes('pregnancy_maintain_doctor_note') ? (
            <InfoCard message="This is a maintain plan for pregnancy/breastfeeding. Please check it with your doctor or midwife." />
          ) : null}
          <Disclaimer />
        </>
      );
    }
    case 'B17':
      return <AccountStep {...props} />;
    case 'B18': {
      const notifications: {
        icon: IconName;
        tileBg: string;
        iconColor: string;
        title: string;
        message: string;
      }[] = [
        {
          icon: 'silverware-fork-knife',
          tileBg: sc.evergreen,
          iconColor: '#FFFFFF',
          title: `Shapeward · ${formatTime12h(draft.schedule.meals.find((m) => m.slot === 'lunch')?.time ?? '13:00')}`,
          message: `Lunch at ${formatTime12h(draft.schedule.meals.find((m) => m.slot === 'lunch')?.time ?? '13:00')} — your suggested meal is ready to log`,
        },
        {
          icon: 'water-outline',
          tileBg: '#E3F3FF',
          iconColor: '#00354A',
          title: 'Shapeward · Hydration',
          message: '2 more glasses before 6 PM to stay on track',
        },
        {
          icon: 'scale-bathroom',
          tileBg: '#EEFFBF',
          iconColor: '#273500',
          title: 'Shapeward · Weigh-in',
          message: 'Weigh-in morning: see your future body update',
        },
      ];
      return (
        <>
          {props.saveError ? <ErrorCard message={props.saveError} /> : null}
          <View
            style={{
              borderRadius: 28,
              backgroundColor: 'rgba(216,243,234,0.6)',
              borderWidth: 1,
              borderColor: 'rgba(31,111,92,0.2)',
              padding: 20,
              gap: 16,
            }}
          >
            <Text style={[t.displayNum, { textAlign: 'center', paddingVertical: 4 }]}>12:55</Text>
            {notifications.map((n) => (
              <View
                key={n.title}
                style={{
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  gap: 16,
                  backgroundColor: sc.surface,
                  borderRadius: 20,
                  borderWidth: 1,
                  borderColor: sc.line,
                  padding: 16,
                }}
              >
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 8,
                    backgroundColor: n.tileBg,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon name={n.icon} size={18} color={n.iconColor} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={t.labelSm}>{n.title}</Text>
                  <Text style={t.bodySlate}>{n.message}</Text>
                </View>
              </View>
            ))}
          </View>
          <Text style={[t.bodyLg, { color: sc.slate, textAlign: 'center' }]}>
            Quiet hours while you sleep. Turn any reminder off anytime.
          </Text>
          <StitchToggleRow
            label="Meal reminders"
            subtitle="A nudge at your meal times."
            value={draft.notificationPrefs.meals}
            onValueChange={(meals) =>
              update({ notificationPrefs: { ...draft.notificationPrefs, meals } })
            }
          />
          <StitchToggleRow
            label="Water nudges"
            subtitle="Only when you are behind — never spam."
            value={draft.notificationPrefs.water}
            onValueChange={(water) =>
              update({ notificationPrefs: { ...draft.notificationPrefs, water } })
            }
          />
          <StitchToggleRow
            label="Weekly weigh-in"
            subtitle="One gentle check-in a week."
            value={draft.notificationPrefs.weighIn}
            onValueChange={(weighIn) =>
              update({ notificationPrefs: { ...draft.notificationPrefs, weighIn } })
            }
          />
          <StitchToggleRow
            label="Streak saver"
            subtitle="An evening reminder if nothing is logged yet."
            value={draft.notificationPrefs.streak}
            onValueChange={(streak) =>
              update({ notificationPrefs: { ...draft.notificationPrefs, streak } })
            }
          />
          <Text style={[t.caption, { textAlign: 'center' }]}>
            We will ask for notification permission when reminders switch on in the next update.
            Your choices are saved with your plan now.
          </Text>
        </>
      );
    }
    default:
      return null;
  }
}

function UnitToggle(props: { draft: OnboardingDraft; update: StepProps['update'] }) {
  const metric = props.draft.weightUnit === 'kg';
  const segment = (label: string, selected: boolean, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 4,
        backgroundColor: selected ? sc.evergreen : 'transparent',
      }}
    >
      <Text style={[t.labelSm, { color: selected ? '#FFFFFF' : sc.slate }]}>{label}</Text>
    </Pressable>
  );
  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: sc.surface,
        borderWidth: 1,
        borderColor: sc.line,
        borderRadius: 999,
        padding: 2,
      }}
    >
      {segment('kg / cm', metric, () => props.update({ weightUnit: 'kg', heightUnit: 'cm' }))}
      {segment('lb / ft', !metric, () => props.update({ weightUnit: 'lb', heightUnit: 'ftin' }))}
    </View>
  );
}

function AboutYouStep(props: { draft: OnboardingDraft; update: StepProps['update'] }) {
  const { draft, update } = props;
  const currentYear = new Date().getFullYear();
  // Stitch shows an age stepper (sample 32). Storage stays birthYear; the
  // 18+ safety gate wins over the design's 16 minimum.
  useEffect(() => {
    if (draft.birthYear == null) update({ birthYear: currentYear - 32 });
  }, []);
  const age = draft.birthYear != null ? currentYear - draft.birthYear : 32;
  const setAge = (next: number) =>
    update({ birthYear: currentYear - Math.min(99, Math.max(18, next)) });
  const options: { value: SexForCalc; label: string }[] = [
    { value: 'female', label: 'Female' },
    { value: 'male', label: 'Male' },
    { value: 'unspecified', label: 'Prefer not to say' },
  ];
  return (
    <>
      <SectionCard>
        <Text style={t.title}>Age</Text>
        <BigStepper
          valueLabel={String(age)}
          unitLabel="years"
          onMinus={() => setAge(age - 1)}
          onPlus={() => setAge(age + 1)}
          minusLabel="Decrease age"
          plusLabel="Increase age"
        />
        <Text style={t.caption}>Shapeward plans are for adults (18+).</Text>
      </SectionCard>
      <SectionCard>
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <Text style={[t.title, { flex: 1 }]}>Sex used for calorie calculation</Text>
          <Icon name="information-outline" size={20} color={sc.slate} />
        </View>
        <ChipWrap>
          {options.map((o) => (
            <StitchChip
              key={o.value}
              label={o.label}
              minHeight={48}
              selected={draft.sexForCalc === o.value}
              onPress={() => update({ sexForCalc: o.value })}
            />
          ))}
        </ChipWrap>
        <Text style={t.caption}>Only used for the energy formula.</Text>
      </SectionCard>
      <SectionCard gap={8}>
        <StitchInput
          label="What should we call you?"
          value={draft.displayName}
          onChangeText={(displayName) => update({ displayName })}
          placeholder="e.g. Sam"
          autoCapitalize="words"
        />
      </SectionCard>
    </>
  );
}

function HeightWeightStep(props: { draft: OnboardingDraft; update: StepProps['update'] }) {
  const { draft, update } = props;
  const metric = draft.weightUnit === 'kg';
  // Stitch sliders with sample defaults (175 cm / 84 kg) shown for confirmation.
  useEffect(() => {
    const patch: Partial<OnboardingDraft> = {};
    if (draft.heightCm == null) patch.heightCm = 175;
    if (draft.weightKg == null) patch.weightKg = 84;
    if (Object.keys(patch).length > 0) update(patch);
  }, []);
  const heightCm = draft.heightCm ?? 175;
  const weightKg = draft.weightKg ?? 84;
  const ftIn = cmToFtIn(heightCm);
  const heightLabel = metric ? String(Math.round(heightCm)) : `${ftIn.ft}′${ftIn.inches}″`;
  const weightLabel = metric ? String(Math.round(weightKg)) : String(Math.round(kgToLb(weightKg)));
  const lockRow = (
    <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 }}>
      <Icon name="lock-outline" size={16} color={sc.evergreen} />
      <Text style={t.caption}>Your data stays private.</Text>
    </View>
  );
  const ticks = (left: string, mid: string, right: string) => (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <Text style={t.caption}>{left}</Text>
      <Text style={t.caption}>{mid}</Text>
      <Text style={t.caption}>{right}</Text>
    </View>
  );
  const cardHeader = (title: string) => (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <Text style={t.title}>{title}</Text>
      <Text style={[t.caption, { color: sc.evergreen }]}>Tap number to type</Text>
    </View>
  );
  return (
    <>
      <SectionCard>
        {cardHeader('Height')}
        <View
          style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'baseline', gap: 6 }}
        >
          <Text style={t.displayNum}>{heightLabel}</Text>
          <Text style={t.bodyLg}>{metric ? 'cm' : 'ft / in'}</Text>
        </View>
        <StitchSlider
          accessibilityLabel="Height"
          value={heightCm}
          min={140}
          max={210}
          onValueChange={(heightCmNext) => update({ heightCm: Math.round(heightCmNext) })}
        />
        {ticks(metric ? '140 cm' : '4′7″', metric ? '175 cm' : '5′9″', metric ? '210 cm' : '6′11″')}
      </SectionCard>
      <SectionCard>
        {cardHeader('Current weight')}
        <View
          style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'baseline', gap: 6 }}
        >
          <Text style={t.displayNum}>{weightLabel}</Text>
          <Text style={t.bodyLg}>{metric ? 'kg' : 'lb'}</Text>
        </View>
        <StitchSlider
          accessibilityLabel="Current weight"
          value={weightKg}
          min={40}
          max={160}
          onValueChange={(weightKgNext) => update({ weightKg: Math.round(weightKgNext) })}
        />
        {ticks(
          metric ? '40 kg' : '88 lb',
          metric ? '100 kg' : '220 lb',
          metric ? '160 kg' : '353 lb',
        )}
      </SectionCard>
      {lockRow}
    </>
  );
}

function FoodPrefsStep(props: { draft: OnboardingDraft; update: StepProps['update'] }) {
  const { draft, update } = props;
  const prefs: { value: DietPref; label: string }[] = [
    { value: 'halal', label: 'Halal' },
    { value: 'vegetarian', label: 'Vegetarian' },
    { value: 'vegan', label: 'Vegan' },
    { value: 'pescatarian', label: 'Pescatarian' },
    { value: 'gluten_free', label: 'Gluten-free' },
    { value: 'dairy_free', label: 'Dairy-free' },
    { value: 'kosher', label: 'Kosher' },
  ];
  const allergens = ['Peanuts', 'Tree nuts', 'Dairy', 'Eggs', 'Gluten', 'Shellfish', 'Soy', 'Fish'];
  const [otherAllergen, setOtherAllergen] = useState('');
  const [showOther, setShowOther] = useState(false);
  const toggle = <T,>(list: T[], value: T): T[] =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
  const dislikeTags = draft.dislikes
    .split(',')
    .map((d) => d.trim())
    .filter(Boolean);
  return (
    <>
      <SectionCard>
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'baseline',
            gap: 8,
          }}
        >
          <Text style={t.title}>Dietary preferences</Text>
          <Text style={t.caption}>Choose any</Text>
        </View>
        <ChipWrap>
          {prefs.map((p) => (
            <StitchChip
              key={p.value}
              label={p.label}
              selected={draft.dietPrefs.includes(p.value)}
              onPress={() => update({ dietPrefs: toggle(draft.dietPrefs, p.value) })}
            />
          ))}
          <StitchChip
            label="No preference"
            selected={draft.dietPrefs.length === 0}
            onPress={() => update({ dietPrefs: [] })}
          />
        </ChipWrap>
      </SectionCard>
      <SectionCard>
        <Text style={t.title}>Allergies</Text>
        <ChipWrap>
          {allergens.map((a) => (
            <StitchChip
              key={a}
              label={a}
              selected={draft.allergens.includes(a)}
              onPress={() => update({ allergens: toggle(draft.allergens, a) })}
            />
          ))}
          {draft.allergens
            .filter((a) => !allergens.includes(a))
            .map((a) => (
              <StitchChip
                key={a}
                label={a}
                selected
                onPress={() => update({ allergens: toggle(draft.allergens, a) })}
              />
            ))}
          <StitchChip label="+ Add other" tone="soft" onPress={() => setShowOther(!showOther)} />
        </ChipWrap>
        {showOther ? (
          <StitchInput
            value={otherAllergen}
            onChangeText={setOtherAllergen}
            placeholder="Type an allergy, then tap Add"
            autoCapitalize="words"
          />
        ) : null}
        {showOther && otherAllergen.trim() ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Add ${otherAllergen.trim()} allergy`}
            onPress={() => {
              update({ allergens: [...draft.allergens, otherAllergen.trim()] });
              setOtherAllergen('');
              setShowOther(false);
            }}
            style={{ alignSelf: 'flex-start', minHeight: 40, justifyContent: 'center' }}
          >
            <Text style={[t.labelLg, { color: sc.evergreen }]}>Add allergy</Text>
          </Pressable>
        ) : null}
      </SectionCard>
      <SectionCard>
        <Text style={t.title}>Foods you dislike</Text>
        <StitchInput
          icon="magnify"
          value={draft.dislikes}
          onChangeText={(dislikes) => update({ dislikes })}
          placeholder="Search a food"
        />
        {dislikeTags.length > 0 ? (
          <ChipWrap>
            {dislikeTags.map((tag) => (
              <Pressable
                key={tag}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${tag}`}
                onPress={() =>
                  update({ dislikes: dislikeTags.filter((d) => d !== tag).join(', ') })
                }
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  borderRadius: 999,
                  backgroundColor: sc.evergreenTint,
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                }}
              >
                <Text style={[t.labelSm, { color: onEvergreenSoft }]}>{tag}</Text>
                <Text
                  style={[t.labelSm, { color: onEvergreenSoft, fontFamily: 'Inter_600SemiBold' }]}
                >
                  ×
                </Text>
              </Pressable>
            ))}
          </ChipWrap>
        ) : null}
        <Text style={t.caption}>These foods will never appear in your plan.</Text>
      </SectionCard>
    </>
  );
}

function HealthNotesStep(props: { draft: OnboardingDraft; update: StepProps['update'] }) {
  const { draft, update } = props;
  const flags: { value: HealthFlag; label: string }[] = [
    { value: 't2_diabetes', label: 'Type 2 diabetes' },
    { value: 'thyroid', label: 'Thyroid condition' },
    { value: 'pcos', label: 'PCOS' },
    { value: 'high_bp', label: 'High blood pressure' },
    { value: 'pregnant_or_breastfeeding', label: 'Pregnant or breastfeeding' },
  ];
  const toggle = (value: HealthFlag) =>
    update({
      healthFlags: draft.healthFlags.includes(value)
        ? draft.healthFlags.filter((f) => f !== value)
        : [...draft.healthFlags, value],
    });
  return (
    <>
      <View
        style={{
          backgroundColor: sc.surface,
          borderRadius: 20,
          borderWidth: 1,
          borderColor: sc.line,
          overflow: 'hidden',
        }}
      >
        {flags.map((f) => (
          <CheckboxRow
            key={f.value}
            label={f.label}
            checked={draft.healthFlags.includes(f.value)}
            onPress={() => toggle(f.value)}
          />
        ))}
        <CheckboxRow
          label="None of these"
          emphasized
          last
          checked={draft.healthFlags.length === 0}
          onPress={() => update({ healthFlags: [] })}
        />
      </View>
      <InfoCard
        message="Shapeward gives general lifestyle guidance, not medical advice. If you have a medical condition, please check with your doctor before changing your diet."
        caption="If pregnant or breastfeeding is selected, Shapeward will not set a weight-loss target."
      />
      <StitchToggleRow
        label="I consent to Shapeward using my health answers to build my plan"
        subtitle="Stored privately on your account. Delete any time. Required to continue."
        value={draft.healthConsent}
        onValueChange={(healthConsent) => update({ healthConsent })}
      />
    </>
  );
}

/**
 * Distinct hair-style icons (Imran: "all hair style is looking same").
 * Each style is a different silhouette at chip size: bald (shine only),
 * buzz (thin cap), short (thick cap + sideburns), curly (bubble cluster),
 * wavy (scalloped fringe), long (hair down both sides to the shoulders).
 */
function HairStyleIcon(props: { style: number; color: string }) {
  const { style, color } = props;
  const face = <Ellipse cx={24} cy={27} rx={10} ry={12} fill="#F3D9C6" />;
  const eyes = (
    <>
      <Circle cx={20.5} cy={28} r={1.1} fill="#14201C" />
      <Circle cx={27.5} cy={28} r={1.1} fill="#14201C" />
      <Path d="M21 33 Q24 35 27 33" stroke="#14201C" strokeWidth={1.2} fill="none" />
    </>
  );
  return (
    <Svg width={34} height={34} viewBox="0 0 48 48">
      {style === 5 ? (
        <Path
          d="M12 44 L12 24 A12 13 0 0 1 36 24 L36 44 L30 44 L30 26 A6 7 0 0 0 18 26 L18 44 Z"
          fill={color}
        />
      ) : null}
      {face}
      {style === 0 ? (
        <Path d="M17 19 A9 10 0 0 1 24 15.5" stroke={color} strokeWidth={2} fill="none" />
      ) : null}
      {style === 1 ? (
        <Path d="M14.5 25 A10.5 12 0 0 1 33.5 25 L33.5 21 A10.5 9 0 0 0 14.5 21 Z" fill={color} />
      ) : null}
      {style === 2 ? (
        <Path
          d="M13.5 29 L13.5 22 A11 12 0 0 1 34.5 22 L34.5 29 L31 29 L31 23 A7.5 7 0 0 0 17 23 L17 29 Z"
          fill={color}
        />
      ) : null}
      {style === 3 ? (
        <>
          <Circle cx={16} cy={19} r={5} fill={color} />
          <Circle cx={21} cy={14.5} r={5.5} fill={color} />
          <Circle cx={27} cy={14.5} r={5.5} fill={color} />
          <Circle cx={32} cy={19} r={5} fill={color} />
          <Circle cx={24} cy={18} r={5.5} fill={color} />
        </>
      ) : null}
      {style === 4 ? (
        <Path
          d="M13.5 26 A11 12 0 0 1 34.5 26 Q31 20 28 24 Q25 19 22 23.5 Q18.5 19.5 16 24 Q14.5 25.5 13.5 26 Z"
          fill={color}
        />
      ) : null}
      {eyes}
    </Svg>
  );
}

function AvatarStep(props: { draft: OnboardingDraft; update: StepProps['update'] }) {
  const { draft, update } = props;
  const avatar = draft.avatar;
  // Base follows the B2 sex answer — no Female/Male toggle here (Imran).
  const base = avatarBaseForSex(draft.sexForCalc, avatar.sexBase);
  const setAvatar = (patch: Partial<typeof avatar>) => update({ avatar: { ...avatar, ...patch } });
  const skinTones = [
    '#F7DFD2',
    '#ECC2A6',
    '#D9A17C',
    '#BE825A',
    '#9E6542',
    '#7A4B2E',
    '#5B3622',
    '#3D2315',
  ];
  return (
    <>
      <SectionCard>
        <View
          style={{
            borderRadius: 12,
            backgroundColor: sc.mist,
            paddingVertical: 8,
            alignItems: 'center',
          }}
        >
          <Image
            source={nowImage}
            style={{ height: 176, width: 132 }}
            resizeMode="contain"
            accessibilityLabel="Your stylized 3D avatar"
          />
          <View
            style={{
              width: 128,
              height: 12,
              borderRadius: 999,
              backgroundColor: 'rgba(216,243,234,0.8)',
              marginTop: -4,
            }}
          />
        </View>
      </SectionCard>
      <SectionCard gap={8}>
        <Text style={t.title}>Skin tone</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 4 }}>
          {skinTones.map((tone, index) => (
            <Pressable
              key={tone}
              accessibilityRole="button"
              accessibilityLabel={`Skin tone ${index + 1}`}
              accessibilityState={{ selected: avatar.skinTone === index }}
              onPress={() => setAvatar({ skinTone: index })}
              style={{
                width: 36,
                height: 36,
                borderRadius: 999,
                backgroundColor: tone,
                borderWidth: avatar.skinTone === index ? 2 : 1,
                borderColor: avatar.skinTone === index ? sc.evergreen : sc.line,
              }}
            />
          ))}
        </View>
      </SectionCard>
      <SectionCard gap={8}>
        <Text style={t.title}>Body shape</Text>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {(['A', 'B', 'C', 'D', 'E'] as const).map((shape) => {
            const selected = avatar.bodyShape === shape;
            return (
              <Pressable
                key={shape}
                accessibilityRole="button"
                accessibilityLabel={`Shape ${shape}`}
                accessibilityState={{ selected }}
                onPress={() => setAvatar({ bodyShape: shape })}
                style={{
                  flex: 1,
                  minHeight: 56,
                  borderRadius: 12,
                  paddingVertical: 8,
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                  borderWidth: selected ? 2 : 1,
                  borderColor: selected ? sc.evergreen : sc.line,
                  backgroundColor: selected ? evergreenSoft70 : sc.surface,
                }}
              >
                <Icon name="human" size={20} color={selected ? sc.evergreen : sc.slate} />
                <Text style={[t.caption, { color: selected ? sc.ink : sc.slate }]}>
                  Shape {shape}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </SectionCard>
      <SectionCard>
        <Text style={t.title}>Clothing style</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(['athletic', 'relaxed', 'modest'] as const).map((style) => (
            <View key={style} style={{ flex: 1 }}>
              <StitchChip
                label={style[0]!.toUpperCase() + style.slice(1)}
                minHeight={48}
                selected={avatar.clothing === style}
                onPress={() => setAvatar({ clothing: style })}
              />
            </View>
          ))}
        </View>
        {avatar.clothing === 'modest' && base === 'f' ? (
          <View
            style={{
              borderTopWidth: 1,
              borderTopColor: sc.line,
              paddingTop: 8,
            }}
          >
            <StitchToggleRow
              label="Include hijab"
              value={avatar.hijab}
              onValueChange={(hijab) => setAvatar({ hijab })}
            />
          </View>
        ) : null}
      </SectionCard>
      {!avatar.hijab ? (
        <SectionCard gap={8}>
          <Text style={t.title}>Hair style</Text>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {HAIR_STYLES.map((label, hair) => {
              const selected = avatar.hair === hair;
              return (
                <Pressable
                  key={label}
                  accessibilityRole="button"
                  accessibilityLabel={`Hair style: ${label}`}
                  accessibilityState={{ selected }}
                  onPress={() => setAvatar({ hair })}
                  style={{
                    flex: 1,
                    minHeight: 64,
                    borderRadius: 12,
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 2,
                    paddingVertical: 6,
                    borderWidth: selected ? 2 : 1,
                    borderColor: selected ? sc.evergreen : sc.line,
                    backgroundColor: selected ? evergreenSoft70 : sc.surface,
                  }}
                >
                  <HairStyleIcon style={hair} color={selected ? sc.evergreen : '#5B6B66'} />
                  <Text
                    style={[t.caption, { color: selected ? sc.ink : sc.slate, fontSize: 10 }]}
                    numberOfLines={1}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </SectionCard>
      ) : null}
      <Text style={[t.caption, { textAlign: 'center' }]}>Face photo option coming soon.</Text>
    </>
  );
}

function FutureBodyStep(props: {
  draft: OnboardingDraft;
  today: string;
  planResult: ReturnType<typeof computeOnboardingPlan>;
}) {
  const { draft, today, planResult } = props;
  const [split, setSplit] = useState(0.5);
  const [hero, setHero] = useState({ width: 0, height: 360 });
  const heroWidthRef = React.useRef(0);
  const panResponder = React.useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => {
          const width = heroWidthRef.current;
          if (width > 0) setSplit(Math.min(0.85, Math.max(0.15, e.nativeEvent.locationX / width)));
        },
        onPanResponderMove: (e) => {
          const width = heroWidthRef.current;
          if (width > 0) setSplit(Math.min(0.85, Math.max(0.15, e.nativeEvent.locationX / width)));
        },
      }),
    [],
  );
  if (
    !planResult?.ok ||
    draft.weightKg == null ||
    draft.heightCm == null ||
    !draft.sexForCalc ||
    !draft.activity ||
    draft.birthYear == null
  ) {
    return (
      <ErrorCard message="Finish the earlier steps so we can show your future body preview." />
    );
  }
  const plan = planResult.plan;
  const splitX = hero.width * split;
  const timelineCell = (
    label: string,
    weightLabel: string | null,
    variant: 'now' | 'locked' | 'goal',
  ) => (
    <View
      style={{
        flex: 1,
        borderRadius: 12,
        padding: 8,
        alignItems: 'center',
        gap: 4,
        backgroundColor:
          variant === 'goal' ? sc.evergreen : variant === 'now' ? evergreenSoft70 : sc.mist,
        borderWidth: variant === 'locked' ? 1 : 0,
        borderColor: sc.line,
      }}
    >
      {variant === 'locked' ? (
        <View
          style={{
            width: 20,
            height: 20,
            borderRadius: 999,
            backgroundColor: '#EEFFBF',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name="lock-outline" size={13} color={sc.ink} />
        </View>
      ) : null}
      <Text
        style={[
          t.labelSm,
          { color: variant === 'goal' ? '#FFFFFF' : variant === 'now' ? sc.evergreen : sc.slate },
        ]}
      >
        {label}
      </Text>
      {weightLabel ? (
        <Text style={[t.caption, { color: variant === 'goal' ? '#FFFFFF' : sc.ink }]}>
          {weightLabel}
        </Text>
      ) : null}
    </View>
  );
  return (
    <>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Compare Now and Goal body"
        accessibilityValue={{ min: 15, max: 85, now: Math.round(split * 100) }}
        onLayout={(e) => {
          heroWidthRef.current = e.nativeEvent.layout.width;
          setHero({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height });
        }}
        style={{
          height: 360,
          borderRadius: 20,
          backgroundColor: sc.surface,
          borderWidth: 1,
          borderColor: sc.line,
          overflow: 'hidden',
        }}
        {...panResponder.panHandlers}
      >
        <Image
          source={goalImage}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            width: '100%',
            height: '100%',
            paddingVertical: 12,
          }}
          resizeMode="contain"
          accessibilityLabel={`Goal ${formatWeight(plan.targetWeightKg, draft.weightUnit)} avatar`}
        />
        <View
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: 0,
            width: splitX,
            overflow: 'hidden',
            backgroundColor: sc.surface,
            borderRightWidth: 2,
            borderRightColor: sc.lime,
          }}
        >
          <Image
            source={nowImage}
            style={{ width: hero.width, height: hero.height, paddingVertical: 12 }}
            resizeMode="contain"
            accessibilityLabel={`Now ${formatWeight(draft.weightKg, draft.weightUnit)} avatar`}
          />
        </View>
        <View
          style={{
            position: 'absolute',
            bottom: 12,
            left: 12,
            borderRadius: 999,
            backgroundColor: 'rgba(255,255,255,0.95)',
            borderWidth: 1,
            borderColor: sc.line,
            paddingHorizontal: 12,
            paddingVertical: 4,
          }}
        >
          <Text style={t.labelSm}>Now · {formatWeight(draft.weightKg, draft.weightUnit)}</Text>
        </View>
        <View
          style={{
            position: 'absolute',
            bottom: 12,
            right: 12,
            borderRadius: 999,
            backgroundColor: sc.evergreen,
            paddingHorizontal: 12,
            paddingVertical: 4,
          }}
        >
          <Text style={[t.labelSm, { color: '#FFFFFF' }]}>
            Goal · {formatWeight(plan.targetWeightKg, draft.weightUnit)}
          </Text>
        </View>
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: '50%',
            left: splitX - 18,
            marginTop: -18,
            width: 36,
            height: 36,
            borderRadius: 999,
            backgroundColor: sc.lime,
            borderWidth: 2,
            borderColor: sc.surface,
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: sc.ink,
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.18,
            shadowRadius: 4,
            elevation: 3,
          }}
        >
          <Icon name="drag-vertical" size={18} color={sc.ink} />
        </View>
      </View>
      <SectionCard>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {timelineCell('Now', formatWeight(draft.weightKg, draft.weightUnit), 'now')}
          {timelineCell('Month 1', null, 'locked')}
          {timelineCell('Month 3', null, 'locked')}
          {timelineCell('Goal', formatWeight(plan.targetWeightKg, draft.weightUnit), 'goal')}
        </View>
        <View
          style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 }}
        >
          <Icon name="star-outline" size={16} color={sc.evergreen} />
          <Text style={t.caption}>Unlock your full timeline with Premium</Text>
        </View>
      </SectionCard>
      <View style={{ gap: 4, alignItems: 'center' }}>
        <Text style={[t.title, { textAlign: 'center' }]}>
          {goalWithinHeadline(daysUntil(today, plan.goalDate))}
        </Text>
        <Text style={[t.caption, { textAlign: 'center' }]}>
          Shape your body, day by day. A motivational projection based on your data. Real results
          vary.
        </Text>
      </View>
    </>
  );
}

function AccountStep(props: StepProps) {
  const { draft, update, authMode, setAuthMode, sessionEmail, onSignedIn } = props;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmPending, setConfirmPending] = useState(false);
  const [showEmailForm, setShowEmailForm] = useState(false);

  if (sessionEmail) {
    return (
      <InfoCard
        title="You are signed in"
        message={`Signed in as ${sessionEmail}. Tap Continue to finish setting up.`}
      />
    );
  }
  if (!isSupabaseConfigured || !supabase) {
    return (
      <ErrorCard message="The app is not connected to Supabase yet (missing .env keys). Your answers are saved on this phone — add the keys, restart the app, and come back to this step." />
    );
  }
  const client = supabase;

  const submit = async () => {
    setError(null);
    const trimmedEmail = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmedEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Choose a password of at least 8 characters.');
      return;
    }
    setBusy(true);
    try {
      if (authMode === 'signup') {
        const { data, error: signUpError } = await client.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            emailRedirectTo: 'shapeward://auth-callback',
            data: { display_name: draft.displayName.trim() || undefined },
          },
        });
        if (signUpError) throw signUpError;
        if (data.session && data.user) {
          await onSignedIn(data.user.id);
        } else {
          // Email confirmation is on: no session until the link is clicked.
          setConfirmPending(true);
        }
      } else {
        const { data, error: signInError } = await client.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (signInError) throw signInError;
        if (data.user) await onSignedIn(data.user.id);
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Something went wrong. Try again.';
      setError(
        /invalid login credentials/i.test(message)
          ? 'That email and password do not match. Check them, or create an account instead.'
          : /already registered/i.test(message)
            ? 'This email already has an account. Switch to sign in below.'
            : /email not confirmed/i.test(message)
              ? 'Your email is not confirmed yet. Open the confirmation link we sent, then sign in.'
              : message,
      );
    } finally {
      setBusy(false);
    }
  };

  const plan = props.planResult?.ok ? props.planResult.plan : null;
  const socialButton = (
    label: string,
    bg: string,
    textColor: string,
    borderWidth: number,
    borderColor: string,
    glyph: React.ReactNode,
    onPress: () => void,
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        minHeight: 52,
        borderRadius: 14,
        backgroundColor: bg,
        borderWidth,
        borderColor,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
      }}
    >
      {glyph}
      <Text style={[t.labelLg, { color: textColor }]}>{label}</Text>
    </Pressable>
  );
  const comingSoon = (provider: string) =>
    setError(`${provider} sign-in is coming soon — please continue with email for now.`);
  // Welcome guests still onboarding: only two choices (Imran, 15 Dec 2026).
  const guestChoice = props.accountVariant === 'guest_choice';
  const accountBenefits: { icon: IconName; text: string }[] = [
    {
      icon: 'cloud-upload-outline',
      text: 'Back up your plan online — never lose your progress, even if you change phones',
    },
    {
      icon: 'auto-fix',
      text: 'Unlock AI food + menu logging — snap a photo, we estimate the calories',
    },
    {
      icon: 'sync',
      text: 'Your streak, weigh-ins and future body stay safe and in sync',
    },
  ];

  return (
    <>
      <SectionCard>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Image
            source={nowImage}
            style={{ width: 48, height: 56, borderRadius: 12, backgroundColor: sc.mist }}
            resizeMode="contain"
            accessibilityLabel="Your avatar"
          />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={t.caption}>Your personalised plan</Text>
            <Text style={t.title}>
              {plan
                ? `${plan.dailyKcal.toLocaleString()} kcal · ${daysUntil(props.today, plan.goalDate)} ${daysUntil(props.today, plan.goalDate) === 1 ? 'day' : 'days'} to go`
                : 'Your plan is ready to save'}
            </Text>
          </View>
        </View>
      </SectionCard>
      {guestChoice && !showEmailForm ? (
        <View style={{ gap: 16 }}>
          <PrimaryButton label="Start your journey" onPress={() => props.onContinueAsGuest()} />
          <Text style={[t.caption, { textAlign: 'center', marginTop: -8 }]}>
            No account — your plan stays on this phone. Next: gentle reminders, then Day 1.
          </Text>
          {socialButton(
            'Create a free account',
            'transparent',
            sc.evergreen,
            2,
            sc.evergreen,
            <Icon name="account-plus-outline" size={20} color={sc.evergreen} />,
            () => {
              setAuthMode('signup');
              setShowEmailForm(true);
            },
          )}
          <SectionCard gap={12}>
            <Text style={t.title}>Why create a free account?</Text>
            {accountBenefits.map((benefit) => (
              <View
                key={benefit.text}
                style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}
              >
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    backgroundColor: evergreenSoft70,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon name={benefit.icon} size={20} color={sc.evergreen} />
                </View>
                <Text style={[t.body, { flex: 1 }]}>{benefit.text}</Text>
              </View>
            ))}
          </SectionCard>
        </View>
      ) : !guestChoice ? (
        <View style={{ gap: 16 }}>
          {socialButton(
            'Continue with Apple',
            sc.ink,
            '#FFFFFF',
            0,
            sc.ink,
            <Icon name="apple" size={20} color="#FFFFFF" />,
            () => comingSoon('Apple'),
          )}
          {socialButton(
            'Continue with Google',
            sc.surface,
            sc.ink,
            1,
            sc.line,
            <Text style={[t.title, { color: sc.evergreen }]}>G</Text>,
            () => comingSoon('Google'),
          )}
          {socialButton(
            'Continue without an account',
            'transparent',
            sc.evergreen,
            2,
            sc.evergreen,
            <Icon name="account-off-outline" size={20} color={sc.evergreen} />,
            () => props.onContinueAsGuest(),
          )}
          {socialButton(
            'Continue with email',
            'transparent',
            sc.evergreen,
            2,
            sc.evergreen,
            <Icon name="email-outline" size={20} color={sc.evergreen} />,
            () => setShowEmailForm(true),
          )}
        </View>
      ) : null}
      {showEmailForm || authMode === 'signin' ? (
        <>
          {guestChoice ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back to options"
              onPress={() => {
                setShowEmailForm(false);
                setAuthMode('signup');
              }}
              style={{ alignSelf: 'flex-start', minHeight: 40, justifyContent: 'center' }}
            >
              <Text style={[t.labelLg, { color: sc.evergreen }]}>← Back to options</Text>
            </Pressable>
          ) : null}
          <ChipWrap>
            <StitchChip
              label="Create account"
              minHeight={48}
              selected={authMode === 'signup'}
              onPress={() => setAuthMode('signup')}
            />
            <StitchChip
              label="Sign in"
              minHeight={48}
              selected={authMode === 'signin'}
              onPress={() => setAuthMode('signin')}
            />
          </ChipWrap>
          {confirmPending ? (
            <>
              <InfoCard
                title="Check your email"
                message={`We sent a confirmation link to ${email.trim()}. Open it, then come back here and sign in — your plan answers are saved on this phone.`}
              />
              <SecondaryButton
                label="I have confirmed — sign in"
                onPress={() => {
                  setConfirmPending(false);
                  setAuthMode('signin');
                }}
              />
            </>
          ) : (
            <>
              {authMode === 'signup' ? (
                <StitchInput
                  label="What should we call you?"
                  value={draft.displayName}
                  onChangeText={(displayName) => update({ displayName })}
                  placeholder="e.g. Sam"
                  autoCapitalize="words"
                />
              ) : null}
              <StitchInput
                label="Email"
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                keyboardType="email-address"
              />
              <StitchInput
                label="Password"
                value={password}
                onChangeText={setPassword}
                placeholder={authMode === 'signup' ? 'At least 8 characters' : 'Your password'}
                secureTextEntry={!showPassword}
              />
              <StitchToggleRow
                label="Show password"
                value={showPassword}
                onValueChange={setShowPassword}
              />
              <PrimaryButton
                label={
                  busy ? 'Please wait…' : authMode === 'signup' ? 'Create my account' : 'Sign in'
                }
                onPress={() => void submit()}
                disabled={busy}
              />
            </>
          )}
        </>
      ) : null}
      {error ? <ErrorCard message={error} /> : null}
      {guestChoice && !showEmailForm ? null : (
        <Text style={[t.caption, { textAlign: 'center' }]}>
          Without an account your plan and logs stay only on this phone — no backup if you lose it,
          and AI logging needs a free account. You can create one anytime in Profile.
        </Text>
      )}
      <Text style={[t.caption, { textAlign: 'center' }]}>
        Shapeward is for adults (18+) and gives general wellness guidance, not medical advice.
      </Text>
    </>
  );
}
