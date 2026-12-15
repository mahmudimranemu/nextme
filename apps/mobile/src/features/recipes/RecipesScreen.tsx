import {
  filterRecipes,
  scaleRecipeNutrition,
  SLOT_LABELS,
  type MealSlot,
} from '@nextme/domain';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon, t } from '../onboarding/stitch';
import { c, card, limeSoft } from '../today/components';
import { newId, useTodayStore } from '../today/store';
import { useToday } from '../today/useToday';
import { RECIPE_CATALOGUE_NOTE, RECIPES, type Recipe } from './catalogue';

// G1 recipes tab + G2 detail. Search supports combined ingredients
// ("carrot + cabbage"). Premium recipes locked for free users.

const SLOT_FILTERS: { label: string; slot: MealSlot | null }[] = [
  { label: 'All', slot: null },
  { label: 'Breakfast', slot: 'breakfast' },
  { label: 'Lunch', slot: 'lunch' },
  { label: 'Dinner', slot: 'dinner' },
  { label: 'Snack', slot: 'snack' },
];

export default function RecipesScreen() {
  const view = useToday();
  const router = useRouter();
  const favourites = useTodayStore((s) => s.favourites);
  const [query, setQuery] = useState('');
  const [slot, setSlot] = useState<MealSlot | null>(null);
  const [fitsToday, setFitsToday] = useState(false);
  const [quick, setQuick] = useState(false);
  const [highProtein, setHighProtein] = useState(false);
  const [favOnly, setFavOnly] = useState(false);
  const [detail, setDetail] = useState<Recipe | null>(null);
  const [servings, setServings] = useState(1);
  const [notice, setNotice] = useState<string | null>(null);

  const kcalLeft = Math.max(0, view.totals?.kcalLeft ?? 0);
  const results = useMemo(
    () =>
      filterRecipes(RECIPES, {
        query,
        slot,
        maxKcal: fitsToday && kcalLeft > 0 ? kcalLeft : null,
        maxTimeMin: quick ? 15 : null,
        highProtein,
        dietPrefs: view.profile?.dietPrefs ?? [],
        allergens: view.profile?.allergens ?? [],
        favouritesOnly: favOnly,
        favouriteIds: favourites,
      }),
    [query, slot, fitsToday, kcalLeft, quick, highProtein, favOnly, favourites, view.profile],
  );

  const toggleFav = (recipe: Recipe) =>
    view.actions.toggleFavourite(recipe.id, recipe.title);

  const addToDay = (recipe: Recipe) => {
    const nutrition = scaleRecipeNutrition(recipe, servings);
    const targetSlot = recipe.slots[0] ?? 'lunch';
    view.actions.addEntry({
      id: newId(),
      date: view.date,
      slot: targetSlot,
      source: 'recipe',
      items: [
        {
          name: recipe.title,
          portion: 'M',
          kcalLow: Math.round(nutrition.kcal * 0.95),
          kcalHigh: Math.round(nutrition.kcal * 1.05),
          kcal: nutrition.kcal,
          proteinG: nutrition.proteinG,
          carbsG: nutrition.carbsG,
          fatG: nutrition.fatG,
          fibreG: nutrition.fibreG,
          confidence: 'medium',
        },
      ],
      totalKcal: nutrition.kcal,
      recipeId: recipe.id,
      createdAt: new Date().toISOString(),
    });
    setDetail(null);
    setNotice(`${recipe.title} added to ${SLOT_LABELS[targetSlot].toLowerCase()}.`);
  };

  const chip = (label: string, active: boolean, onPress: () => void) => (
    <Pressable
      key={label}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[
        styles.chip,
        active && { backgroundColor: c.evergreen, borderColor: c.evergreen },
      ]}
    >
      <Text style={[t.labelSm, { color: active ? '#FFFFFF' : c.ink }]}>{label}</Text>
    </Pressable>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.mist }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 14 }}>
        <Text style={t.headline}>Recipes</Text>
        <View style={styles.searchWrap}>
          <Icon name="magnify" size={20} color={c.slate} />
          <TextInput
            accessibilityLabel="Search recipes or ingredients"
            value={query}
            onChangeText={setQuery}
            placeholder="Search recipes or ingredients"
            placeholderTextColor={c.slate}
            style={[t.body, { flex: 1, minHeight: 48 }]}
          />
        </View>
        {notice ? (
          <Text style={[t.body, { color: c.evergreen }]} accessibilityLiveRegion="polite">
            {notice}
          </Text>
        ) : null}
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {chip(`Fits today (${kcalLeft} kcal left)`, fitsToday, () =>
              setFitsToday((v) => !v),
            )}
            {SLOT_FILTERS.map((f) =>
              chip(f.label, slot === f.slot, () => setSlot(f.slot)),
            )}
            {chip('Under 15 min', quick, () => setQuick((v) => !v))}
            {chip('High-protein', highProtein, () => setHighProtein((v) => !v))}
            {chip('Favourites', favOnly, () => setFavOnly((v) => !v))}
          </View>
        </ScrollView>
        {(view.profile?.dietPrefs.length ?? 0) > 0 ? (
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {view.profile?.dietPrefs.map((pref) => (
              <View key={pref} style={styles.dietChip}>
                <Icon name="check" size={14} color={c.evergreen} />
                <Text style={t.labelSm}>
                  {pref.charAt(0).toUpperCase() + pref.slice(1).replace('_', ' ')}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
        <Text style={t.title}>
          {slot ? `Fits your ${SLOT_LABELS[slot].toLowerCase()}` : 'All recipes'} ·{' '}
          {results.length}
        </Text>
        {results.length === 0 ? (
          <View style={[card, { alignItems: 'center', gap: 6 }]}>
            <Icon name="book-open-variant" size={36} color={c.slate} />
            <Text style={t.title}>No recipes match</Text>
            <Text style={[t.bodySlate, { textAlign: 'center' }]}>
              Try removing a filter, or search one ingredient at a time.
            </Text>
          </View>
        ) : (
          results.map((recipe) => {
            const locked = recipe.tier === 'premium' && !view.premium;
            const fav = favourites.includes(recipe.id);
            return (
              <Pressable
                key={recipe.id}
                accessibilityRole="button"
                accessibilityLabel={`${recipe.title}, ${recipe.kcal} kcal${locked ? ', Premium' : ''}`}
                onPress={() =>
                  locked ? router.push('/(tabs)/profile') : (setServings(1), setDetail(recipe))
                }
                style={[card, { flexDirection: 'row', gap: 12, alignItems: 'center' }]}
              >
                <View style={styles.recipeIcon}>
                  <Icon name="silverware-fork-knife" size={24} color={c.evergreen} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={t.body}>{recipe.title}</Text>
                  <Text style={t.caption}>
                    {recipe.timeMin} min · {recipe.kcal} kcal · {recipe.proteinG} g protein
                  </Text>
                  {locked ? (
                    <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
                      <Icon name="lock" size={14} color={c.slate} />
                      <Text style={t.caption}>Premium</Text>
                    </View>
                  ) : null}
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={fav ? `Remove ${recipe.title} from favourites` : `Save ${recipe.title} to favourites`}
                  onPress={() => toggleFav(recipe)}
                  style={styles.favButton}
                >
                  <Icon
                    name={fav ? 'heart' : 'heart-outline'}
                    size={22}
                    color={fav ? c.coral : c.slate}
                  />
                </Pressable>
              </Pressable>
            );
          })
        )}
        <Text style={t.caption}>{RECIPE_CATALOGUE_NOTE}</Text>
      </ScrollView>

      <Modal visible={detail != null} animationType="slide" onRequestClose={() => setDetail(null)}>
        {detail ? (
          <SafeAreaView style={{ flex: 1, backgroundColor: c.mist }} edges={['top', 'bottom']}>
            <ScrollView contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 32 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Back"
                  onPress={() => setDetail(null)}
                  style={styles.backCircle}
                >
                  <Icon name="arrow-left" size={20} color={c.ink} />
                </Pressable>
                <View style={{ flex: 1 }} />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Toggle favourite"
                  onPress={() => toggleFav(detail)}
                  style={styles.backCircle}
                >
                  <Icon
                    name={favourites.includes(detail.id) ? 'heart' : 'heart-outline'}
                    size={20}
                    color={favourites.includes(detail.id) ? c.coral : c.ink}
                  />
                </Pressable>
              </View>
              <View style={[card, { alignItems: 'center', paddingVertical: 28 }]}>
                <Icon name="silverware-fork-knife" size={56} color={c.evergreen} />
              </View>
              <Text style={[t.headline, { fontSize: 24, lineHeight: 30 }]}>{detail.title}</Text>
              <Text style={t.bodySlate}>
                {detail.timeMin} min · {detail.difficulty}
              </Text>
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                {detail.diet
                  .filter((d) => ['halal', 'vegetarian', 'vegan', 'gluten_free'].includes(d))
                  .map((d) => (
                    <View key={d} style={styles.dietChip}>
                      <Text style={t.labelSm}>
                        {d.charAt(0).toUpperCase() + d.slice(1).replace('_', ' ')}
                      </Text>
                    </View>
                  ))}
                {detail.proteinG >= 25 ? (
                  <View style={styles.dietChip}>
                    <Text style={t.labelSm}>High-protein</Text>
                  </View>
                ) : null}
              </View>
              <View style={[card, { flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: limeSoft }]}>
                <Icon name="check-circle" size={20} color={c.evergreen} />
                <Text style={[t.body, { flex: 1 }]}>
                  {scaleRecipeNutrition(detail, servings).kcal} kcal per serving
                  {kcalLeft >= scaleRecipeNutrition(detail, servings).kcal
                    ? ` · fits your day (${kcalLeft} kcal left)`
                    : ` · ${kcalLeft} kcal left today`}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Text style={[t.title, { flex: 1 }]}>Servings</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Fewer servings"
                  onPress={() => setServings((s) => Math.max(0.5, s - 0.5))}
                  style={styles.stepButton}
                >
                  <Icon name="minus" size={18} color={c.evergreen} />
                </Pressable>
                <Text style={t.title}>{servings}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="More servings"
                  onPress={() => setServings((s) => Math.min(4, s + 0.5))}
                  style={styles.stepButton}
                >
                  <Icon name="plus" size={18} color={c.evergreen} />
                </Pressable>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {(
                  [
                    [`${scaleRecipeNutrition(detail, servings).kcal}`, 'kcal'],
                    [`${scaleRecipeNutrition(detail, servings).proteinG} g`, 'Protein'],
                    [`${scaleRecipeNutrition(detail, servings).carbsG} g`, 'Carbs'],
                    [`${scaleRecipeNutrition(detail, servings).fatG} g`, 'Fat'],
                    [`${scaleRecipeNutrition(detail, servings).fibreG} g`, 'Fibre'],
                  ] as const
                ).map(([value, label]) => (
                  <View key={label} style={[card, styles.nutritionTile]}>
                    <Text style={t.title}>{value}</Text>
                    <Text style={t.caption}>{label}</Text>
                  </View>
                ))}
              </View>
              <Text style={t.title}>Ingredients</Text>
              {detail.ingredientDetails.map((ingredient) => (
                <View key={ingredient.name} style={styles.ingredientRow}>
                  <Text style={[t.body, { flex: 1 }]}>{ingredient.name}</Text>
                  <Text style={t.caption}>{ingredient.amount}</Text>
                </View>
              ))}
              <Text style={t.title}>Method</Text>
              {detail.method.map((step, i) => (
                <View key={step} style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={styles.stepBadge}>
                    <Text style={[t.labelSm, { color: '#FFFFFF' }]}>{i + 1}</Text>
                  </View>
                  <Text style={[t.body, { flex: 1 }]}>{step}</Text>
                </View>
              ))}
              <Text style={t.caption}>{detail.sourceNote}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Add to ${SLOT_LABELS[detail.slots[0] ?? 'lunch']}`}
                onPress={() => addToDay(detail)}
                style={styles.primaryButton}
              >
                <Text style={t.labelLg}>
                  Add to {SLOT_LABELS[detail.slots[0] ?? 'lunch'].toLowerCase()}
                </Text>
              </Pressable>
            </ScrollView>
          </SafeAreaView>
        ) : null}
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 14,
    paddingHorizontal: 14,
  },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.surface,
    paddingHorizontal: 14,
    minHeight: 44,
    justifyContent: 'center',
  },
  dietChip: {
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
    backgroundColor: limeSoft,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  recipeIcon: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: c.evergreenTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  favButton: {
    width: 44,
    height: 44,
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
  stepButton: {
    width: 44,
    height: 44,
    borderRadius: 999,
    backgroundColor: c.evergreenTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nutritionTile: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: 4 },
  ingredientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 48,
  },
  stepBadge: {
    width: 26,
    height: 26,
    borderRadius: 999,
    backgroundColor: c.evergreen,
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
});
