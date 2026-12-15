import React from 'react';
import { Image, View, type ImageStyle, type StyleProp, type ViewStyle } from 'react-native';

// Meal photography (Imran, 15 Dec 2026): every meal shows an image like the
// Stitch designs. Generated food photos live in assets/meals/<meal-id>.jpg
// (560x560, sliced from consistent contact sheets). Mapping is by catalogue
// id first, then exact title, then keyword category — so AI/menu/recent
// meals with free-text names still get a fitting photo, never a blank tile.

const MEAL_IMAGES: Record<string, number> = {
  'b-yogurt-berries': require('../../../assets/meals/b-yogurt-berries.jpg'),
  'b-avocado-egg-toast': require('../../../assets/meals/b-avocado-egg-toast.jpg'),
  'b-oats-banana': require('../../../assets/meals/b-oats-banana.jpg'),
  'b-egg-white-wrap': require('../../../assets/meals/b-egg-white-wrap.jpg'),
  'b-smoked-salmon-bagel': require('../../../assets/meals/b-smoked-salmon-bagel.jpg'),
  'l-shawarma-bowl': require('../../../assets/meals/l-shawarma-bowl.jpg'),
  'l-chicken-wrap': require('../../../assets/meals/l-chicken-wrap.jpg'),
  'l-lentil-feta': require('../../../assets/meals/l-lentil-feta.jpg'),
  'l-salmon-quinoa': require('../../../assets/meals/l-salmon-quinoa.jpg'),
  'l-chickpea-curry': require('../../../assets/meals/l-chickpea-curry.jpg'),
  'l-tuna-salad': require('../../../assets/meals/l-tuna-salad.jpg'),
  's-apple-yogurt': require('../../../assets/meals/s-apple-yogurt.jpg'),
  's-hummus-veg': require('../../../assets/meals/s-hummus-veg.jpg'),
  's-cottage-berries': require('../../../assets/meals/s-cottage-berries.jpg'),
  's-protein-smoothie': require('../../../assets/meals/s-protein-smoothie.jpg'),
  'd-grilled-chicken-veg': require('../../../assets/meals/d-grilled-chicken-veg.jpg'),
  'd-beef-stirfry': require('../../../assets/meals/d-beef-stirfry.jpg'),
  'd-veggie-pasta': require('../../../assets/meals/d-veggie-pasta.jpg'),
  'd-baked-fish': require('../../../assets/meals/d-baked-fish.jpg'),
  'd-tofu-noodles': require('../../../assets/meals/d-tofu-noodles.jpg'),
  'r-shakshuka': require('../../../assets/meals/r-shakshuka.jpg'),
  'r-miso-soup-tofu': require('../../../assets/meals/r-miso-soup-tofu.jpg'),
  'r-dal-rice': require('../../../assets/meals/r-dal-rice.jpg'),
  'r-greek-salad-chicken': require('../../../assets/meals/r-greek-salad-chicken.jpg'),
  'r-veg-stirfry-tofu': require('../../../assets/meals/r-veg-stirfry-tofu.jpg'),
  'r-turkey-chilli': require('../../../assets/meals/r-turkey-chilli.jpg'),
  'r-berry-oats-jar': require('../../../assets/meals/r-berry-oats-jar.jpg'),
  'r-falafel-wrap': require('../../../assets/meals/r-falafel-wrap.jpg'),
  'fallback-chicken-bowl': require('../../../assets/meals/fallback-chicken-bowl.jpg'),
  'fallback-salad-bowl': require('../../../assets/meals/fallback-salad-bowl.jpg'),
  'fallback-soup': require('../../../assets/meals/fallback-soup.jpg'),
  'fallback-breakfast': require('../../../assets/meals/fallback-breakfast.jpg'),
};

const TITLE_TO_ID: Record<string, string> = {
  'greek yogurt with berries and oats': 'b-yogurt-berries',
  'avocado toast with egg': 'b-avocado-egg-toast',
  'oats with banana and cinnamon': 'b-oats-banana',
  'egg and spinach breakfast wrap': 'b-egg-white-wrap',
  'smoked salmon and cream cheese bagel': 'b-smoked-salmon-bagel',
  'chicken shawarma bowl with hummus and greens': 'l-shawarma-bowl',
  'chicken shawarma bowl': 'l-shawarma-bowl',
  'chicken wrap with side salad': 'l-chicken-wrap',
  'lentil and feta salad': 'l-lentil-feta',
  'salmon with quinoa': 'l-salmon-quinoa',
  'chickpea and spinach curry with rice': 'l-chickpea-curry',
  'tuna, bean and tomato salad': 'l-tuna-salad',
  'apple slices with yogurt dip': 's-apple-yogurt',
  'hummus with carrot and cucumber sticks': 's-hummus-veg',
  'cottage cheese with berries': 's-cottage-berries',
  'berry protein smoothie': 's-protein-smoothie',
  'grilled chicken, potatoes and greens': 'd-grilled-chicken-veg',
  'beef and vegetable stir-fry with rice': 'd-beef-stirfry',
  'tomato, lentil and spinach pasta': 'd-veggie-pasta',
  'baked white fish with couscous': 'd-baked-fish',
  'tofu and vegetable noodle bowl': 'd-tofu-noodles',
  'shakshuka with sourdough': 'r-shakshuka',
  'miso soup with tofu and greens': 'r-miso-soup-tofu',
  'red lentil dal with rice': 'r-dal-rice',
  'greek salad with grilled chicken': 'r-greek-salad-chicken',
  'tofu and vegetable stir-fry': 'r-veg-stirfry-tofu',
  'turkey and bean chilli': 'r-turkey-chilli',
  'overnight oats with berries': 'r-berry-oats-jar',
  'falafel wrap with tahini salad': 'r-falafel-wrap',
};

