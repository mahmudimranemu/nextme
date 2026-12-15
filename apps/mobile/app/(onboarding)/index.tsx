import {
  ONBOARDING_STEPS,
  bmi as bmiOf,
  bmiBand,
  bmr,
  cmToFtIn,
  computeOnboardingPlan,
  draftBmi,
  draftToProfileRow,
  effectiveGoalType,
  firstIncompleteStep,
  ftInToCm,
  healthyRangeKg,
  isPregnant,
  kgToLb,
  lbToKg,
  localDateString,
  loseBlockedUnderweight,
  paceOptions,
  planWeeks,
  project,
  suggestedTargetKg,
  tdee,
  tdeeDisplay,
  validateStep,
  type ActivityLevel,
  type DietPref,
  type DietStyle,
  type GoalType,
  type HealthFlag,
  type OnboardingDraft,
  type OnboardingStepId,
  type SexForCalc,
} from '@nextme/domain';
import {
  Chip,
  Disclaimer,
  MacroBar,
  OnboardingScaffold,
  PrimaryButton,
  SecondaryButton,
  WaterGlassRow,
  colors,
  typography,
} from '@nextme/ui';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { hasCompletedProfile, saveProfileRow } from '../../src/data/profileRepository';
import { isSupabaseConfigured, supabase } from '../../src/data/supabaseClient';
import { useSession } from '../../src/features/auth/useSession';
import {
  ErrorBox,
  InfoBox,
  NumberField,
  OptionCard,
  Silhouette,
  StatCard,
  StepperRow,
  ToggleRow,
  formatDateLong,
  formatWeight,
  shiftTime,
  skinToneColor,
} from '../../src/features/onboarding/components';
import { useOnboardingStore } from '../../src/features/onboarding/store';

const c = colors.light;

// Paywall UI stub (M2). Final prices MUST come from Google Play / RevenueCat
// in M7 (spec §10.1) — these placeholders only show the layout.
const PAYWALL_STUB = {
  yearly: { label: 'Yearly', priceLabel: '$59.99 / year', note: '7-day free trial' },
  monthly: { label: 'Monthly', priceLabel: '$9.99 / month', note: 'No trial' },
} as const;

const TITLES: Record<OnboardingStepId, { title: string; subtitle?: string }> = {
  A1: {
    title: 'Meet the next you',
    subtitle: 'See your future body, know what to eat next, log it in one tap.',
  },
  A2: { title: 'How NextMe works' },
  B1: { title: 'What is your goal?', subtitle: 'You can change this later.' },
  B2: { title: 'About you', subtitle: 'Used only to estimate your energy needs.' },
  B3: { title: 'Height & weight' },
  B4: { title: 'How active is your week?' },
  B5: {
    title: 'Food preferences',
    subtitle: 'All optional — we use these to filter meals and recipes.',
  },
  B6: {
    title: 'Health notes',
    subtitle: 'Optional, and private. This helps us keep your plan safe.',
  },
  B7: { title: 'Where you are today' },
  B8: { title: 'Your target weight' },
  B9: { title: 'Choose your pace', subtitle: 'Steady beats fast — and it lasts.' },
  B10: { title: 'Eating style', subtitle: 'No banned foods. This just sets your daily balance.' },
  B11: { title: 'Your day', subtitle: 'Meal and water reminders follow this rhythm.' },
  B12: { title: 'Our promises' },
  B13: {
    title: 'Build your avatar',
    subtitle: 'A simple stand-in for now — the 3D version arrives in a later update.',
  },
  B14: {
    title: 'Your future body',
    subtitle: 'A motivational visualisation, not a prediction or guarantee.',
  },
  B15: { title: 'NextMe Premium' },
  B16: { title: 'Your plan is ready' },
  B17: {
    title: 'Save your plan',
    subtitle: 'Create an account so your plan is safe on any phone.',
  },
  B18: { title: 'Gentle reminders', subtitle: 'Only helpful nudges. No guilt trips, ever.' },
};

