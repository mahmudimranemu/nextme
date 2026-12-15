import type { MealSlot } from './types.js';

// M8 recipe catalogue filtering (G1). Catalogue data lives in the app seed
// (pending dietitian review); this is the pure filter/search logic.

export interface RecipeLike {
  id: string;
  title: string;
  slots: MealSlot[];
  kcal: number;
  proteinG: number;
  timeMin: number;
  tier: 'free' | 'premium';
  diet: string[];
  allergens: string[];
  ingredients: string[];
}

export interface RecipeFilters {
  query?: string;
  slot?: MealSlot | null;
  maxKcal?: number | null;
  maxTimeMin?: number | null;
  highProtein?: boolean;
  dietPrefs?: string[];
  allergens?: string[];
  favouritesOnly?: boolean;
  favouriteIds?: string[];
}

export function filterRecipes<T extends RecipeLike>(
  recipes: T[],
  filters: RecipeFilters,
): T[] {
  const query = (filters.query ?? '').trim().toLowerCase();
  const terms = query.split(/[\s,+]+/).filter(Boolean);
  return recipes.filter((recipe) => {
    if (filters.slot && !recipe.slots.includes(filters.slot)) return false;
    if (filters.maxKcal != null && recipe.kcal > filters.maxKcal) return false;
    if (filters.maxTimeMin != null && recipe.timeMin > filters.maxTimeMin) return false;
    if (filters.highProtein && recipe.proteinG < 25) return false;
    if (
      filters.dietPrefs?.some(
        (pref) =>
          ['halal', 'vegetarian', 'vegan', 'gluten_free'].includes(pref) &&
          !recipe.diet.includes(pref),
      )
    ) {
      return false;
    }
    if (filters.allergens?.some((a) => recipe.allergens.includes(a))) return false;
    if (filters.favouritesOnly && !filters.favouriteIds?.includes(recipe.id)) {
      return false;
    }
    if (terms.length > 0) {
      const haystack = `${recipe.title} ${recipe.ingredients.join(' ')}`.toLowerCase();
      // Combined-ingredient search: every term must match (carrot + cabbage).
      if (!terms.every((term) => haystack.includes(term))) return false;
    }
    return true;
  });
}

export function scaleRecipeNutrition(
  recipe: { kcal: number; proteinG: number; carbsG: number; fatG: number; fibreG: number },
  servings: number,
): { kcal: number; proteinG: number; carbsG: number; fatG: number; fibreG: number } {
  const factor = Math.max(0.5, Math.min(4, servings));
  return {
    kcal: Math.round(recipe.kcal * factor),
    proteinG: Math.round(recipe.proteinG * factor),
    carbsG: Math.round(recipe.carbsG * factor),
    fatG: Math.round(recipe.fatG * factor),
    fibreG: Math.round(recipe.fibreG * factor),
  };
}
