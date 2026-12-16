# A2 — Welcome (Stitch design reference)

Source: Imran's Stitch export "Welcome" (HTML, Dec 2026, pre-rename). Implemented in
`apps/mobile/src/features/onboarding/WelcomeScreen.tsx`.

## Layout (390px design width, page margin 20px, column, space-between, gap 16)
- Background Mist `#F6F8F4`; padding top/bottom 24.
- Top centre pill: white card, border `#E2E8E4`, radius full, px16 py6,
  Inter 12/16 medium Evergreen `#1F6F5C`: "Month 1 · Month 3 · Goal".
- Hero card (~430px tall in design, flexes on device): white, border `#E2E8E4`,
  radius 20, soft shadow `0 2px 10px rgba(20,32,28,0.04)`, overflow hidden.
  - Goal image full-bleed, `object-contain`, vertical padding 12.
  - Now image clipped to left portion (default 50%), 2px Lime `#C6F24E` right border.
  - "Now" pill top-left 12/12: white/95, border, Ink text, px12 py4, radius full.
  - "Goal" pill top-right 12/12: Evergreen bg, white text.
  - Drag handle centred on the split: 40px Lime circle, 2px white border, shadow,
    drag-indicator dots; small pill under it: Ink/80 bg, white 12px text "drag".
  - Whole hero draggable; split range 15%–85%, default 50%.

## Copy & actions (gap 12, centred)
- Headline: "See who you're becoming." Plus Jakarta Sans 28/34, 700,
  letter-spacing −0.35, Ink `#14201C`.
- Sub: "Other apps count your calories. Shapeward shows you your future body and
  tells you what to eat next." Inter 14/20, Slate `#5B6B66`.
- CTA: full width, min-height 48, radius 14, Coral `#FF7A59`, Ink text,
  Inter 15/20 medium: "Start my journey" → advances to A2.
- Text button: min-height 40, Evergreen 12/16 medium:
  "I already have an account" → B17 sign-in.
- Caption: Inter 12/16 Slate: "A motivational projection based on your data.
  Real results vary."

## Assets
- `apps/mobile/assets/welcome-now.png` — extracted from the export's embedded
  base64 PNG (896×1200), resized to 720×964 and optimised.
- `apps/mobile/assets/welcome-goal.png` — FALLBACK: the export's Goal image was a
  remote Google URL that returned 403/sign-in when fetched (15 Dec 2026), so this
  is a leaner treatment of the Now image (86% horizontal squeeze, slight
  brightness/saturation lift). Replace with the real Goal render when available;
  no code change needed (same filename/aspect).
