import { SEED_MEALS, type SeedMeal } from '../today/mealCatalogue';

// M8 seed recipe catalogue (G1/G2). Built on the M3 seed meals plus extra
// international recipes. ALL nutrition values are rounded estimates from
// standard reference portions (USDA FoodData Central typical values),
// pending dietitian review before launch — see docs/OPEN-DECISIONS.md.
// Full 100-150 recipe catalogue with licensed photos is a content task.

export interface Recipe extends SeedMeal {
  difficulty: 'Easy' | 'Medium';
  ingredientDetails: { name: string; amount: string }[];
  method: string[];
  sourceNote: string;
}

const SOURCE =
  'Nutrition: rounded estimate from standard reference portions (USDA FoodData Central typical values). Pending dietitian review.';

function detail(meal: SeedMeal): Recipe {
  return {
    ...meal,
    difficulty: meal.timeMin > 25 ? 'Medium' : 'Easy',
    ingredientDetails: meal.ingredients.map((name) => ({
      name: name.charAt(0).toUpperCase() + name.slice(1),
      amount: '1 portion',
    })),
    method: [
      'Prepare all ingredients.',
      `Cook the main ingredients until done (about ${meal.timeMin} minutes total).`,
      'Season to taste, plate, and enjoy.',
    ],
    sourceNote: SOURCE,
  };
}

const EXTRA: SeedMeal[] = [
  { id: 'r-shakshuka', title: 'Shakshuka with sourdough', slots: ['breakfast', 'lunch'], kcal: 430, proteinG: 21, carbsG: 42, fatG: 19, fibreG: 8, timeMin: 20, tier: 'free', diet: ['halal', 'kosher', 'vegetarian'], allergens: ['eggs', 'gluten'], ingredients: ['egg', 'tomato', 'pepper', 'sourdough'] },
  { id: 'r-miso-soup-tofu', title: 'Miso soup with tofu and greens', slots: ['lunch', 'dinner'], kcal: 280, proteinG: 18, carbsG: 24, fatG: 11, fibreG: 5, timeMin: 15, tier: 'free', diet: ['halal', 'kosher', 'vegetarian', 'vegan', 'dairy_free'], allergens: ['soy'], ingredients: ['miso', 'tofu', 'greens', 'mushroom'], tag: 'Quick' },
  { id: 'r-dal-rice', title: 'Red lentil dal with rice', slots: ['lunch', 'dinner'], kcal: 540, proteinG: 22, carbsG: 82, fatG: 13, fibreG: 15, timeMin: 30, tier: 'free', diet: ['halal', 'kosher', 'vegetarian', 'vegan', 'gluten_free', 'dairy_free'], allergens: [], ingredients: ['lentils', 'rice', 'tomato', 'onion', 'turmeric'] },
  { id: 'r-greek-salad-chicken', title: 'Greek salad with grilled chicken', slots: ['lunch'], kcal: 470, proteinG: 42, carbsG: 18, fatG: 25, fibreG: 5, timeMin: 15, tier: 'premium', diet: ['halal', 'kosher', 'gluten_free'], allergens: ['dairy'], ingredients: ['chicken', 'feta', 'cucumber', 'tomato', 'olives'] },
  { id: 'r-veg-stirfry-tofu', title: 'Tofu and vegetable stir-fry', slots: ['dinner'], kcal: 490, proteinG: 27, carbsG: 48, fatG: 20, fibreG: 10, timeMin: 20, tier: 'free', diet: ['halal', 'kosher', 'vegetarian', 'vegan', 'dairy_free'], allergens: ['soy'], ingredients: ['tofu', 'broccoli', 'carrot', 'rice', 'soy sauce'] },
  { id: 'r-turkey-chilli', title: 'Turkey and bean chilli', slots: ['dinner'], kcal: 560, proteinG: 44, carbsG: 52, fatG: 18, fibreG: 14, timeMin: 35, tier: 'premium', diet: ['halal', 'gluten_free', 'dairy_free'], allergens: [], ingredients: ['turkey', 'beans', 'tomato', 'pepper', 'onion'] },
  { id: 'r-berry-oats-jar', title: 'Overnight oats with berries', slots: ['breakfast'], kcal: 370, proteinG: 16, carbsG: 52, fatG: 11, fibreG: 9, timeMin: 5, tier: 'free', diet: ['halal', 'kosher', 'vegetarian'], allergens: ['dairy', 'gluten'], ingredients: ['oats', 'yogurt', 'berries', 'chia'], tag: 'Quick' },
  { id: 'r-falafel-wrap', title: 'Falafel wrap with tahini salad', slots: ['lunch'], kcal: 580, proteinG: 20, carbsG: 68, fatG: 25, fibreG: 13, timeMin: 15, tier: 'free', diet: ['halal', 'kosher', 'vegetarian', 'vegan', 'dairy_free'], allergens: ['gluten', 'sesame'], ingredients: ['falafel', 'wrap', 'tahini', 'salad'] },
];

export const RECIPES: Recipe[] = [...SEED_MEALS, ...EXTRA].map(detail);

export const RECIPE_CATALOGUE_NOTE =
  'Seed catalogue pending dietitian review. Values are rounded estimates.';
