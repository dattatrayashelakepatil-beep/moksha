# MOKSHA X — Project Technical Context

> **Document Purpose:** Permanent engineering & architectural reference for **MOKSHA X** (10th Edition Annual Socio-Cultural Festival, NIT Agartala).
> **Ground Truth Policy:** Every path, symbol, behavior, and limitation below is verified from actual repository inspection and dev-server execution (`commit f0f81cc` on `main`).

---

## 1. Project Overview

MOKSHA X is a single-page React + TypeScript + Three.js + GSAP ScrollTrigger + Lenis web application built with Vite and Tailwind CSS v4. It combines:
1. A persistent full-viewport WebGL cosmos/phoenix stage (`CosmosStage` + `PhoenixEngine`).
2. **Experience A — Interactive 3D Ash-to-Phoenix Prelude (`RisesFromAshesIntro` / `RisesFromAshesWorld`):** A fullscreen interactive 3D world over ruined obsidian architecture where particles assemble into the Phoenix (`PhoenixParticleAssembly` Mode 2), the user flies and discovers 6 `crystal.glb` shrines (`CrystalLandmarks`), unlocks a seal, flies through a tunnel (`TunnelAndPortal`), and transitions into the Hero.
3. **Scroll-Driven Festival Website (`<main>`):** 10+ editorial sections spanning Hero, Decade Manifesto & Odometer, Cultural Arenas, Museum Guest Archive, Sponsors, Legacy/Voices, **Experience B — Phoenix Returns (`PhoenixRebirthSection` + `GoldenFeatherTransition` Mode 1)**, Chairman's Message, Registration CTA, and Footer.

---

## 2. Technology Stack

| Layer | Technology / Version (`package.json`) | Usage |
|---|---|---|
| Framework | React `^19.3.1`, React DOM `^19.3.1` | Single-page UI, overlays, imperative scroll refs |
| Language | TypeScript `~7.0.2` (`strict` via `tsconfig.app.json`) | Application & engine typing |
| Build / Dev | Vite `^8.4.0` (`@vitejs/plugin-react`, `oxlint ^1.94.0`) | Dev server (`0.0.0.0:3000`, `hmr: false`), chunk splitting (`three`, `motion`) |
| Styling | Tailwind CSS `^4.3.5` (`@tailwindcss/vite`), `src/index.css` | Obsidian/amber/gold tokens, fluid type scale, utilities |
| Fonts | `@fontsource/cinzel`, `@fontsource/manrope` + Google Fonts (`Yatra One`, `Noto Serif Devanagari`) | Display (`Cinzel`), body (`Manrope`), rotating logo |
| 3D / WebGL | Three.js `^0.187.0` (`GLTFLoader`, `DRACOLoader`, `EffectComposer`, `UnrealBloomPass`, `RoomEnvironment`) | Phoenix GLB, Crystal GLB, custom GLSL shaders, particles |
| Scroll & Motion | `gsap ^3.15.1` (`ScrollTrigger`), `lenis ^1.3.30` | Smooth wheel scroll, scrub timelines, directional snapping |
| Icons | `lucide-react ^1.87.0` | UI chrome, navigation, modals, controls |
| Audio | Native Web Audio API (`src/engine/SoundEngine.ts`) | 100% procedural synthesis (zero audio files) |

---

## 3. Complete Folder Structure

