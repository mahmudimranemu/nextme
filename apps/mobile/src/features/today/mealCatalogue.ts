import type { MealCandidate } from '@shapeward/domain';

// M3 seed suggestions until the M8 recipe catalogue lands. Meals named in
// Imran's Stitch designs keep their design kcal/protein; all values are
// rounded estimates pending dietitian review (docs/OPEN-DECISIONS.md).
// diet[] = dietary patterns the meal satisfies (next-meal engine filters).

export interface SeedMeal extends MealCandidate {
  carbsG: number;
  fatG: number;
  fibreG: number;
  tag?: string;
}

const ALL = ['halal', 'kosher'] as const;
const VEG = ['halal', 'kosher', 'vegetarian'] as const;
const VEGAN = ['halal', 'kosher', 'vegetarian', 'vegan', 'dairy_free'] as const;

export const SEED_MEALS: SeedMeal[] = [
  // Breakfast
  { id: 'b-yogurt-berries', title: 'Greek yogurt with berries and oats', slots: ['breakfast'], kcal: 380, proteinG: 22, carbsG: 45, fatG: 12, fibreG: 6, timeMin: 5, tier: 'free', diet: [...VEG], allergens: ['dairy', 'gluten'], ingredients: ['greek yogurt', 'berries', 'oats'], tag: 'Quick' },
  { id: 'b-avocado-egg-toast', title: 'Avocado toast with egg', slots: ['breakfast'], kcal: 360, proteinG: 15, carbsG: 32, fatG: 20, fibreG: 8, timeMin: 10, tier: 'free', diet: [...VEG], allergens: ['eggs', 'gluten'], ingredients: ['avocado', 'egg', 'sourdough'], tag: 'Quick' },
  { id: 'b-oats-banana', title: 'Oats with banana and cinnamon', slots: ['breakfast'], kcal: 340, proteinG: 11, carbsG: 60, fatG: 7, fibreG: 9, timeMin: 8, tier: 'free', diet: [...VEGAN], allergens: ['gluten'], ingredients: ['oats', 'banana', 'cinnamon'], tag: 'Quick' },
  { id: 'b-egg-white-wrap', title: 'Egg and spinach breakfast wrap', slots: ['breakfast'], kcal: 420, proteinG: 26, carbsG: 38, fatG: 17, fibreG: 5, timeMin: 12, tier: 'free', diet: [...VEG], allergens: ['eggs', 'gluten'], ingredients: ['egg', 'spinach', 'wrap'] },
  { id: 'b-smoked-salmon-bagel', title: 'Smoked salmon and cream cheese bagel', slots: ['breakfast'], kcal: 460, proteinG: 24, carbsG: 48, fatG: 18, fibreG: 4, timeMin: 8, tier: 'premium', diet: [...ALL, 'pescatarian'], allergens: ['fish', 'dairy', 'gluten'], ingredients: ['salmon', 'cream cheese', 'bagel'] },
  // Lunch
  { id: 'l-shawarma-bowl', title: 'Chicken shawarma bowl with hummus and greens', slots: ['lunch', 'dinner'], kcal: 540, proteinG: 38, carbsG: 52, fatG: 18, fibreG: 7, timeMin: 20, tier: 'free', diet: [...ALL], allergens: ['sesame'], ingredients: ['chicken', 'hummus', 'greens', 'rice'] },
  { id: 'l-chicken-wrap', title: 'Chicken wrap with side salad', slots: ['lunch'], kcal: 520, proteinG: 32, carbsG: 48, fatG: 19, fibreG: 6, timeMin: 10, tier: 'free', diet: [...ALL], allergens: ['gluten'], ingredients: ['chicken', 'wrap', 'salad'], tag: 'Quick' },
  { id: 'l-lentil-feta', title: 'Lentil and feta salad', slots: ['lunch'], kcal: 480, proteinG: 26, carbsG: 50, fatG: 18, fibreG: 12, timeMin: 10, tier: 'premium', diet: [...VEG, 'gluten_free'], allergens: ['dairy'], ingredients: ['lentils', 'feta', 'tomato', 'cucumber'] },
  { id: 'l-salmon-quinoa', title: 'Salmon with quinoa', slots: ['lunch', 'dinner'], kcal: 560, proteinG: 34, carbsG: 45, fatG: 24, fibreG: 6, timeMin: 20, tier: 'premium', diet: [...ALL, 'pescatarian', 'gluten_free', 'dairy_free'], allergens: ['fish'], ingredients: ['salmon', 'quinoa', 'broccoli'] },
  { id: 'l-chickpea-curry', title: 'Chickpea and spinach curry with rice', slots: ['lunch', 'dinner'], kcal: 550, proteinG: 19, carbsG: 78, fatG: 17, fibreG: 14, timeMin: 25, tier: 'free', diet: [...VEGAN, 'gluten_free'], allergens: [], ingredients: ['chickpeas', 'spinach', 'rice', 'tomato'] },
  { id: 'l-tuna-salad', title: 'Tuna, bean and tomato salad', slots: ['lunch'], kcal: 450, proteinG: 36, carbsG: 38, fatG: 16, fibreG: 10, timeMin: 10, tier: 'free', diet: [...ALL, 'pescatarian', 'gluten_free', 'dairy_free'], allergens: ['fish'], ingredients: ['tuna', 'beans', 'tomato', 'onion'], tag: 'Quick' },
  // Snack
  { id: 's-apple-yogurt', title: 'Apple slices with yogurt dip', slots: ['snack', 'evening_snack'], kcal: 180, proteinG: 9, carbsG: 28, fatG: 4, fibreG: 5, timeMin: 5, tier: 'free', diet: [...VEG, 'gluten_free'], allergens: ['dairy'], ingredients: ['apple', 'yogurt'], tag: 'Quick' },
  { id: 's-hummus-veg', title: 'Hummus with carrot and cucumber sticks', slots: ['snack', 'evening_snack'], kcal: 190, proteinG: 7, carbsG: 20, fatG: 9, fibreG: 6, timeMin: 5, tier: 'free', diet: [...VEGAN, 'gluten_free'], allergens: ['sesame'], ingredients: ['hummus', 'carrot', 'cucumber'], tag: 'Quick' },
  { id: 's-cottage-berries', title: 'Cottage cheese with berries', slots: ['snack', 'evening_snack'], kcal: 170, proteinG: 16, carbsG: 16, fatG: 5, fibreG: 3, timeMin: 5, tier: 'free', diet: [...VEG, 'gluten_free'], allergens: ['dairy'], ingredients: ['cottage cheese', 'berries'], tag: 'Quick' },
  { id: 's-protein-smoothie', title: 'Berry protein smoothie', slots: ['snack'], kcal: 220, proteinG: 20, carbsG: 30, fatG: 4, fibreG: 5, timeMin: 5, tier: 'premium', diet: [...VEG, 'gluten_free'], allergens: ['dairy'], ingredients: ['berries', 'yogurt', 'milk', 'oats'] },
  // Dinner
  { id: 'd-grilled-chicken-veg', title: 'Grilled chicken, potatoes and greens', slots: ['dinner'], kcal: 580, proteinG: 45, carbsG: 50, fatG: 20, fibreG: 8, timeMin: 30, tier: 'free', diet: [...ALL, 'gluten_free', 'dairy_free'], allergens: [], ingredients: ['chicken', 'potato', 'greens'] },
  { id: 'd-beef-stirfry', title: 'Beef and vegetable stir-fry with rice', slots: ['dinner'], kcal: 620, proteinG: 40, carbsG: 62, fatG: 22, fibreG: 7, timeMin: 25, tier: 'free', diet: [...ALL, 'dairy_free'], allergens: ['soy'], ingredients: ['beef', 'peppers', 'rice', 'soy sauce'] },
  { id: 'd-veggie-pasta', title: 'Tomato, lentil and spinach pasta', slots: ['dinner'], kcal: 570, proteinG: 24, carbsG: 82, fatG: 15, fibreG: 13, timeMin: 20, tier: 'free', diet: [...VEGAN], allergens: ['gluten'], ingredients: ['pasta', 'lentils', 'spinach', 'tomato'] },
  { id: 'd-baked-fish', title: 'Baked white fish with couscous', slots: ['dinner'], kcal: 520, proteinG: 38, carbsG: 55, fatG: 14, fibreG: 6, timeMin: 25, tier: 'premium', diet: [...ALL, 'pescatarian', 'dairy_free'], allergens: ['fish', 'gluten'], ingredients: ['white fish', 'couscous', 'courgette'] },
  { id: 'd-tofu-noodles', title: 'Tofu and vegetable noodle bowl', slots: ['dinner'], kcal: 540, proteinG: 26, carbsG: 65, fatG: 19, fibreG: 9, timeMin: 20, tier: 'free', diet: [...VEGAN], allergens: ['soy', 'gluten'], ingredients: ['tofu', 'noodles', 'broccoli', 'carrot'] },
];
