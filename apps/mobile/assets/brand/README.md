# Shapeward brand assets (placeholders)

Final name (Imran, 16 Dec 2026): **Shapeward** — tagline
"Shape your body, day by day."

These are placeholder assets generated to Imran's brief, easy to swap
when final logo files arrive: replace the PNGs in this folder keeping
the same filenames/sizes, no code changes needed. The in-app wordmark
component is `apps/mobile/src/features/brand/ShapewardWordmark.tsx`.

- `icon.png` — 1024×1024 app icon, evergreen `#1F6F5C` full-bleed with
  lime `#C6F24E` forward arrow (OS applies the rounded mask).
- `icon-rounded.png` — same, pre-rounded corners (store/marketing use).
- `adaptive-icon.png` — 1024×1024 Android adaptive foreground
  (transparent, arrow in safe zone; background `#1F6F5C` in app.config).
- `splash.png` — 1242×2436 splash, mist background, wordmark + tagline.
  Not yet wired: SDK 58 needs the `expo-splash-screen` plugin (add the
  dependency before first EAS build); in-app A1 splash covers Expo Go.
- `notification-icon.png` — 256×256 monochrome white arrow on
  transparent (Android notification icon).
- `favicon.png` — 256×256 web favicon.
- `wordmark.png` / `wordmark-white.png` — transparent wordmark
  (Plus Jakarta Sans 700; Ink / white) with lime arrow in the "w".