```text
c:\Users\Shivraj\Downloads\moksha\
├── index.html                          # Root HTML + Google Fonts (Cinzel, Yatra One, Noto Serif Devanagari)
├── package.json                        # Scripts (dev, build, lint, preview) & dependencies
├── vite.config.ts                      # Port 3000, manualChunks (three, motion)
├── metadata.json
├── public/
│   ├── config/festival.json            # Runtime festival metadata, placeholder flags, chairman/links
│   ├── draco/                          # draco_decoder.js, draco_decoder.wasm, draco_wasm_wrapper.js
│   └── assets/
│       ├── crystal.glb                 # 2.76 MiB 3D crystal asset (3 meshes, KHR_materials_unlit)
│       ├── aistudio/                   # Reference media (mp4 recordings, png)
│       ├── guests/                     # 6 performer JPGs (chetan-bhagat, gautam-biswas, kumar-vishwas, nikhil-dsouza, sona-mohapatra, vishal-dadlani)
│       └── phoenix/
│           ├── config.json             # Active runtime asset config -> mode: "gltf", url: phoenix_v2.glb
│           ├── phoenix_v2.glb          # 4.08 MiB active GLB (31 nodes, 3 clips: Glide, Fly, Call)
│           ├── phoenix.glb             # 2.01 MiB Draco+WebP GLB (57 nodes, 6 clips: Glide..Idle)
│           ├── phoenix-moksha-x.glb    # 4.76 MiB GLB (57 nodes, 6 clips + imperial crest/plumes)
│           └── phoenix-fallback.jpg
├── scripts/
│   ├── build-phoenix-v2.py             # Blender script generating phoenix_v2.glb
│   └── build-phoenix-moksha-x.mjs      # Node script building phoenix-moksha-x.glb
└── src/
    ├── main.tsx                        # Imports @fontsource/cinzel & @fontsource/manrope + App
    ├── index.css                       # CSS variables, typography classes, ticker & button styles
    ├── App.css                         # Unused template CSS
    ├── App.tsx                         # Master scroll, Lenis, ScrollTrigger, intro & section orchestration
    ├── hooks/useInteractiveMotion.ts   # Unused magnetic/tilt hooks
    ├── utils/ashRebirthEngine.ts       # Canvas2D ash erosion physics (used by legacy AshReveal/Spatial cards)
    ├── config/                         # chapters.ts, festivalData.ts, phoenixConfig.ts, scrollCalibration.ts, legacyArchiveLogic.ts, typographyScale.ts, demoLineupData.ts (+ .test.ts)
    ├── components/
    │   ├── ui/ (MokshaButton.tsx, SectionPrimitives.tsx)
    │   ├── CinematicLoader.tsx & AwakeningCanvas.tsx
    │   ├── CosmosStage.tsx             # Fixed Three.js canvas host & static fallback
    │   ├── RisesFromAshesIntro.tsx & RisesFromAshesTouchControls.tsx
    │   ├── Navbar.tsx & AudioControl.tsx
    │   ├── HeroSection.tsx, UniverseManifestoSection.tsx, OdometerDigits.tsx
    │   ├── CulturalArenasSection.tsx, GuestsShowcaseSection.tsx, PartnersTickerSection.tsx
    │   ├── LegacyAndVoicesSection.tsx, PhoenixRebirthSection.tsx, ChairmanMessageSection.tsx
    │   ├── ExcitedCtaSection.tsx, FooterSection.tsx
    │   └── [Legacy/Unmounted]: CinematicPhoenixIntro.tsx, CinematicFlightStage.tsx, SpatialFestivalCards.tsx, AshesOfRebirthSection.tsx, AshRevealCard.tsx
    └── engine/
        ├── PhoenixEngine.ts            # Master Three.js renderer, scene/scroll director, GLTF & fallback manager
        ├── SoundEngine.ts              # Singleton procedural Web Audio synthesizer
        ├── sceneCompositions.ts        # Desktop/tablet/mobile projection-invariant camera framing
        ├── GoldenFeatherTransition.ts  # Procedural 3D feather + bridge & rebirth transition
        ├── PhoenixFlightController.ts  # Hero damped flight micro-motion
        ├── CosmicPointerDistortion.ts  # Pointer distortion uniforms for cosmos shader
        ├── phoenixAnatomyUpgrade.ts    # Procedural crest/hackle overlay for legacy GLB
        ├── proceduralPhoenix.ts        # Emergency procedural 3D Phoenix fallback
        ├── sharedCrystalAsset.ts       # Shared cached ArrayBuffer + GLTFLoader for /assets/crystal.glb
        ├── performanceBudget.ts        # Pure quality/DPR helper (partially duplicated inline in PhoenixEngine)
        ├── DevPerfMonitor.ts           # Frame timing & telemetry helper
        ├── types.ts                    # Shared TypeScript interfaces
        ├── [Legacy/Inactive in App.tsx]: CinematicFlightTimeline.ts, AshboundEmberRelics.ts, MultidimensionalRealms.ts
        ├── risesFromAshes/             # RisesFromAshesWorld.ts, RuinedCityEnvironment.ts, CrystalLandmarks.ts, TunnelAndPortal.ts, risesFromAshesLogic.ts, touchControlsLogic.ts, checkEligibility.ts (+ tests)
        └── shaders/                    # cosmosShaders.ts, burnDissolveShader.ts, phoenixFireEffects.ts, phoenixParticleAssembly.ts, phoenixPortalTunnel.ts
```

---

## 4. Application Architecture

