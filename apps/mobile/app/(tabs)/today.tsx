import {
  aiTotals,
  isoWeekKey,
  menuQuota,
  nextMealCardMode,
  photoQuota,
  rankMenuDishes,
  SLOT_LABELS,
  type RankedMenuDish,
  type FoodLogEntry,
  type FoodLogItem,
  type MealSlot,
} from '@nextme/domain';
import { EmptyState } from '@nextme/ui';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, t } from '../../src/features/onboarding/stitch';
import {
  AiClientError,
  analyzePhoto,
  analyzeText,
  scanMenu,
} from '../../src/features/logging/aiClient';
import { MenuResults } from '../../src/features/logging/MenuResults';
import {
  AiFailureSheet,
  AiResultSheet,
  CameraCapture,
  LimitSheet,
  LoadingOverlay,
  LogSheet,
} from '../../src/features/logging/components';
import { RemindersSettings } from '../../src/features/today/RemindersSettings';
import {
  c,
  card,
  CalorieCard,
  ChangeMealSheet,
  EntryDetail,
  limeSoft,
  NextMealCard,
  NextMealEmptyCard,
  OfflineBanner,
  onLimeSoft,
  onOverSoft,
  overSoft,
  StreakPill,
  TimelineCard,
  UndoToast,
  WaterCard,
  WaterDetail,
  WeighInSheet,
} from '../../src/features/today/components';
import { useOnboardingStore } from '../../src/features/onboarding/store';
import { newId, useTodayStore } from '../../src/features/today/store';
import { useToday } from '../../src/features/today/useToday';

// M3 Today (C1–C6, D6–D8, J3): day states from real logged data, next-meal
// suggestion with Done/Change, calorie ring showing LEFT, water, timeline,
// weigh-in, offline-first with queued sync.