export default function OnboardingScreen() {
  const router = useRouter();
  const { draft, update, goToStep, markCompleted } = useOnboardingStore();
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

  const finishOnboarding = async () => {
    setSaveError(null);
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
      const row = draftToProfileRow(draft, planResult.plan, {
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

  const cta =
    stepId === 'A1'
      ? { label: 'Get started', onPress: goNext }
      : stepId === 'B15'
        ? { label: 'Continue free', onPress: goNext }
        : stepId === 'B18'
          ? {
              label: saving ? 'Saving…' : 'Save my plan & start',
              onPress: () => void finishOnboarding(),
            }
          : stepId === 'B17'
            ? { label: session ? 'Continue' : 'Continue below', onPress: goNext }
            : { label: 'Continue', onPress: goNext };

  return (
    <OnboardingScaffold
      step={stepIndex + 1}
      totalSteps={ONBOARDING_STEPS.length}
      title={TITLES[stepId].title}
      subtitle={TITLES[stepId].subtitle}
      ctaLabel={cta.label}
      ctaDisabled={saving || (stepId === 'B17' && !session)}
      onCta={cta.onPress}
      onBack={stepIndex > 0 ? goBack : undefined}
      secondaryLabel={
        stepId === 'A1'
          ? 'I already have an account'
          : stepId === 'B15'
            ? 'See Premium plans (coming soon)'
            : undefined
      }
      onSecondary={
        stepId === 'A1'
          ? () => {
              setAuthMode('signin');
              goToStep('B17');
            }
          : stepId === 'B15'
            ? goNext
            : undefined
      }
    >
      {showErrors && !validation.ok
        ? validation.errors.map((e) => <ErrorBox key={e} message={e} />)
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
        onSignedIn={async (userId) => {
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
    </OnboardingScaffold>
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
  saveError: string | null;
}

function StepBody(props: StepProps) {
  const { stepId, draft, update } = props;
  switch (stepId) {
    case 'A1':
      return (
        <>
          <Silhouette avatar={draft.avatar} bmiValue={27} size={190} />
          <InfoBox message="Other apps count your calories. NextMe shows you who you are becoming — and tells you what to eat next." />
          <Text style={[typography.small, { color: c.slate }]}>
            Takes about 2 minutes. Your health answers stay private and are never sold.
          </Text>
          {__DEV__ ? (
            <Text style={[typography.caption, { color: c.slate }]}>
              Dev: component gallery is at the /gallery route.
            </Text>
          ) : null}
        </>
      );
    case 'A2':
      return (
        <>
          {[
            ['1 · See', 'Preview the body you are working towards.'],
            ['2 · Decide', 'Each day, NextMe suggests what to eat next within your budget.'],
            ['3 · Tap', 'Log meals and water in one tap. No weighing everything.'],
            ['4 · Win', 'Watch your vision get closer, week by week.'],
          ].map(([title, body]) => (
            <OptionCard key={title} title={title ?? ''} subtitle={body} />
          ))}
          <Disclaimer />
        </>
      );
    case 'B1': {
      const goals: { value: GoalType; title: string; subtitle: string }[] = [
        {
          value: 'lose',
          title: 'Lose weight',
          subtitle: 'A steady, safe pace — never a crash diet.',
        },
        {
          value: 'maintain',
          title: 'Maintain weight',
          subtitle: 'Stay where you are, with better daily rhythm.',
        },
        { value: 'gain', title: 'Gain weight', subtitle: 'Build up gradually and healthily.' },
        {
          value: 'lean_muscle',
          title: 'Build lean muscle',
          subtitle: 'Same weight, more protein, stronger shape.',
        },
      ];
      return (
        <>
          {goals.map((g) => (
            <OptionCard
              key={g.value}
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
      const levels: { value: ActivityLevel; title: string; subtitle: string }[] = [
        {
          value: 'sedentary',
          title: 'Mostly sitting',
          subtitle: 'Desk work, little planned exercise.',
        },
        {
          value: 'light',
          title: 'Lightly active',
          subtitle: 'Walks or light exercise 1–3 days a week.',
        },
        {
          value: 'active',
          title: 'Active',
          subtitle: 'Exercise 3–5 days a week, or a physical job.',
        },
        { value: 'very_active', title: 'Very active', subtitle: 'Hard training 6–7 days a week.' },
      ];
      return (
        <>
          {levels.map((l) => (
            <OptionCard
              key={l.value}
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
        return <ErrorBox message="Finish the earlier steps so we can show your starting point." />;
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
      const bandLabel = {
        underweight: 'Below the healthy range',
        healthy: 'In the healthy range',
        overweight: 'Above the healthy range',
        obese: 'Well above the healthy range',
      }[bmiBand(value)];
      return (
        <>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <StatCard
              label="BMI"
              value={String(Math.round(value * 10) / 10)}
              subtitle={bandLabel}
            />
            <StatCard
              label="Healthy range for your height"
              value={`${healthy.minKg}–${healthy.maxKg} kg`}
              subtitle={`You are ${formatWeight(draft.weightKg, draft.weightUnit)} today`}
            />
          </View>
          <InfoBox
            title="Your maintenance calories"
            message={`About ${maintenance.toLocaleString()} kcal a day keeps your weight steady. Your plan will gently adjust from there.`}
          />
          {isPregnant(draft) && draft.goalType === 'lose' ? (
            <InfoBox
              tone="lime"
              title="We will keep you steady"
              message="During pregnancy or breastfeeding, NextMe builds a maintain plan instead of a weight-loss plan. Please also talk to your doctor or midwife about what is right for you."
            />
          ) : null}
          {loseBlockedUnderweight(draft) ? (
            <>
              <ErrorBox message="Your BMI is below the healthy range, so a weight-loss goal is not available. That is a safety rule, not a judgement — maintain or gain are open to you." />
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
          <Text style={[typography.small, { color: c.slate }]}>
            BMI is a rough guide, not a verdict. It does not see muscle, bone or where you carry
            weight.
          </Text>
        </>
      );
    }
    case 'B8': {
      if (
        goal === 'maintain' ||
        goal === 'lean_muscle' ||
        draft.weightKg == null ||
        draft.heightCm == null
      ) {
        return (
          <InfoBox
            title="Holding steady"
            message={`Your target is your current weight (${draft.weightKg != null ? formatWeight(draft.weightKg, draft.weightUnit) : '—'}). We will focus on daily rhythm, protein and water instead.`}
          />
        );
      }
      const healthy = healthyRangeKg(draft.heightCm);
      const target = draft.targetWeightKg ?? suggestedTargetKg(draft) ?? draft.weightKg;
      const stepKg = draft.weightUnit === 'lb' ? 0.5 : 0.5;
      return (
        <>
          <StepperRow
            label="Target weight"
            valueLabel={formatWeight(target, draft.weightUnit)}
            onMinus={() => update({ targetWeightKg: Math.round((target - stepKg) * 10) / 10 })}
            onPlus={() => update({ targetWeightKg: Math.round((target + stepKg) * 10) / 10 })}
          />
          <Text style={[typography.body, { color: c.slate }]}>
            From {formatWeight(draft.weightKg, draft.weightUnit)} today — a change of{' '}
            {formatWeight(Math.abs(draft.weightKg - target), draft.weightUnit)}.
          </Text>
          {goal === 'lose' ? (
            <InfoBox
              message={`Targets below your healthy range (${healthy.minKg}–${healthy.maxKg} kg) are not selectable. Steady targets are the ones that stick.`}
            />
          ) : null}
        </>
      );
    }
    case 'B9': {
      if (goal === 'maintain' || goal === 'lean_muscle') {
        return (
          <InfoBox
            title="No pace needed"
            message="Your plan holds your weight steady, so there is no deadline pressure. Consistency is the whole game."
          />
        );
      }
      const options = paceOptions(draft);
      const unsafe =
        planResult && !planResult.ok && planResult.reason === 'unsafe_pace' ? planResult : null;
      return (
        <>
          {options.map((o) => (
            <OptionCard
              key={o.pace}
              title={`${o.label} — ${o.pace} kg/week`}
              subtitle={
                draft.weightKg != null && draft.targetWeightKg != null
                  ? `About ${Math.ceil(Math.abs(draft.weightKg - draft.targetWeightKg) / o.pace)} weeks to your target`
                  : undefined
              }
              selected={draft.requestedDate == null && draft.paceKgPerWeek === o.pace}
              onPress={() => update({ paceKgPerWeek: o.pace, requestedDate: null })}
            />
          ))}
          <Text style={typography.h3}>Or aim for a date</Text>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {[
              { label: 'In 3 months', days: 90 },
              { label: 'In 6 months', days: 180 },
              { label: 'In 12 months', days: 365 },
            ].map((d) => {
              const date = new Date(`${today}T00:00:00Z`);
              date.setUTCDate(date.getUTCDate() + d.days);
              const iso = date.toISOString().slice(0, 10);
              return (
                <Chip
                  key={d.label}
                  label={d.label}
                  selected={draft.requestedDate === iso}
                  onPress={() => update({ requestedDate: iso, paceKgPerWeek: null })}
                />
              );
            })}
          </View>
          {unsafe ? (
            <>
              <ErrorBox
                message={`That date needs a faster pace than is safe for you, so we cannot build that plan. A steadier finish is ${unsafe.suggestedGoalDate ? formatDateLong(unsafe.suggestedGoalDate) : 'later'} at ${unsafe.suggestedPaceKgPerWeek} kg/week.`}
              />
              <SecondaryButton
                label="Use the safe date"
                onPress={() =>
                  update({ requestedDate: unsafe.suggestedGoalDate ?? null, paceKgPerWeek: null })
                }
              />
            </>
          ) : planResult?.ok ? (
            <InfoBox
              tone="lime"
              title="That pace works"
              message={`About ${planResult.plan.dailyKcal.toLocaleString()} kcal a day, reaching your target around ${formatDateLong(planResult.plan.goalDate)} (${planWeeks(planResult.plan)} weeks).`}
            />
          ) : null}
        </>
      );
    }
    case 'B10': {
      const styles: { value: DietStyle; title: string; subtitle: string }[] = [
        { value: 'balanced', title: 'Balanced', subtitle: 'A bit of everything. Easiest to keep.' },
        {
          value: 'higher_protein',
          title: 'Higher protein',
          subtitle: 'Keeps you full and protects muscle.',
        },
        { value: 'lower_carb', title: 'Lower carb', subtitle: 'Fewer carbs, more healthy fats.' },
        { value: 'moderate_carb', title: 'Moderate carb', subtitle: 'A middle path on carbs.' },
        { value: 'plant_protein', title: 'Plant protein', subtitle: 'Protein mostly from plants.' },
      ];
      return (
        <>
          {styles.map((s) => (
            <OptionCard
              key={s.value}
              title={s.title}
              subtitle={s.subtitle}
              selected={draft.dietStyle === s.value}
              onPress={() => update({ dietStyle: s.value })}
            />
          ))}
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
      return (
        <>
          <StepperRow
            label="Wake up"
            valueLabel={draft.schedule.wake}
            onMinus={() =>
              update({ schedule: { ...draft.schedule, wake: shiftTime(draft.schedule.wake, -30) } })
            }
            onPlus={() =>
              update({ schedule: { ...draft.schedule, wake: shiftTime(draft.schedule.wake, 30) } })
            }
          />
          <StepperRow
            label="Sleep"
            valueLabel={draft.schedule.sleep}
            onMinus={() =>
              update({
                schedule: { ...draft.schedule, sleep: shiftTime(draft.schedule.sleep, -30) },
              })
            }
            onPlus={() =>
              update({
                schedule: { ...draft.schedule, sleep: shiftTime(draft.schedule.sleep, 30) },
              })
            }
          />
          {draft.schedule.meals.map((meal, i) => (
            <View key={meal.slot} style={{ gap: 8 }}>
              <ToggleRow
                label={slotLabels[meal.slot] ?? meal.slot}
                value={meal.enabled}
                onValueChange={(enabled) => setMeal(i, { enabled })}
              />
              {meal.enabled ? (
                <StepperRow
                  label={`${slotLabels[meal.slot] ?? meal.slot} time`}
                  valueLabel={meal.time}
                  onMinus={() => setMeal(i, { time: shiftTime(meal.time, -30) })}
                  onPlus={() => setMeal(i, { time: shiftTime(meal.time, 30) })}
                />
              ) : null}
            </View>
          ))}
        </>
      );
    }
    case 'B12':
      return (
        <>
          {[
            [
              'No shaming, ever',
              'Going over your budget is information, not failure. Amber, never red.',
            ],
            ['Honest estimates', 'AI food estimates come as ranges, not fake-precise numbers.'],
            [
              'Your data is yours',
              'Health answers are private, never sold, and deletable any time.',
            ],
            [
              'Safe by design',
              'Calorie floors and healthy-range targets are built in, with no override.',
            ],
          ].map(([title, body]) => (
            <OptionCard key={title} title={title ?? ''} subtitle={body} selected />
          ))}
          <ToggleRow
            label="Personalised suggestions"
            subtitle="Use my answers to tailor meals and reminders."
            value={draft.personalisationConsent}
            onValueChange={(personalisationConsent) => update({ personalisationConsent })}
          />
          <ToggleRow
            label="Anonymous analytics"
            subtitle="Helps us improve NextMe. Never includes your weight or health notes."
            value={draft.analyticsConsent}
            onValueChange={(analyticsConsent) => update({ analyticsConsent })}
          />
        </>
      );
    case 'B13':
      return <AvatarStep draft={draft} update={update} />;
    case 'B14':
      return <FutureBodyStep draft={draft} today={today} planResult={planResult} />;
    case 'B15':
      return (
        <>
          <InfoBox
            tone="lime"
            title="Premium is coming soon"
            message="Billing is not switched on yet, so everything in this version is free. This screen shows what Premium will include."
          />
          {[
            'Live future-body projection with month-by-month stops',
            'Unlimited photo logging and menu scans',
            'Full recipe catalogue and meal alternatives',
            'Vision share cards',
          ].map((line) => (
            <Text key={line} style={typography.body}>
              ✓ {line}
            </Text>
          ))}
          <OptionCard
            title={PAYWALL_STUB.yearly.label}
            subtitle={`${PAYWALL_STUB.yearly.priceLabel} · ${PAYWALL_STUB.yearly.note}`}
          />
          <OptionCard
            title={PAYWALL_STUB.monthly.label}
            subtitle={`${PAYWALL_STUB.monthly.priceLabel} · ${PAYWALL_STUB.monthly.note}`}
          />
          <Text style={[typography.caption, { color: c.slate }]}>
            Placeholder prices for layout only — final local prices will come from Google Play.
            NextMe gives general wellness guidance, not medical advice.
          </Text>
        </>
      );
    case 'B16': {
      if (!planResult?.ok) {
        return (
          <ErrorBox message="Your plan could not be built yet — go back and check the earlier steps." />
        );
      }
      const plan = planResult.plan;
      return (
        <>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <StatCard
              label="Daily budget"
              value={`${plan.dailyKcal.toLocaleString()}`}
              subtitle="kcal a day"
            />
            <StatCard
              label="Water"
              value={`${plan.waterGlasses} glasses`}
              subtitle={`${plan.waterMl.toLocaleString()} ml a day`}
            />
          </View>
          <WaterGlassRow filled={0} total={plan.waterGlasses} />
          <MacroBar
            label="Protein"
            grams={plan.macros.proteinG}
            targetG={plan.macros.proteinG}
            color={c.protein}
          />
          <MacroBar
            label="Carbs"
            grams={plan.macros.carbsG}
            targetG={plan.macros.carbsG}
            color={c.carbs}
          />
          <MacroBar label="Fat" grams={plan.macros.fatG} targetG={plan.macros.fatG} color={c.fat} />
          <Text style={[typography.small, { color: c.slate }]}>
            Plus about {plan.macros.fibreG} g of fibre a day.
          </Text>
          {plan.paceKgPerWeek > 0 ? (
            <InfoBox
              tone="lime"
              title={`Target ${formatWeight(plan.targetWeightKg, draft.weightUnit)} by ${formatDateLong(plan.goalDate)}`}
              message={`That is ${plan.paceKgPerWeek} kg a week for about ${planWeeks(plan)} weeks — a pace your body can actually keep.`}
            />
          ) : (
            <InfoBox
              tone="lime"
              title="Holding steady"
              message="Your budget matches your maintenance calories, with protein and water to keep you on rhythm."
            />
          )}
          {planResult.notes.includes('kcal_floor_applied') ? (
            <InfoBox message="We raised your daily budget to a safe minimum. Eating below that is not something NextMe will plan for you." />
          ) : null}
          {planResult.notes.includes('pregnancy_maintain_doctor_note') ? (
            <InfoBox message="This is a maintain plan for pregnancy/breastfeeding. Please check it with your doctor or midwife." />
          ) : null}
          <Disclaimer />
        </>
      );
    }
    case 'B17':
      return <AccountStep {...props} />;
    case 'B18':
      return (
        <>
          {props.saveError ? <ErrorBox message={props.saveError} /> : null}
          <ToggleRow
            label="Meal reminders"
            subtitle="A nudge at your meal times."
            value={draft.notificationPrefs.meals}
            onValueChange={(meals) =>
              update({ notificationPrefs: { ...draft.notificationPrefs, meals } })
            }
          />
          <ToggleRow
            label="Water nudges"
            subtitle="Only when you are behind — never spam."
            value={draft.notificationPrefs.water}
            onValueChange={(water) =>
              update({ notificationPrefs: { ...draft.notificationPrefs, water } })
            }
          />
          <ToggleRow
            label="Weekly weigh-in"
            subtitle="One gentle check-in a week."
            value={draft.notificationPrefs.weighIn}
            onValueChange={(weighIn) =>
              update({ notificationPrefs: { ...draft.notificationPrefs, weighIn } })
            }
          />
          <ToggleRow
            label="Streak saver"
            subtitle="An evening reminder if nothing is logged yet."
            value={draft.notificationPrefs.streak}
            onValueChange={(streak) =>
              update({ notificationPrefs: { ...draft.notificationPrefs, streak } })
            }
          />
          <Text style={[typography.small, { color: c.slate }]}>
            We will ask for notification permission when reminders switch on in the next update.
            Your choices are saved with your plan now.
          </Text>
        </>
      );
    default:
      return null;
  }
}

function AboutYouStep(props: { draft: OnboardingDraft; update: StepProps['update'] }) {
  const { draft, update } = props;
  const [birthYearText, setBirthYearText] = useState(
    draft.birthYear ? String(draft.birthYear) : '',
  );
  const options: { value: SexForCalc; title: string; subtitle: string }[] = [
    { value: 'female', title: 'Female', subtitle: 'Uses the female energy formula.' },
    { value: 'male', title: 'Male', subtitle: 'Uses the male energy formula.' },
    { value: 'unspecified', title: 'Prefer not to say', subtitle: 'We average the two formulas.' },
  ];
  return (
    <>
      <NumberField
        label="Your name (optional)"
        value={draft.displayName}
        onChangeText={(displayName) => update({ displayName })}
        placeholder="e.g. Sam"
        keyboardType="default"
        autoCapitalize="words"
      />
      {options.map((o) => (
        <OptionCard
          key={o.value}
          title={o.title}
          subtitle={o.subtitle}
          selected={draft.sexForCalc === o.value}
          onPress={() => update({ sexForCalc: o.value })}
        />
      ))}
      <NumberField
        label="Year of birth"
        value={birthYearText}
        onChangeText={(text) => {
          setBirthYearText(text);
          const year = Number.parseInt(text, 10);
          update({ birthYear: Number.isFinite(year) && text.length === 4 ? year : null });
        }}
        placeholder="e.g. 1995"
        keyboardType="number-pad"
      />
      <Text style={[typography.small, { color: c.slate }]}>NextMe plans are for adults (18+).</Text>
    </>
  );
}

function HeightWeightStep(props: { draft: OnboardingDraft; update: StepProps['update'] }) {
  const { draft, update } = props;
  const initialFtIn = draft.heightCm != null ? cmToFtIn(draft.heightCm) : { ft: 5, inches: 7 };
  const [heightText, setHeightText] = useState(
    draft.heightCm != null ? String(draft.heightCm) : '',
  );
  const [ftText, setFtText] = useState(String(initialFtIn.ft));
  const [inText, setInText] = useState(String(initialFtIn.inches));
  const [weightText, setWeightText] = useState(
    draft.weightKg != null
      ? String(draft.weightUnit === 'kg' ? draft.weightKg : kgToLb(draft.weightKg))
      : '',
  );

  const setWeightFromText = (text: string, unit: 'kg' | 'lb') => {
    setWeightText(text);
    const value = Number.parseFloat(text);
    update({
      weightKg:
        Number.isFinite(value) && value > 0 ? (unit === 'kg' ? value : lbToKg(value)) : null,
    });
  };

  return (
    <>
      <Text style={typography.h3}>Height</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip
          label="cm"
          selected={draft.heightUnit === 'cm'}
          onPress={() => update({ heightUnit: 'cm' })}
        />
        <Chip
          label="ft / in"
          selected={draft.heightUnit === 'ftin'}
          onPress={() => update({ heightUnit: 'ftin' })}
        />
      </View>
      {draft.heightUnit === 'cm' ? (
        <NumberField
          label="Height"
          suffix="cm"
          value={heightText}
          placeholder="e.g. 175"
          onChangeText={(text) => {
            setHeightText(text);
            const value = Number.parseFloat(text);
            update({ heightCm: Number.isFinite(value) && value > 0 ? value : null });
          }}
        />
      ) : (
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <NumberField
              label="Feet"
              suffix="ft"
              value={ftText}
              keyboardType="number-pad"
              onChangeText={(text) => {
                setFtText(text);
                const ft = Number.parseInt(text, 10);
                const inches = Number.parseInt(inText, 10);
                if (Number.isFinite(ft) && Number.isFinite(inches))
                  update({ heightCm: ftInToCm(ft, inches) });
              }}
            />
          </View>
          <View style={{ flex: 1 }}>
            <NumberField
              label="Inches"
              suffix="in"
              value={inText}
              keyboardType="number-pad"
              onChangeText={(text) => {
                setInText(text);
                const ft = Number.parseInt(ftText, 10);
                const inches = Number.parseInt(text, 10);
                if (Number.isFinite(ft) && Number.isFinite(inches))
                  update({ heightCm: ftInToCm(ft, inches) });
              }}
            />
          </View>
        </View>
      )}
      <Text style={typography.h3}>Current weight</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip
          label="kg"
          selected={draft.weightUnit === 'kg'}
          onPress={() => {
            update({ weightUnit: 'kg' });
            if (draft.weightKg != null) setWeightText(String(draft.weightKg));
          }}
        />
        <Chip
          label="lb"
          selected={draft.weightUnit === 'lb'}
          onPress={() => {
            update({ weightUnit: 'lb' });
            if (draft.weightKg != null) setWeightText(String(kgToLb(draft.weightKg)));
          }}
        />
      </View>
      <NumberField
        label="Weight"
        suffix={draft.weightUnit}
        value={weightText}
        placeholder={draft.weightUnit === 'kg' ? 'e.g. 84' : 'e.g. 185'}
        onChangeText={(text) => setWeightFromText(text, draft.weightUnit)}
      />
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
  const toggle = <T,>(list: T[], value: T): T[] =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
  return (
    <>
      <Text style={typography.h3}>How you eat</Text>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {prefs.map((p) => (
          <Chip
            key={p.value}
            label={p.label}
            selected={draft.dietPrefs.includes(p.value)}
            onPress={() => update({ dietPrefs: toggle(draft.dietPrefs, p.value) })}
          />
        ))}
      </View>
      <Text style={typography.h3}>Allergies we must respect</Text>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {allergens.map((a) => (
          <Chip
            key={a}
            label={a}
            selected={draft.allergens.includes(a)}
            onPress={() => update({ allergens: toggle(draft.allergens, a) })}
          />
        ))}
      </View>
      <NumberField
        label="Foods you dislike (optional, comma separated)"
        value={draft.dislikes}
        onChangeText={(dislikes) => update({ dislikes })}
        placeholder="e.g. mushrooms, olives"
        keyboardType="default"
      />
    </>
  );
}

function HealthNotesStep(props: { draft: OnboardingDraft; update: StepProps['update'] }) {
  const { draft, update } = props;
  const flags: { value: HealthFlag; title: string; subtitle: string }[] = [
    {
      value: 'pregnant_or_breastfeeding',
      title: 'Pregnant or breastfeeding',
      subtitle: 'We build a maintain plan and suggest checking with your doctor.',
    },
    { value: 't2_diabetes', title: 'Type 2 diabetes', subtitle: 'We keep carb guidance steadier.' },
    {
      value: 'thyroid',
      title: 'Thyroid condition',
      subtitle: 'Energy estimates can vary — we stay conservative.',
    },
    { value: 'pcos', title: 'PCOS', subtitle: 'Protein and fibre get extra emphasis.' },
    { value: 'high_bp', title: 'High blood pressure', subtitle: 'We watch sodium in suggestions.' },
  ];
  const toggle = (value: HealthFlag) =>
    update({
      healthFlags: draft.healthFlags.includes(value)
        ? draft.healthFlags.filter((f) => f !== value)
        : [...draft.healthFlags, value],
    });
  return (
    <>
      {flags.map((f) => (
        <OptionCard
          key={f.value}
          title={f.title}
          subtitle={f.subtitle}
          selected={draft.healthFlags.includes(f.value)}
          onPress={() => toggle(f.value)}
        />
      ))}
      <ToggleRow
        label="I consent to NextMe using my health answers to build my plan"
        subtitle="Stored privately on your account. Delete any time. Required to continue."
        value={draft.healthConsent}
        onValueChange={(healthConsent) => update({ healthConsent })}
      />
      <Disclaimer text="NextMe gives general wellness guidance, not medical advice. If you have a medical condition, check your plan with your clinician." />
    </>
  );
}

function AvatarStep(props: { draft: OnboardingDraft; update: StepProps['update'] }) {
  const { draft, update } = props;
  const avatar = draft.avatar;
  const setAvatar = (patch: Partial<typeof avatar>) => update({ avatar: { ...avatar, ...patch } });
  const bmiValue = draftBmi(draft) ?? 27;
  return (
    <>
      <Silhouette avatar={avatar} bmiValue={bmiValue} size={180} />
      <Text style={typography.h3}>Base</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip
          label="Female"
          selected={avatar.sexBase === 'f'}
          onPress={() => setAvatar({ sexBase: 'f' })}
        />
        <Chip
          label="Male"
          selected={avatar.sexBase === 'm'}
          onPress={() => setAvatar({ sexBase: 'm' })}
        />
      </View>
      <Text style={typography.h3}>Skin tone</Text>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((tone) => (
          <Pressable
            key={tone}
            accessibilityRole="button"
            accessibilityLabel={`Skin tone ${tone + 1}`}
            accessibilityState={{ selected: avatar.skinTone === tone }}
            onPress={() => setAvatar({ skinTone: tone })}
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              backgroundColor: skinToneColor(tone),
              borderWidth: avatar.skinTone === tone ? 3 : 1,
              borderColor: avatar.skinTone === tone ? c.evergreen : c.line,
            }}
          />
        ))}
      </View>
      <Text style={typography.h3}>Clothing</Text>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {(['athletic', 'relaxed', 'modest'] as const).map((style) => (
          <Chip
            key={style}
            label={style[0]!.toUpperCase() + style.slice(1)}
            selected={avatar.clothing === style}
            onPress={() => setAvatar({ clothing: style })}
          />
        ))}
      </View>
      <ToggleRow
        label="Hijab"
        value={avatar.hijab}
        onValueChange={(hijab) => setAvatar({ hijab })}
      />
      {!avatar.hijab ? (
        <StepperRow
          label="Hair style"
          valueLabel={String(avatar.hair)}
          onMinus={() => setAvatar({ hair: Math.max(0, avatar.hair - 1) })}
          onPlus={() => setAvatar({ hair: Math.min(5, avatar.hair + 1) })}
        />
      ) : null}
    </>
  );
}

function FutureBodyStep(props: {
  draft: OnboardingDraft;
  today: string;
  planResult: ReturnType<typeof computeOnboardingPlan>;
}) {
  const { draft, today, planResult } = props;
  const [stopIndex, setStopIndex] = useState(0);
  if (
    !planResult?.ok ||
    draft.weightKg == null ||
    draft.heightCm == null ||
    !draft.sexForCalc ||
    !draft.activity ||
    draft.birthYear == null
  ) {
    return <ErrorBox message="Finish the earlier steps so we can show your future body preview." />;
  }
  const plan = planResult.plan;
  const age = new Date(`${today}T00:00:00Z`).getUTCFullYear() - draft.birthYear;
  const maintenance = tdee(
    bmr({ sexForCalc: draft.sexForCalc, weightKg: draft.weightKg, heightCm: draft.heightCm, age }),
    draft.activity,
  );
  const projection = project({
    startWeightKg: draft.weightKg,
    targetWeightKg: plan.targetWeightKg,
    planPaceKgPerWeek: plan.paceKgPerWeek,
    tdeeKcal: maintenance,
    weighIns: [],
    intakeDays: [],
    today,
  });
  const stops = [
    { label: 'Now', date: today, weightKg: draft.weightKg },
    ...projection.monthStops,
    { label: 'Goal', date: plan.goalDate, weightKg: plan.targetWeightKg },
  ];
  const stop = stops[Math.min(stopIndex, stops.length - 1)] ?? stops[0]!;
  return (
    <>
      <Silhouette
        avatar={draft.avatar}
        bmiValue={bmiOf(stop.weightKg, draft.heightCm)}
        size={200}
      />
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
        {stops.map((s, i) => (
          <Chip
            key={s.label}
            label={s.label}
            selected={stopIndex === i}
            onPress={() => setStopIndex(i)}
          />
        ))}
      </View>
      <InfoBox
        tone="lime"
        title={`${stop.label}: ${formatWeight(stop.weightKg, draft.weightUnit)}`}
        message={
          stop.label === 'Now'
            ? 'This is your starting point. Every journey starts exactly here.'
            : `Around ${formatDateLong(stop.date)} at your chosen pace. A motivational visualisation, not a prediction — real bodies change in their own way.`
        }
      />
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

  if (sessionEmail) {
    return (
      <InfoBox
        tone="lime"
        title="You are signed in"
        message={`Signed in as ${sessionEmail}. Tap Continue to finish setting up.`}
      />
    );
  }
  if (!isSupabaseConfigured || !supabase) {
    return (
      <ErrorBox message="The app is not connected to Supabase yet (missing .env keys). Your answers are saved on this phone — add the keys, restart the app, and come back to this step." />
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
            emailRedirectTo: 'nextme://auth-callback',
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

  return (
    <>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip
          label="Create account"
          selected={authMode === 'signup'}
          onPress={() => setAuthMode('signup')}
        />
        <Chip
          label="Sign in"
          selected={authMode === 'signin'}
          onPress={() => setAuthMode('signin')}
        />
      </View>
      {confirmPending ? (
        <>
          <InfoBox
            tone="lime"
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
            <NumberField
              label="Your name (optional)"
              value={draft.displayName}
              onChangeText={(displayName) => update({ displayName })}
              placeholder="e.g. Sam"
              keyboardType="default"
              autoCapitalize="words"
            />
          ) : null}
          <NumberField
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            keyboardType="email-address"
          />
          <NumberField
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder={authMode === 'signup' ? 'At least 8 characters' : 'Your password'}
            keyboardType="default"
            secureTextEntry={!showPassword}
          />
          <ToggleRow label="Show password" value={showPassword} onValueChange={setShowPassword} />
          {error ? <ErrorBox message={error} /> : null}
          <PrimaryButton
            label={busy ? 'Please wait…' : authMode === 'signup' ? 'Create my account' : 'Sign in'}
            onPress={() => void submit()}
            disabled={busy}
          />
          <Text style={[typography.caption, { color: c.slate }]}>
            By continuing you agree to the terms and privacy policy (published before launch).
            NextMe is for adults (18+) and gives general wellness guidance, not medical advice.
          </Text>
        </>
      )}
    </>
  );
}