```mermaid
flowchart TD
    Main["src/main.tsx"] --> App["src/App.tsx"]
    App -->|"!autostartMode"| Loader["CinematicLoader + AwakeningCanvas"]
    App -->|"StageErrorBoundary"| Cosmos["CosmosStage (fixed WebGL Canvas)"]
    Cosmos --> Engine["PhoenixEngine (single RAF loop)"]
    Engine -->|"telemetry"| Sound["soundEngine (SoundEngine.ts)"]
    Engine -->|"ashesIntroActive"| World["RisesFromAshesWorld"]
    World --> City["RuinedCityEnvironment"]
    World --> Crystals["CrystalLandmarks (crystal.glb)"]
    World --> Tunnel["TunnelAndPortal"]
    Engine -->|"Experience B / #rebirth"| Feather["GoldenFeatherTransition"]
    Engine -->|"Particles Mode 1 & 2"| Assembly["PhoenixParticleAssembly"]
    Engine -->|"GLB Fire"| Fire["PhoenixFireEffects + burnDissolveShader"]
    App -->|"ashesIntroActive"| IntroUI["RisesFromAshesIntro + TouchControls + AudioControl"]
    App -->|"!ashesIntroActive"| Chrome["Navbar + ChapterRail + Fly Phoenix Button"]
    App -->|"Lenis + GSAP ScrollTrigger"| Sections["<main> 10 Sections + 3 Feather Bridges"]
```

- **State & Rendering Separation:** `App.tsx` deliberately avoids per-scroll React re-renders. Continuous scroll (`globalProgress`, `heroExitProgress`, `rebirthProgress`, `featherProgress`) mutates `engineRef.current.setScrollState(...)`, `manifestoRef.current`, and `rebirthRef.current` imperatively inside GSAP `ScrollTrigger` `onUpdate` callbacks. Only `[data-scene]` triggers call `setActiveScene(sceneName)`.
- **Scroll Lock:** While `ashesIntroActive`, `Navbar` drawer, or a modal (`GuestsShowcaseSection` / `ExcitedCtaSection`) is open, `lenisRef.current?.stop()` and `document.body.style.overflow = 'hidden'` lock background scrolling.

---

## 5. Component Hierarchy

1. `CinematicLoader` (`z-[100]`): Tracks `combinedLoadState` (`engineLoadState * 0.94 + fontsReady * 6`), renders `AwakeningCanvas` (Canvas2D ember field) and SVG ring; supports `?loaderTest=slow|fast|error|reduced` and `?autostart=1`.
2. `CosmosStage` (`z-0`, `fixed inset-0`): Creates a `<canvas data-engine="three.js">` inside `canvasHostRef`, mounts `PhoenixEngine` keyed by `assetKey` + `reloadNonce`, and renders a DOM radial-gradient fallback if WebGL fails.
3. `RisesFromAshesIntro` (`z-30`, mounted when `checkRisesFromAshesEligibility()` is true): Captures wheel/keyboard/touch/HUD actions, mounts `RisesFromAshesTouchControls` on touch devices, and shows crystal discovery HUD overlays + `Pause` / `Skip Intro`.
4. `Navbar` (`z-40`) + `ChapterRail` (`xl:flex z-30`) + `AudioControl` (`z-[110]`, only mounted when `ashesIntroActive && !touchIntroDevice`) + `Fly Phoenix` relaunch button (`z-[110]`, only mounted when `!ashesIntroActive && ashesCapable`).
5. `<main id="main-content">` (`z-10`, hidden with `opacity-0 invisible pointer-events-none` during `ashesIntroActive`):
   - `HeroSection` -> `#feather-bridge-0` -> `UniverseManifestoSection` -> `#feather-bridge-1` -> `CulturalArenasSection` -> `GuestsShowcaseSection` -> `PartnersTickerSection` -> `LegacyAndVoicesSection` -> `#feather-bridge-2` -> `PhoenixRebirthSection` -> `ChairmanMessageSection` -> `ExcitedCtaSection` -> `FooterSection`.

---

## 6. Important Files & Responsibilities