export default function TodayScreen() {
  const insets = useSafeAreaInsets();
  const view = useToday();
  const router = useRouter();
  const favourites = useTodayStore((s) => s.favourites);
  const [changeOpen, setChangeOpen] = useState(false);
  const [waterOpen, setWaterOpen] = useState(false);
  const [weighOpen, setWeighOpen] = useState(false);
  const [remindersOpen, setRemindersOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [cameraMode, setCameraMode] = useState<'photo' | 'menu' | null>(null);
  const [menuDishes, setMenuDishes] = useState<RankedMenuDish[]>([]);
  const [logSlot, setLogSlot] = useState<MealSlot>('lunch');
  const [aiBusy, setAiBusy] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<{
    items: FoodLogItem[];
    slot: MealSlot;
    source: 'text' | 'photo';
    title: string;
    photoUri?: string;
  } | null>(null);
  const [limitKind, setLimitKind] = useState<'photo' | 'menu' | null>(null);
  const [aiFailure, setAiFailure] = useState<{ notConfigured: boolean; slot: MealSlot } | null>(
    null,
  );
  const photoUsed = useTodayStore((st) => st.photoUsed);
  const menuUsed = useTodayStore((st) => st.menuUsed);
  const [entry, setEntry] = useState<FoodLogEntry | null>(null);
  const [toast, setToast] = useState<{ message: string; undo: () => void } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [guestAiPrompt, setGuestAiPrompt] = useState(false);
  const beginGuestSignup = useOnboardingStore((s) => s.beginGuestSignup);

  const { profile, totals, dayState } = view;
  const firstName = profile?.displayName?.split(' ')[0] ?? 'there';

  const photoQ = photoQuota(photoUsed.date === view.date ? photoUsed.used : 0, view.premium);
  const menuQ = menuQuota(
    menuUsed.week === isoWeekKey(view.date) ? menuUsed.used : 0,
    view.premium,
  );

  const saveAiItems = (items: FoodLogItem[], slot: MealSlot, source: 'text' | 'photo') => {
    view.actions.addEntry({
      id: newId(),
      date: view.date,
      slot,
      source,
      items,
      totalKcal: aiTotals(items).kcal,
      createdAt: new Date().toISOString(),
    });
    setAiResult(null);
    setNotice(`${SLOT_LABELS[slot]} logged. Nice one.`);
  };

  const runText = async (text: string, slot: MealSlot) => {
    setLogOpen(false);
    setAiFailure(null);
    if (view.guestMode) {
      setGuestAiPrompt(true);
      return;
    }
    if (!view.online) {
      setNotice('Text logging needs internet. Your other logs still work offline.');
      return;
    }
    setAiBusy('Reading that…');
    try {
      const result = await analyzeText({
        text,
        slot,
        dietPrefs: view.profile?.dietPrefs ?? [],
        allergens: view.profile?.allergens ?? [],
      });
      setAiResult({ items: result.items, slot, source: 'text', title: `"${text}"` });
    } catch (e) {
      const code = e instanceof AiClientError ? e.code : 'AI_UNREADABLE';
      if (code === 'NEEDS_INTERNET') {
        setNotice('Text logging needs internet. Your other logs still work offline.');
      } else if (code === 'RATE_LIMITED') {
        setNotice(
          'AI is busy right now (free limit reached) — try again in a minute. Nothing was logged or used up.',
        );
      } else {
        setAiFailure({ notConfigured: code === 'AI_NOT_CONFIGURED', slot });
      }
    } finally {
      setAiBusy(null);
    }
  };

  const openPhoto = (slot: MealSlot) => {
    setLogSlot(slot);
    setLogOpen(false);
    if (view.guestMode) {
      setGuestAiPrompt(true);
      return;
    }
    if (!photoQ.allowed) {
      setLimitKind('photo');
      return;
    }
    if (!view.online) {
      setNotice('Photo logging needs internet. Text and one-tap logs still work.');
      return;
    }
    setCameraMode('photo');
  };

  const runPhoto = async (base64: string, uri: string) => {
    setCameraMode(null);
    setAiBusy('Looking at your plate…');
    try {
      const result = await analyzePhoto({
        imageBase64: base64,
        slot: logSlot,
        date: view.date,
        dietPrefs: view.profile?.dietPrefs ?? [],
        allergens: view.profile?.allergens ?? [],
      });
      if (result.quota) {
        useTodayStore.getState().setPhotoUsed(view.date, result.quota.used);
      } else if (!view.premium) {
        useTodayStore
          .getState()
          .setPhotoUsed(view.date, (photoUsed.date === view.date ? photoUsed.used : 0) + 1);
      }
      setAiResult({
        items: result.items,
        slot: logSlot,
        source: 'photo',
        title: `${SLOT_LABELS[logSlot]} · AI estimate`,
        photoUri: uri,
      });
    } catch (e) {
      const code = e instanceof AiClientError ? e.code : 'AI_UNREADABLE';
      if (code === 'QUOTA_EXCEEDED') setLimitKind('photo');
      else if (code === 'NEEDS_INTERNET') {
        setNotice('Photo logging needs internet. Text and one-tap logs still work.');
      } else if (code === 'RATE_LIMITED') {
        setNotice(
          'AI is busy right now (free limit reached) — try again in a minute. This did not use one of your free photo logs.',
        );
      } else {
        setAiFailure({ notConfigured: code === 'AI_NOT_CONFIGURED', slot: logSlot });
      }
    } finally {
      setAiBusy(null);
    }
  };

  const openMenu = (slot: MealSlot) => {
    setLogSlot(slot);
    setLogOpen(false);
    if (view.guestMode) {
      setGuestAiPrompt(true);
      return;
    }
    if (!menuQ.allowed) {
      setLimitKind('menu');
      return;
    }
    if (!view.online) {
      setNotice('Menu scan needs internet. Text and one-tap logs still work.');
      return;
    }
    setCameraMode('menu');
  };

  const runMenu = async (base64: string) => {
    setCameraMode(null);
    setAiBusy('Reading the menu…');
    try {
      const result = await scanMenu({
        imageBase64: base64,
        slot: logSlot,
        date: view.date,
        remainingKcal: Math.max(0, view.totals?.kcalLeft ?? 700),
        dietPrefs: view.profile?.dietPrefs ?? [],
        allergens: view.profile?.allergens ?? [],
        dislikes: view.profile?.dislikes ?? [],
        dietStyle: view.profile?.dietStyle ?? 'balanced',
      });
      if (result.quota) {
        useTodayStore.getState().setMenuUsed(isoWeekKey(view.date), result.quota.used);
      } else if (!view.premium) {
        useTodayStore
          .getState()
          .setMenuUsed(
            isoWeekKey(view.date),
            (menuUsed.week === isoWeekKey(view.date) ? menuUsed.used : 0) + 1,
          );
      }
      setMenuDishes(
        rankMenuDishes(result.dishes, {
          remainingKcal: Math.max(0, view.totals?.kcalLeft ?? 700),
          allergens: view.profile?.allergens ?? [],
          dietPrefs: view.profile?.dietPrefs ?? [],
          dislikes: view.profile?.dislikes ?? [],
        }),
      );
    } catch (e) {
      const code = e instanceof AiClientError ? e.code : 'AI_UNREADABLE';
      if (code === 'QUOTA_EXCEEDED') setLimitKind('menu');
      else if (code === 'NEEDS_INTERNET') {
        setNotice('Menu scan needs internet. Text and one-tap logs still work.');
      } else if (code === 'RATE_LIMITED') {
        setNotice(
          'AI is busy right now (free limit reached) — try again in a minute. This did not use your free menu scan.',
        );
      } else {
        setAiFailure({ notConfigured: code === 'AI_NOT_CONFIGURED', slot: logSlot });
      }
    } finally {
      setAiBusy(null);
    }
  };

  const hour = Math.floor(view.nowMinutes / 60);
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const dateLabel = new Date(`${view.date}T12:00:00`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  const headerKicker =
    dayState === 'day1'
      ? `Day 1 · ${dateLabel}`
      : dayState === 'complete'
        ? 'Evening wrap-up'
        : dayState === 'over'
          ? 'Evening check-in'
          : hour < 12
            ? 'Morning check-in'
            : hour < 17
              ? 'Afternoon check-in'
              : 'Evening check-in';

  if (!profile || !totals) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: c.mist }} edges={['top']}>
        <View style={{ padding: 20, gap: 16 }}>
          <Text style={t.headline}>Today</Text>
          <EmptyState
            title={view.loading ? 'Loading your plan…' : 'No plan yet'}
            message={
              view.loading
                ? 'One moment while we fetch your day.'
                : 'Finish onboarding to see your daily budget here.'
            }
          />
        </View>
      </SafeAreaView>
    );
  }

  const closerKg = Math.round((profile.startWeightKg - profile.currentWeightKg) * 10) / 10;
  const tomorrowBreakfast = view.suggestion?.candidate.title;
  const cardMode = nextMealCardMode({
    dayState,
    tomorrow: Boolean(view.next?.tomorrow),
    hasSuggestion: Boolean(view.suggestion),
  });
  // C3/C4 wrap-up: no green hero card by design, but tomorrow's meal preview
  // + Change (C6) entry point always present.
  const tomorrowPreview = view.next ? (
    <View
      style={[
        styles.bannerCard,
        { backgroundColor: '#E8F8F2', borderColor: 'rgba(31,111,92,0.2)' },
      ]}
    >
      <View style={[styles.bannerIcon, { backgroundColor: c.surface, borderRadius: 12 }]}>
        <Icon name="egg-outline" size={20} color={c.evergreen} />
      </View>
      <Text style={[t.body, { color: '#00382C', flex: 1 }]}>
        {view.next.tomorrow
          ? `Tomorrow's ${SLOT_LABELS[view.next.slot].toLowerCase()} is ready`
          : `Next up: ${SLOT_LABELS[view.next.slot].toLowerCase()}`}
        {tomorrowBreakfast ? `: ${tomorrowBreakfast.toLowerCase()}` : ''}.
      </Text>
      {view.suggestion ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Change tomorrow's meal"
          onPress={() => setChangeOpen(true)}
          style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 }}
        >
          <Text style={[t.labelLg, { color: c.evergreen }]}>Change</Text>
        </Pressable>
      ) : null}
    </View>
  ) : null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.mist }} edges={['top']}>
      {!view.online ? <OfflineBanner /> : null}
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 110 + insets.bottom, gap: 16 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={[t.labelSm, { color: c.slate }]}>{headerKicker}</Text>
            <Text style={t.headline}>
              {greeting}, {firstName}
            </Text>
          </View>
          <StreakPill streak={view.streak.current} day1={dayState === 'day1'} />
        </View>

        {view.pendingCount > 0 && view.online ? (
          <Text style={t.caption}>Syncing {view.pendingCount} change(s)…</Text>
        ) : null}
        {guestAiPrompt ? (
          <View style={[card, { gap: 10, backgroundColor: c.evergreenTint }]}>
            <Text style={t.title}>Create a free account to use AI logging</Text>
            <Text style={t.body}>
              AI text, photo and menu logging run on your account quota, so they need a free
              account. Your guest plan and logs move over — nothing is lost. One-tap meals, water
              and weigh-ins keep working without one.
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Create free account"
              onPress={() => {
                setGuestAiPrompt(false);
                beginGuestSignup();
                router.replace('/(onboarding)');
              }}
              style={{
                minHeight: 52,
                borderRadius: 14,
                backgroundColor: c.evergreen,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={[t.labelLg, { color: '#FFFFFF' }]}>Create free account</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Not now"
              onPress={() => setGuestAiPrompt(false)}
              style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={[t.labelLg, { color: c.evergreen }]}>Not now</Text>
            </Pressable>
          </View>
        ) : null}

        {notice ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss message"
            onPress={() => setNotice(null)}
            style={[card, { backgroundColor: limeSoft, borderColor: c.lime }]}
          >
            <Text style={[t.body, { color: onLimeSoft }]}>{notice}</Text>
          </Pressable>
        ) : null}

        {dayState === 'day1' ? (
          <View style={[styles.bannerCard, { backgroundColor: limeSoft, borderColor: c.lime }]}>
            <View style={[styles.bannerIcon, { backgroundColor: c.lime }]}>
              <Icon name="white-balance-sunny" size={20} color={c.ink} />
            </View>
            <Text style={[t.body, { color: onLimeSoft, flex: 1 }]}>
              Day 1 starts now. Log{' '}
              {view.next ? SLOT_LABELS[view.next.slot].toLowerCase() : 'your first meal'} to start
              your streak.
            </Text>
          </View>
        ) : null}

        {dayState === 'complete' ? (
          <View style={[styles.bannerCard, { backgroundColor: limeSoft, borderColor: c.lime }]}>
            <View style={[styles.bannerIcon, { backgroundColor: c.lime, width: 44, height: 44 }]}>
              <Icon name="check" size={24} color={c.ink} />
            </View>
            <Text style={[t.title, { color: onLimeSoft, flex: 1 }]}>
              Day complete ✓ — {totals.kcalEaten.toLocaleString()} kcal, {totals.glassesDrunk}{' '}
              glasses
              {totals.proteinLeftG === 0 ? ', protein goal hit' : ''}.
            </Text>
          </View>
        ) : null}

        {view.weighInDue ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Morning weigh-in"
            onPress={() => setWeighOpen(true)}
            style={[card, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}
          >
            <View style={[styles.bannerIcon, { backgroundColor: c.evergreenTint }]}>
              <Icon name="scale-bathroom" size={20} color={c.evergreen} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={t.title}>Morning weigh-in</Text>
              <Text style={t.bodySlate}>
                Same time, before breakfast, gives the clearest trend.
              </Text>
            </View>
            <Icon name="chevron-right" size={20} color={c.slate} />
          </Pressable>
        ) : null}

        {(cardMode === 'today' || cardMode === 'tomorrow') && view.suggestion && view.next ? (
          <NextMealCard
            slot={view.next.slot}
            time={view.next.time}
            meal={view.suggestion.candidate}
            kcalLeft={totals.kcalLeft}
            dietBadges={profile.dietPrefs.map(
              (d) => d.charAt(0).toUpperCase() + d.slice(1).replace('_', ' '),
            )}
            offline={!view.online}
            tomorrow={view.next.tomorrow}
            planned={view.nextPlanned}
            onDone={() => {
              if (view.next?.tomorrow) {
                view.actions.planNextMeal();
                setNotice(
                  `Planned for tomorrow: ${view.suggestion?.candidate.title}. Build your future day by day.`,
                );
                return;
              }
              const logged = view.actions.markDone();
              if (logged) {
                setToast({
                  message: `${SLOT_LABELS[logged.slot]} logged · ${logged.totalKcal} kcal`,
                  undo: () => view.actions.deleteEntry(logged.id),
                });
              }
            }}
            onChange={() => setChangeOpen(true)}
            onLogPhoto={() => openPhoto(view.next?.slot ?? 'lunch')}
          />
        ) : null}

        {cardMode === 'empty' && view.next ? (
          <NextMealEmptyCard
            slot={view.next.slot}
            time={view.next.time}
            tomorrow={view.next.tomorrow}
            offline={!view.online}
            onLogPhoto={() => openPhoto(view.next?.slot ?? 'lunch')}
            onBrowseRecipes={() => router.push('/(tabs)/recipes')}
          />
        ) : null}

        <CalorieCard view={view} />

        {dayState === 'over' ? (
          <View
            style={[
              styles.bannerCard,
              {
                backgroundColor: overSoft,
                borderColor: 'rgba(242,169,59,0.4)',
                flexDirection: 'column',
                alignItems: 'stretch',
              },
            ]}
          >
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
              <View style={[styles.bannerIcon, { backgroundColor: c.surface }]}>
                <Icon name="heart" size={20} color={onOverSoft} />
              </View>
              <Text style={[t.body, { color: onOverSoft, flex: 1 }]}>
                No problem — one day doesn't change your journey. Tomorrow is a fresh start.
              </Text>
            </View>
            <View style={styles.walkRow}>
              <Icon name="walk" size={18} color={c.evergreen} />
              <Text style={t.body}>A 20-minute walk after dinner helps.</Text>
            </View>
          </View>
        ) : null}

        {dayState === 'over' ? tomorrowPreview : null}

        <WaterCard
          view={view}
          onAdd={() => {
            view.actions.addWater(250);
            setToast({ message: 'Added 250 ml', undo: () => view.actions.addWater(-250) });
          }}
          onOpen={() => setWaterOpen(true)}
        />

        <TimelineCard view={view} onEntry={setEntry} />

        {dayState === 'complete' ? (
          <>
            {tomorrowPreview}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Share today"
              onPress={() =>
                void Share.share({
                  message: `Day complete on NextMe ✓ ${totals.kcalEaten.toLocaleString()} kcal, ${totals.glassesDrunk} glasses of water, ${view.streak.current}-day streak. Meet the next you.`,
                })
              }
              style={styles.shareButton}
            >
              <Icon name="share-variant-outline" size={20} color={c.evergreen} />
              <Text style={[t.labelLg, { color: c.evergreen }]}>Share today</Text>
            </Pressable>
          </>
        ) : closerKg > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open live projection"
            onPress={() => router.push('/(tabs)/vision')}
            style={[card, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={t.title}>You're {closerKg} kg closer to Goal</Text>
              <Text style={[t.labelSm, { color: c.evergreen }]}>Open live projection</Text>
            </View>
            <Icon name="chevron-right" size={20} color={c.slate} />
          </Pressable>
        ) : null}

        {toast ? (
          <UndoToast
            message={toast.message}
            onUndo={() => {
              toast.undo();
              setToast(null);
            }}
            onDismiss={() => setToast(null)}
          />
        ) : null}
      </ScrollView>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Log meal or water"
        onPress={() => setLogOpen(true)}
        style={[styles.fab, { bottom: 96 + insets.bottom }]}
      >
        <Icon name="plus" size={28} color={c.ink} />
      </Pressable>

      <ChangeMealSheet
        visible={changeOpen}
        view={view}
        onClose={() => setChangeOpen(false)}
        onChoose={(mealId) => {
          view.actions.chooseAlternative(mealId);
          setChangeOpen(false);
        }}
        onUpgrade={() => {
          setChangeOpen(false);
          router.push('/(tabs)/profile');
        }}
        onSearch={() => {
          if (view.next) setLogSlot(view.next.slot);
          setChangeOpen(false);
          setLogOpen(true);
        }}
      />
      <WaterDetail
        visible={waterOpen}
        view={view}
        onClose={() => setWaterOpen(false)}
        onAdd={(ml) => view.actions.addWater(ml)}
        onUndoAdd={(ml) => view.actions.addWater(-ml)}
        onOpenReminders={() => {
          setWaterOpen(false);
          setRemindersOpen(true);
        }}
      />
      <WeighInSheet
        visible={weighOpen}
        view={view}
        onClose={() => setWeighOpen(false)}
        onSave={(kg) => {
          view.actions.saveWeighIn(kg);
          setWeighOpen(false);
          setNotice('Weight saved — your future body updates from your trend.');
        }}
        onLater={() => {
          view.actions.dismissWeighIn();
          setWeighOpen(false);
        }}
      />
      <EntryDetail
        entry={entry}
        isFavourite={Boolean(entry?.recipeId && favourites.includes(entry.recipeId))}
        onClose={() => setEntry(null)}
        onSave={(updated) => {
          view.actions.updateEntry(updated);
          setEntry(null);
          setToast({
            message: 'Entry updated',
            undo: () => entry && view.actions.updateEntry(entry),
          });
        }}
        onDelete={(deleted) => {
          view.actions.deleteEntry(deleted.id);
          setEntry(null);
          setToast({
            message: 'Entry deleted',
            undo: () => view.actions.restoreEntry(deleted),
          });
        }}
        onToggleFavourite={(e) => {
          if (e.recipeId) view.actions.toggleFavourite(e.recipeId, e.items[0]?.name ?? 'Meal');
        }}
      />
      <LogSheet
        visible={logOpen}
        view={view}
        photoLeft={photoQ.left}
        menuLeft={menuQ.left}
        onClose={() => setLogOpen(false)}
        onText={(text, slot) => void runText(text, slot)}
        onPhoto={openPhoto}
        onMenu={openMenu}
        onQuickAdd={(entry) => {
          view.actions.addEntry(entry);
          setLogOpen(false);
          setNotice(`${entry.items[0]?.name ?? 'Meal'} logged.`);
        }}
        onWater={() => {
          view.actions.addWater(250);
          setLogOpen(false);
        }}
      />
      <CameraCapture
        visible={cameraMode != null}
        mode={cameraMode ?? 'photo'}
        contextLabel={
          cameraMode === 'menu'
            ? `${SLOT_LABELS[logSlot]} · ${Math.max(0, totals.kcalLeft)} kcal left${profile.dietPrefs.length ? ` · ${profile.dietPrefs[0]}` : ''}${profile.allergens.length ? ` · no ${profile.allergens[0]}` : ''}`
            : `${SLOT_LABELS[logSlot]} · ${Math.max(0, totals.kcalLeft)} kcal left`
        }
        hint={
          cameraMode === 'menu'
            ? 'Works with printed and board menus.'
            : 'Shoot from above, whole plate in frame.'
        }
        footerLabel={
          cameraMode === 'menu'
            ? menuQ.left == null
              ? 'Unlimited'
              : `${menuQ.left} free scan this week`
            : photoQ.left == null
              ? 'Unlimited'
              : `Free: ${photoQ.left} of 3 photos left today`
        }
        onClose={() => setCameraMode(null)}
        onCapture={(base64, uri) =>
          cameraMode === 'menu' ? void runMenu(base64) : void runPhoto(base64, uri)
        }
      />
      <MenuResults
        visible={menuDishes.length > 0}
        dishes={menuDishes}
        slot={logSlot}
        remainingKcal={Math.max(0, totals.kcalLeft)}
        dietPrefs={profile.dietPrefs}
        allergens={profile.allergens}
        onClose={() => setMenuDishes([])}
        onLog={(dish) => {
          view.actions.addEntry({
            id: newId(),
            date: view.date,
            slot: logSlot,
            source: 'menu',
            items: [
              {
                name: dish.name,
                portion: 'M',
                kcalLow: dish.kcalLow,
                kcalHigh: dish.kcalHigh,
                kcal: dish.kcal,
                proteinG: dish.proteinG,
                carbsG: dish.carbsG,
                fatG: dish.fatG,
                fibreG: 0,
                confidence: 'medium',
              },
            ],
            totalKcal: dish.kcal,
            createdAt: new Date().toISOString(),
          });
          setMenuDishes([]);
          setNotice(`${dish.name} logged. Enjoy!`);
        }}
      />
      {aiResult ? (
        <AiResultSheet
          visible
          title={aiResult.title}
          subtitle={
            aiResult.source === 'photo' ? 'AI estimate · ranges' : 'AI estimate — adjust if needed'
          }
          items={aiResult.items}
          slot={aiResult.slot}
          photoUri={aiResult.photoUri}
          onClose={() => setAiResult(null)}
          onSave={(items) => saveAiItems(items, aiResult.slot, aiResult.source)}
          onRetake={
            aiResult.source === 'photo'
              ? () => {
                  setAiResult(null);
                  setCameraMode('photo');
                }
              : undefined
          }
          onEditText={
            aiResult.source === 'text'
              ? () => {
                  setAiResult(null);
                  setLogOpen(true);
                }
              : undefined
          }
        />
      ) : null}
      <LimitSheet
        visible={limitKind != null}
        kind={limitKind ?? 'photo'}
        name={firstName}
        onClose={() => setLimitKind(null)}
        onUpgrade={() => {
          setLimitKind(null);
          router.push('/(tabs)/profile');
        }}
        onTextInstead={() => {
          setLimitKind(null);
          setLogOpen(true);
        }}
      />
      <AiFailureSheet
        visible={aiFailure != null}
        notConfigured={aiFailure?.notConfigured ?? false}
        onClose={() => setAiFailure(null)}
        onText={(text) => aiFailure && void runText(text, aiFailure.slot)}
        onRetake={() => {
          setAiFailure(null);
          setCameraMode('photo');
        }}
      />
      {aiBusy ? <LoadingOverlay label={aiBusy} /> : null}
      <RemindersSettings
        visible={remindersOpen}
        view={view}
        onClose={() => setRemindersOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  bannerCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  bannerIcon: {
    width: 40,
    height: 40,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  walkRow: {
    backgroundColor: c.surface,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  shareButton: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: c.surface,
    borderWidth: 2,
    borderColor: c.evergreen,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 96,
    width: 56,
    height: 56,
    borderRadius: 999,
    backgroundColor: c.coral,
    borderWidth: 4,
    borderColor: c.mist,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: c.ink,
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
});
