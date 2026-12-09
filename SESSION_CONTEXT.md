# SESSION_CONTEXT.md — NAVDEX Session State & Bug/Guard Case Log

> Concise handoff state + log of diagnosed root causes and reusable guards. Every bug fix logged here is cross-referenced in source code via `// Case <ID>: <root cause & why this guard/fix exists>`.

---

## Current Session Snapshot (Updated 2026-11-19)
- **Branch:** `pixel-character-system` (uncommitted local changes ready for review/commit)
- **Default View:** `2D World` (`src/App.tsx`, with 1-tap `2D World` / `3D Clay` switcher)
- **Final 2D World Map:** `public/assets/campus-world-map.jpg` (`1424 × 1105`)
  - Based bit-for-bit (`0` interior pixel diff) on `Chareter + World design/World Design\`.
  - Exterior pine forest borders enriched with GBA-style grassy cliff plateaus, rocky ledges, mossy boulders, and clearings without touching the campus interior.
  - All **20 map buildings** (`GATE`, `ADM`, `TEMP`, `G_HOSTEL`, `ECE`, `CSE`, `BOYS_HOSTEL`, `CYBER`, `AIML`, `EVENING_CLG`, `NB`, `GAL`, `SCHOOL`, `AUDI`, `ME`, `MBA`, `PU`, `CRICKET`, `FOOTBALL`, `PARKING`) have calibrated bounding boxes, collision guards, and a **42-node / 49-edge yellow-road A\* graph** (`findPixelMapRoute`, all **380** ordered pairs verified).
  - All 25 global `CAMPUS_PLACES` resolve cleanly onto the 2D map (`resolvePixelBuildingId`).
- **Final 2D Character Roster (`18` transparent `128 × 32` 4-direction sprite sheets in `public/assets/sprites/`):**
  - **Boys (3 looks × Blue/Green/Red):** `boy_short`, `boy_messy` (`Boy-style2.jpeg`), `boy_curtain` (`Boy3.jpeg`)
  - **Girls (3 looks × Blue/Green/Red):** `girl_long`, `girl_bob`, `girl_ponytail`
  - Persisted via `pixelAvatarPreset` & `pixelOutfitTone` in `src/store/storage.ts`, selectable with live 4× animated preview in `src/pixel/PixelCustomizationStudio.tsx`.
- **Cleanups Completed:**
  - Deleted unused dead file `src/pixel/gbaTileAtlas.ts`.
  - Enforced `DESIGN.md` / `CLAUDE.md` anti-slop rules across `src/` (zero `backdrop-blur`, zero UI emojis, zero UI gradients, zero `#6C63FF`/`#8A90AD`, clean `src/navigation/` boundary).
- **Verification Baseline (all green):**
  - `npx tsc --noEmit`: 0 errors
  - `npm test`: **7/7 test files passed (31/31 tests)** — includes 600 3D A\* pairs, 380 2D road A\* pairs, 18 sprite sheet URLs, Case 001 studio guard, and Case 003 cover-fit zoom tests.
  - `npm run build`: 0 errors (`tsc -b && vite build`).
- **Working Rules Active:**
  1. Inline `// Case <ID>:` comments near every bug fix cross-referenced here.
  2. Never build on broken code.
  3. Break tasks into tiny sequential slices.
  4. Test immediately after every update.
  5. Read full command/compiler/test outputs before deciding the next step.

---

## Case 001 — Dual Character Studio Modal Overlap in 2D Pixel World
- **Date:** 2026-11-19
- **Symptom:** When `worldView === 'pixel'` and `uiMode` transitions to `'onboarding-avatar'` or `'onboarding-pet'` (e.g., clicking *"Style Avatar & Pet"* or continuing from Auth), both `PixelCustomizationStudio` and `AuthAndOnboardingModal` mount simultaneously. `AuthAndOnboardingModal`'s studio UI assumes the 3D `<CampusWorldCanvas>` pedestal is mounted, causing overlapping overlays over the 2D PixiJS canvas.
- **Root Cause:** `AuthAndOnboardingModal` unconditionally rendered for `'onboarding-avatar'` and `'onboarding-pet'` without knowing whether the 2D `PixelCustomizationStudio` already owned avatar/pet customization.
- **Guard / Fix:** Added `shouldRenderOnboardingModal(uiMode, suppressStudio)` and passed `suppressStudio={worldView === 'pixel'}` from `src/App.tsx`. In 2D mode, `AuthAndOnboardingModal` renders only for `'auth'`, while `PixelCustomizationStudio` exclusively handles `'onboarding-avatar'` and `'onboarding-pet'` and closes cleanly if the user switches back to 3D mode.
- **Files:** `src/ui/AuthAndOnboardingModal.tsx`, `src/App.tsx`, `src/pixel/__tests__/pixelSystem.test.ts`

---

## Case 002 — DESIGN.md Anti-Slop Violations in AuthAndOnboardingModal
- **Date:** 2026-11-19
- **Symptom:** `AuthAndOnboardingModal.tsx` contained `backdrop-blur-sm` over the canvas, emoji UI icons (`🧥`, `🥼`, `👕`, `👔`, `⭐`, `👨`, `👩`), and three orange `linear-gradient(...)` UI backgrounds that violated `DESIGN.md` / `CLAUDE.md` QA rules.
- **Root Cause:** Early onboarding prototype styling predated the locked Soft Diorama design system.
- **Guard / Fix:** Replaced all UI emojis with `lucide-react` icons (`Shield`, `Layers`, `Shirt`, `Briefcase`, `Star`, `User`, `UserRound`), removed `backdrop-blur-sm` in favor of flat `#FFFDF9` + `border-[#1D2440]/10`, and replaced UI `linear-gradient(...)` backgrounds with flat Soft Diorama `#5A4FE8` surfaces.
- **Files:** `src/ui/AuthAndOnboardingModal.tsx`

---

## Case 003 — Empty Green Void Around 2D Map on Laptop & Wide Viewports
- **Date:** 2026-11-19
- **Symptom:** Zooming out to the previous hardcoded `0.65` minimum on a wide laptop viewport left large empty `#2B7A3B` green margins surrounding the `1424×1105` map.
- **Root Cause:** Minimum zoom was hardcoded to `0.65` instead of dynamically enforcing cover-fit (`Math.max(screenW / WORLD_MAP_WIDTH, screenH / WORLD_MAP_HEIGHT)`).
- **Guard / Fix:** Added `computeMinCoverZoom`, `computeInitialMapZoom`, and `computeClampedWorldPosition` in `src/pixel/pixelTilemap.ts`, and enforced them on init, resize, wheel zoom, button zoom, and every Pixi tick so the map always covers 100% of the viewport on both laptop and mobile.
- **Files:** `src/pixel/pixelTilemap.ts`, `src/pixel/PixelCampusWorld.tsx`, `src/pixel/__tests__/pixelSystem.test.ts`