- [src/App.tsx](file:///c:/Users/Shivraj/Downloads/moksha/src/App.tsx): Master lifecycle, font-readiness tracking, Lenis + 8 GSAP ScrollTrigger groups, overlay scroll locking, section assembly.
- [src/engine/PhoenixEngine.ts](file:///c:/Users/Shivraj/Downloads/moksha/src/engine/PhoenixEngine.ts): `WebGLRenderer`, optional `EffectComposer` + `UnrealBloomPass` + `OutputPass`, `RoomEnvironment` IBL, 6-point studio lighting + shaft rim light, cosmic shaders, GLB loader (`DRACOLoader` + `GLTFLoader`), particle assembly, fire effects, `RisesFromAshesWorld` runner, `GoldenFeatherTransition`, adaptive FPS quality tiering.
- [src/engine/sceneCompositions.ts](file:///c:/Users/Shivraj/Downloads/moksha/src/engine/sceneCompositions.ts): Defines `DESKTOP_COMPOSITIONS` and `computeProjectionInvariantCameraFrame()` for viewport-aspect-invariant camera & scale framing.
- [src/config/phoenixConfig.ts](file:///c:/Users/Shivraj/Downloads/moksha/src/config/phoenixConfig.ts) & [public/assets/phoenix/config.json](file:///c:/Users/Shivraj/Downloads/moksha/public/assets/phoenix/config.json): Configures active model (`mode: "gltf"`, `url: "/assets/phoenix/phoenix_v2.glb"`, `scale: 0.92`, fallback URL).
- [src/config/festivalData.ts](file:///c:/Users/Shivraj/Downloads/moksha/src/config/festivalData.ts) & [public/config/festival.json](file:///c:/Users/Shivraj/Downloads/moksha/public/config/festival.json): Runtime-hydrated festival copy, arenas, guests, placeholder sponsors/testimonials, and chairman draft.

---

## 7. Page & Section Map

| Order | ID / Scene | Component | Data Source | Status |
|---|---|---|---|---|
| Prelude | Overlay | `RisesFromAshesIntro` | `CRYSTAL_LANDMARKS`, `RisesFromAshesWorld` | Active on first visit / `Fly Phoenix` click (blocked in dev until `@fontsource` installed) |
| 1 | `#hero` / `hero` | `HeroSection` | `festival.edition` | Implemented; left 5 cols clear for 3D Phoenix on desktop (`>=1100px`) |
| Bridge 0 | `#feather-bridge-0` | `App.tsx` div | `featherBridgeIndex: 0` | Drives standalone `GoldenFeatherTransition` |
| 2 | `#universe` / `universe` | `UniverseManifestoSection` + `OdometerDigits` | `festival.dates` | Imperative `01->10` / `I->X` odometer & word-by-word gold illumination |
| Bridge 1 | `#feather-bridge-1` | `App.tsx` div | `featherBridgeIndex: 1` | Drives standalone `GoldenFeatherTransition` |
| 3 | `#arenas` / `arenas` | `CulturalArenasSection` | `CULTURAL_ARENAS` (6) | Expandable accordion rows (`hover`/`focus`/`click`) + sticky desktop index |
| 4 | `#guests` / `guests` | `GuestsShowcaseSection` | `VERIFIED_AND_ARCHIVE_GUESTS` (8) | CSS 3D stage (`perspective: 1450px`), filters, swipe, keyboard & modal monograph |
| 5 | `#partners` / `partners` | `PartnersTickerSection` | `SPONSOR_PLACEHOLDERS` (8) | Pure CSS infinite marquee (`52s`), all items flagged `isPlaceholder: true` |
| 6 | `#legacy` / `legacy` | `LegacyAndVoicesSection` | `TESTIMONIAL_PLACEHOLDERS` (6) | Category filter (`All`, `Students`, `Artists`, `Alumni`), placeholder quotes |
| Bridge 2 | `#feather-bridge-2` | `App.tsx` div | `featherBridgeIndex: 2` | Drives standalone `GoldenFeatherTransition` |
| 7 | `#rebirth` / `rebirth` | `PhoenixRebirthSection` | `phoenix-rebirth-climax` ST | Sticky progress bar (`Embers Gather` -> `Forming` -> `Reborn`) + `Replay Assembly` button |
| 8 | `#chairman` / `chairman` | `ChairmanMessageSection` | `festival.chairman` | Draft copy + typographic placeholder (`hasLocalPhoto: false`) |
| 9 | `#excited` / `excited` | `ExcitedCtaSection` | `festival`, `CULTURAL_ARENAS` | Opens modal (`Register` coming-soon notice or `Events` modal) |
| 10 | `#footer` / `footer` | `FooterSection` | `festival`, `CHAPTER_INDEX_ITEMS` | Chapters `I–VIII` links, contact `bcc.moksha@nita.ac.in`, back-to-top |

---

## 8. Phoenix System Architecture

- **Primary Model Loaded (`config.json`):** `/assets/phoenix/phoenix_v2.glb` (`4.08 MiB`, 31 nodes, 5 materials, 3 clips: `Glide`, `Fly`, `Call`).
- **Additional Repo Models:** `/assets/phoenix/phoenix.glb` (`2.01 MiB`, 57 nodes, 6 clips `Glide..Idle` + Draco/WebP) and `/assets/phoenix/phoenix-moksha-x.glb` (`4.76 MiB`, 57 nodes, 6 clips + `MKX_Imperial_Crest` / plumes / streamers). Currently `phoenix.glb` and `phoenix-moksha-x.glb` are **not** referenced by `config.json`.
- **Anatomy Overlay (`phoenixAnatomyUpgrade.ts`):** Attached automatically in `loadGltfPhoenix` whenever `isLegacyBackup || !hasBakedImperialCrest` (meaning it **is** attached onto `phoenix_v2.glb` because `phoenix_v2.glb` lacks `MKX_Imperial_Crest`).
- **Shaders & Fire:**
  - `burnDissolveShader.ts`: Patches every loaded `MeshStandardMaterial` via `onBeforeCompile` (`uDissolve`, `uDissolveMode` 0/1/2, `uAwakenGlow`, `uEntryEnergy`, `uFireIntensity`, `uWingEnergy`) while preserving opaque `depthWrite = true` (`discard` cutout).
  - `phoenixFireEffects.ts`: 3 additive GPU `Points` layers (bone-anchored flame wisps, recycled world-space spark ring buffer, localized heat shimmer).
  - `syncGltfAnimation()`: Uses non-accumulating quaternion offsets on `Head`/`Neck`/`Chest`/`Wing_Arm` bones (commented fix against Euler gimbal roll) plus `crossFadeTo(..., 0.72, true)`.

---

## 9. Separate Phoenix Animation Timelines

> **Strict Architectural Rule:** Experience A and Experience B run independent timelines and particle modes inside `PhoenixParticleAssembly` (`uFeatherMode`). Never merge them.

1. **Experience A — Homepage Prelude (`RisesFromAshesIntro` + `RisesFromAshesWorld`):**
   - Runs before `<main>` reveal (`ashesIntroActive === true`), taking exclusive control of `PhoenixEngine.startLoop()`.
   - Uses `PhoenixParticleAssembly` **Mode 2 (`uFeatherMode = 2.0`)**: ground-rubble particles spiral up onto `phoenix_v2.glb` (`assemblyProgress` 0.06->0.76) while `burnDissolveShader` reveals the mesh (`ashDissolve` 1->0), transitions `Glide -> Fly` into `FREE_FLIGHT` across ruined buildings, discovers 6 crystals (`CRYSTAL_REVEAL`), unlocks & traverses `TunnelAndPortal` (`Call` + `portalLightVeil`), and restores Hero via `stopRisesFromAshesIntro()`.
   - *Legacy Experience A (inactive):* `CinematicPhoenixIntro.tsx` (`inIntroZone`) and `CinematicFlightStage.tsx` (`inJourneyZone`, Mode 0) exist in code/engine but are unmounted in `App.tsx`.
2. **Experience B — Phoenix Returns (`#rebirth` + `GoldenFeatherTransition`):**
   - Driven by ScrollTrigger `#phoenix-rebirth-climax` (`rebirthProgress` 0->1) or the `Replay Assembly` 4.2s timer.
   - Uses `GoldenFeatherTransition.updateInFeatherToPhoenixMode(...)` + `PhoenixParticleAssembly` **Mode 1 (`uFeatherMode = 1.0`)**: curved procedural 3D feather detaches barbs tip-to-shaft (`uBarbDetach`, `uRachisDissolve`), flows particles onto the Phoenix mesh (`0.08->0.86`), dissolves the GLB in (`0.44->0.90`), and cross-fades `Call -> Fly` at `0.44`.
   - Separate `[data-feather-bridge="0|1|2"]` ScrollTriggers run the standalone 5-phase bridge feather (`unifiedParticleMode = false`) between sections.

---

## 10. Crystal System Architecture

- **Shared Loader (`src/engine/sharedCrystalAsset.ts`):** Caches `/assets/crystal.glb` (`2.76 MiB`) as an `ArrayBuffer` across callers with retry (3 attempts) and per-caller `AbortSignal`s, parsing via `GLTFLoader` + `DRACOLoader`.
- **Active 3D Shrines (`src/engine/risesFromAshes/CrystalLandmarks.ts`):**
  - Renders 6 landmarks (`CRYSTAL_LANDMARKS`: Shah Rukh Khan, A. R. Rahman, Malala Yousafzai, Angelina Jolie, Keanu Reeves, Robert Downey Jr.).
  - Extracts the single largest-volume mesh from `crystal.glb` (`6.6` units tall), shaded with `MeshPhysicalMaterial` (`transparent: true`, `opacity: 0.38 -> 0.16`, `clearcoat: 1.0`, `depthWrite: false`) + additive Fresnel rim + `PointLight` + vertical light column + GPU particles.
  - **Interaction:** Proximity during 3D flight (`discoverRadius: 14.4`, `hideRadius: 18.0`) triggers `Press E to discover` / touch `Discover` button. Discovery fades two internal `CanvasTexture` planes (`Cinzel` font: name + theme, `innerTextPivot.lookAt(cameraPos)`), lights a tunnel socket, and unlocks the portal at 6/6.
- **Unused Legacy Crystal UI (`AshboundEmberRelics.ts` + `SpatialFestivalCards.tsx`):** Implements cursor/touch-rubbing `uRevealMask` shaders (`DEMO_DATA.crystals` 6 fictional artists) and 2D polygon fallback; currently inactive (`inJourneyZone = false`).
- **Website `#guests` (`GuestsShowcaseSection.tsx`):** Pure DOM/CSS 3D museum print wall (`8` entries, no `crystal.glb`).

---

## 11. Animation & Transition System

- **Smooth Scroll:** `Lenis` (`duration` 1.04 desktop / 0.86 tablet-mobile; `smoothWheel` off on `<640px`, `syncTouch: false`) ticked by `gsap.ticker` (`lagSmoothing(0)`).
- **8 ScrollTrigger Groups (`App.tsx`):** Global progress, `#hero` exit burn-out, `[data-scene]` active scene switching, `#odometer-trigger`, `#manifesto-trigger`, `#rebirth` (`phoenix-rebirth-climax` with 3-point snap `[0, 0.5, 1]`), `[data-feather-bridge]` (3 bridges), and `[data-reveal]` entrances.
- **Resize Guard:** Ignores height-only mobile URL-bar resizes (`Math.abs(nextWidth - lastWidth) < 2`) to prevent jarring mobile ScrollTrigger refreshes.

---

## 12. Audio Implementation

- **Engine:** `soundEngine` singleton (`src/engine/SoundEngine.ts`), 100% Web Audio API procedural synthesis (`DynamicsCompressorNode` -> `masterGain`, generated 3s noise buffer, 6 continuous buses + one-shot cues for loading, crystal rub/reveal, ignition, feather phases, UI clicks).
- **Policy:** Starts muted (`enabled = false`); `AudioContext` initializes only on explicit user interaction (`AudioControl.tsx`, `Navbar.tsx`, or `RisesFromAshesIntro.tsx` pause menu). Volume persisted in `localStorage` (`moksha_x_audio_volume`, default `0.58`); auto-suspends on `document.hidden` / `pagehide`.

---

## 13. Interaction Map

- **3D Prelude (`RisesFromAshesIntro`):** Wheel/Swipe/Arrows (opening assembly progression) -> `WASD`/Arrows + `Space`/`Shift`/`C` or virtual touch joystick + Ascend/Descend (`RisesFromAshesTouchControls`) -> `E` / `Discover` button -> `Esc` / Pause -> `Checkpoint` / `Skip Intro`.
- **Main Website:** `Fly Phoenix` fixed button relaunches intro; `Navbar` Sound toggle + volume slider, chapter smooth-scroll (`Lenis.scrollTo`), full-screen Index drawer; `ChapterRail` dots; `CulturalArenasSection` expandable rows; `GuestsShowcaseSection` filter tabs, stage click, Prev/Next, swipe, keyboard arrows, monograph modal; `LegacyAndVoicesSection` category filter; `PhoenixRebirthSection` `Replay Assembly` button; `ExcitedCtaSection` Register & Events modals.

---

## 14. Design System

- **Palette (`src/index.css`):** Deep Obsidian (`#080604`), Dark Charcoal (`#15100C`), Burnt Umber (`#26140C`), Burnt Orange (`#A94312`), Phoenix Orange (`#D95C18`), Flame Orange (`#F07822`), Amber (`#F2A33A`), Molten Gold (`#FFC15A`), Antique Gold (`#A98743`), Champagne Gold (`#E8C98D`), Warm White (`#FFF0D6`).
- **Typography:** Strictly 2 primary families (`Cinzel` display/headings + `Manrope` body/UI) with `1.618` golden-ratio fluid `clamp()` scale (`10px` meta -> `110px` hero), plus `Yatra One` & `Noto Serif Devanagari` solely for the `Navbar` rotating brand wordmark.
- **Inconsistencies Observed:**
  - `CosmosStage.tsx` uses `#080706` instead of `--bg-obsidian` (`#080604`).
  - `typographyScale.ts` / `index.html` vs `src/main.tsx`: `IBM Plex Mono` mentioned in design goals is not loaded; `.font-mono-meta` uses `Manrope` with `tabular-nums`.
  - Section chapter numbering skips `04` (Edition=`01`, Manifesto=`02`, Arenas=`03`, Guests=unnumbered, Partners=`05`) and `FooterSection` only lists chapters `I–VIII` (omitting `IX` / `#excited`).

---

## 15. Asset Inventory

- `public/assets/phoenix/phoenix_v2.glb` (`4.08 MiB`, active in `config.json`)
- `public/assets/phoenix/phoenix.glb` (`2.01 MiB`, 6 clips, Draco+WebP, unused in `config.json`)
- `public/assets/phoenix/phoenix-moksha-x.glb` (`4.76 MiB`, 6 clips, unused in `config.json`)
- `public/assets/phoenix/phoenix-fallback.jpg` (`248 KiB`), `public/assets/crystal.glb` (`2.76 MiB`)
- `public/assets/guests/*.jpg` (`6` verified guest photos; `yashraj.jpg`, `chitta-maharaj.jpg`, `chairman.jpg`, `phoenix.mp4`, `frames/*.webp` referenced in configs do **not** exist on disk)
- `public/draco/*` (`draco_decoder.js`, `draco_decoder.wasm`, `draco_wasm_wrapper.js`)
- `public/assets/aistudio/*` (2 `.mp4` screen recordings, 1 `.png` — unreferenced by `src/`)

---

## 16. Responsive Implementation

- **Three Tiers (`resolveViewportTier`, `resolveScrollDeviceTier`):** `mobile` (`<768px` engine / `<640px` scroll), `tablet` (`<1100px` or `aspect < 1.12`), `desktop`.
- **3D Responsive Framing:** `computeProjectionInvariantCameraFrame` in `sceneCompositions.ts` keeps the Phoenix in identical normalized screen coordinates across portrait/landscape aspects without wing clipping.
- **Mobile Runtime Guards (`PhoenixEngine.ts`):** `antialias: false` on mobile, `RisesFromAshes` DPR capped `<= 1.25`, `UnrealBloomPass` skipped during mobile 3D intro, `isTouchPrimaryDevice` mounts `RisesFromAshesTouchControls` virtual joystick + action buttons, mobile chrome height-only resizes ignored in `App.tsx`.

---

## 17. Performance Considerations

- **Positives:** Imperative scroll updates (zero React re-renders per scroll frame), pre-allocated particle buffers, adaptive FPS quality stepping (`high -> balanced -> performance`), `RoomEnvironment` IBL pre-baked once, single `requestAnimationFrame` loop, `visibilitychange` pause.
- **Bottlenecks & Duplication Risks:**
  - `phoenix_v2.glb` (`4.08 MiB`, uncompressed glTF, 31 nodes, lacks `Peck`/`Walk`/`Idle` & `MKX_Imperial_Crest`) triggers runtime procedural `phoenixAnatomyUpgrade` mesh attachments, whereas `phoenix.glb` (`2.01 MiB` Draco+WebP, 6 clips) is smaller and richer.
  - Unmounted legacy systems (`MultidimensionalRealms`, `AshboundEmberRelics` instance shell, `GoldenFeatherTransition`, `PhoenixParticleAssembly` 20k+ points) still instantiate groups/geometries inside `PhoenixEngine` startup even when unused.
  - `EffectComposer` + `UnrealBloomPass` allocates half-res float render targets on non-software WebGL2 GPUs.
  - `scrollCalibration` (`performanceBudget.ts`) is duplicated inline inside `PhoenixEngine.ts`.

---

## 18. Existing Bugs & Incomplete Features

1. **Missing Installed Dependencies (Dev Server Blocker):** `npm run dev` throws `HTTP 500` on `/src/main.tsx` (`Failed to resolve import "@fontsource/cinzel/500.css"` / `@fontsource/manrope/*`) because `@fontsource/*` packages were added to `package.json` without `npm install` having been run locally.
2. **Stale Default Model Pointer (`config.json`):** Points to `phoenix_v2.glb` (3 clips) instead of the 6-clip `phoenix.glb` / `phoenix-moksha-x.glb`, causing `resolveTargetClipName()` references to `'Idle'`/`'Walk'`/`'Peck'` (if used) to fall back.
3. **Dead / Unwired Components & Template Leftovers:** `CinematicPhoenixIntro.tsx`, `CinematicFlightStage.tsx`, `SpatialFestivalCards.tsx`, `AshesOfRebirthSection.tsx`, `AshRevealCard.tsx`, `useInteractiveMotion.ts`, `src/App.css`, `src/assets/hero.png`, and `GuestsShowcaseSection`'s `onScrollToY` prop are unused.
4. **Placeholder Content & Missing Media:** Festival dates (`TBA`), Chairman bio & missing `chairman.jpg`, 2 missing guest photos (`yashraj.jpg`, `chitta-maharaj.jpg`), all 8 sponsors (`SPONSOR_PLACEHOLDERS`), all 6 testimonials (`TESTIMONIAL_PLACEHOLDERS`), and generic social/register URLs.
5. **Minor Logic/Copy Discrepancies:** Comment at `App.tsx:666` says `RisesFromAshesIntro` is desktop-only while `checkEligibility.ts` enables it on touch/mobile; `FooterSection` omits chapter `IX` (`#excited`).

---

## 19. Important Dependencies Between Components

- `App.tsx` <-> `PhoenixEngine.ts`: Tight coupling via `engineRef` imperative methods (`setScrollState`, `startRisesFromAshesIntro`, `stopRisesFromAshesIntro`, `triggerParticleAssemblyReplay`) and `PhoenixEngine.onLoadProgress` driving `CinematicLoader`.
- `CosmosStage.tsx` <-> `PhoenixEngine.ts` <-> `SoundEngine.ts`: Engine frame telemetry feeds `soundEngine.syncTelemetry` directly on every frame outside the 3D intro.
- `PhoenixEngine.ts` <-> `GoldenFeatherTransition.ts` <-> `PhoenixParticleAssembly`: Experience B depends on synchronized frame updates (`syncFeatherTransform`) and `uDissolveMode = 2.0` handoff; breaking `GoldenFeatherTransition` world matrix breaks `#rebirth` assembly.

---

## 20. Recommended Future Development Priorities (Interactive Phoenix Crystal-Collection Landing Experience)

1. **Unblock Local Runtime (Immediate Prerequisite):** Run `npm install` (with permission) to install `@fontsource/cinzel` & `@fontsource/manrope`, and verify `npm run dev` + full desktop/mobile browser walkthrough cleanly.
2. **Consolidate Active Phoenix GLB (`config.json`):** Switch/verify `phoenix.glb` (`2.01 MiB`, 6 clips, Draco+WebP) vs `phoenix_v2.glb` (`4.08 MiB`, 3 clips) so all 6 clips (`Glide`, `Fly`, `Call`, `Peck`, `Walk`, `Idle`) and baked anatomy work consistently across both Experience A and Experience B without breaking `GoldenFeatherTransition` or `PhoenixParticleAssembly` vertex/bone bindings.
3. **Verify & Polish Existing Experience A Crystal-Collection Flow (`RisesFromAshesWorld`):** Inspect `CrystalLandmarks.ts` crystal proximity, `E`/`Discover` visual & particle absorption feedback (currently particles swirl inward on `discoverCrystal`; add explicit crystal-to-Phoenix particle attraction stream if desired while preserving 6-shrine tunnel unlock and `TunnelAndPortal` website handoff).
4. **Keep Experience A & Experience B Strictly Isolated:** Leave `PhoenixRebirthSection` + `GoldenFeatherTransition` (`Mode 1`) and `RisesFromAshesWorld` (`Mode 2`) completely independent.
5. **Clean Up Dead Code & Placeholder Data:** Remove unused template files (`App.css`, unmounted legacy stages once confirmed unneeded), fix chapter numbering (`01–09` / Footer link `IX`), and hydrate real MOKSHA X dates, sponsors, chairman portrait, and registration links.