const KEYWORD_RULES: [RegExp, string][] = [
  [/shawarma|kebab|grill.*chicken|chicken.*rice|chicken.*bowl/, 'l-shawarma-bowl'],
  [/chicken.*wrap|wrap.*chicken/, 'l-chicken-wrap'],
  [/falafel/, 'r-falafel-wrap'],
  [/wrap|burrito|sandwich|burger/, 'l-chicken-wrap'],
  [/salmon/, 'l-salmon-quinoa'],
  [/tuna/, 'l-tuna-salad'],
  [/fish|seafood|prawn|shrimp/, 'd-baked-fish'],
  [/beef|steak|meatball/, 'd-beef-stirfry'],
  [/turkey|chilli|chili/, 'r-turkey-chilli'],
  [/curry|dal|dahl|lentil/, 'l-chickpea-curry'],
  [/chickpea|hummus/, 's-hummus-veg'],
  [/pasta|spaghetti|noodle|ramen/, 'd-veggie-pasta'],
  [/tofu|stir.?fry|miso/, 'd-tofu-noodles'],
  [/soup|broth|stew/, 'fallback-soup'],
  [/salad|greek|caesar/, 'fallback-salad-bowl'],
  [/smoothie|shake|juice/, 's-protein-smoothie'],
  [/yogurt|yoghurt|cottage/, 'b-yogurt-berries'],
  [/oat|porridge|granola|muesli|cereal/, 'b-oats-banana'],
  [/avocado.*toast|toast|bagel/, 'b-avocado-egg-toast'],
  [/shakshuka/, 'r-shakshuka'],
  [/egg|omelette|omelet|breakfast|pancake/, 'fallback-breakfast'],
  [/apple|fruit|berries|banana/, 's-apple-yogurt'],
  [/chicken|turkey|protein|rice bowl|bowl/, 'fallback-chicken-bowl'],
];

export function mealImageSource(opts: {
  id?: string | null;
  recipeId?: string | null;
  name?: string | null;
}): number {
  const byId = (opts.id && MEAL_IMAGES[opts.id]) || (opts.recipeId && MEAL_IMAGES[opts.recipeId]);
  if (byId) return byId;
  const name = (opts.name ?? '').trim().toLowerCase();
  if (name) {
    const exact = TITLE_TO_ID[name];
    if (exact && MEAL_IMAGES[exact]) return MEAL_IMAGES[exact] as number;
    for (const [pattern, id] of KEYWORD_RULES) {
      if (pattern.test(name) && MEAL_IMAGES[id]) return MEAL_IMAGES[id] as number;
    }
  }
  return MEAL_IMAGES['fallback-chicken-bowl'] as number;
}

export function MealThumb(props: {
  id?: string | null;
  recipeId?: string | null;
  name?: string | null;
  size?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const size = props.size ?? 56;
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: props.radius ?? 14,
          overflow: 'hidden',
          backgroundColor: '#E8F3ED',
        },
        props.style,
      ]}
    >
      <Image
        source={mealImageSource(props)}
        style={{ width: '100%', height: '100%' } as ImageStyle}
        resizeMode="cover"
        accessibilityLabel={props.name ? `Photo of ${props.name}` : 'Meal photo'}
      />
    </View>
  );
}

export function MealHero(props: {
  id?: string | null;
  recipeId?: string | null;
  name?: string | null;
  height?: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}) {
  return (
    <View
      style={[
        {
          height: props.height ?? 220,
          borderRadius: 20,
          overflow: 'hidden',
          backgroundColor: '#E8F3ED',
        },
        props.style,
      ]}
    >
      <Image
        source={mealImageSource(props)}
        style={{ width: '100%', height: '100%' } as ImageStyle}
        resizeMode="cover"
        accessibilityLabel={props.name ? `Photo of ${props.name}` : 'Meal photo'}
      />
      {props.children}
    </View>
  );
}
