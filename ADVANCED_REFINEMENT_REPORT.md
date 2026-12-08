# MOKSHA X — Advanced Refinement Report

Status: implementation complete for the agreed scope, with festival-content items
still pending real data. Branch `master`, four commits after the pre-refinement
checkpoint (`4376ba9`).

```
9f498e0 Phase D: ember-lit ashes grade, sealed-gate art direction, legible chairman letter
5e9df0c Phase C: keep three.js off the critical path, compress phoenix GLB, exclude unreferenced media
d3d2243 Phase B: mobile docks, single-source arenas, shared registration dialog, gentle blur resume
4376ba9 Checkpoint: second refinement pass before advanced art direction
```

---

## 1. Verified results

Everything in this section was executed or measured in this workspace.

### Build and tests

| Check | Result |
| --- | --- |
| Production build | Passes, 0.4–0.9 s |
| Test suite | **53 / 53 passing**, 4 suites, 0 failures |
| Test command | `node --import jiti/register --test "src/**/*.test.ts"` |
| Type check | Covered by the production build (no TS errors) |

### Loading and assets

| Item | Before | After |
| --- | --- | --- |
| Critical-path JS | 893.44 kB raw / 268.87 kB gzip | **530.01 kB raw / 167.93 kB gzip** |
| …reduction | — | −363.43 kB raw / −100.94 kB gzip (−40.7% / −37.5%) |
| Deferred engine | in the initial chunk graph | `three` 687.27 kB (172.38 gzip) + `CosmosStage` 367.95 kB (103.12 gzip), fetched after the shell |
| Phoenix model | 4,275,368 B, uncompressed PNGs | **504,400 B** (−88.2%), WebP textures + Draco, Glide animation intact |
| Deploy payload | ~19.2 MB | **5.51 MB**; 13.73 MB of unreferenced media moved out of `public/` |
| HTML preloads | index + vendor + motion + **three** | index + vendor + motion only |

Verified in-browser: the shell paints without the engine chunk, then `three` and
`CosmosStage` load in parallel (≈97 ms after navigation in the sandbox);
`phoenix_v2.glb` renders with its feathers, textures and animation. Draco and
WebP extensions are correctly declared in the optimised GLB.

Original models and recordings are preserved under `assets/_originals/`
(outside `public/`, therefore not shipped) with a README.

### Interaction and responsive QA

| Check | Result |
| --- | --- |
| Shared registration dialog | Opens from header/hero/arenas/CTA; `z-130` above nav (`z-40`); focus lands on close; Tab stays trapped; Escape and backdrop close; focus returns to the trigger; body scroll locks and restores |
| Dialog fit | Fits at 360×800, 768×900, 1024×800 and 1440×900 without clipping; panel scrolls if needed |
| Horizontal overflow | None at 360, 390, 768, 1024 or 1440 (`scrollWidth ≤ innerWidth` in every run) |
| Arenas mobile | Desktop dossier hidden below `lg`; accordion is the single source; "Passes & Entry" sits outside the trigger (no nested buttons or duplicate summaries) |
| Fly Phoenix dock | Mobile safe-area bottom dock; hidden with `aria-hidden`, `pointer-events-none` and `visibility:hidden` over Arenas, Guests, Chairman and CTA; returns at the hero |
| Blur behaviour | Brief tab switches no longer raise the pause card; only absences over ~15 s do (simulated via visibility events) |
| Index drawer | Opens with scroll lock, focus inside, Escape closes and restores focus to the Index button |
| Intro disclaimer | Text box no longer collides with the audio control at 390 px; reserved horizontal padding applied |
| Reduced motion | `prefers-reduced-motion: reduce` detected; page renders; engine quality budget scales down (covered by tests) |

### Art direction checked live

- Hero phoenix after compression: same silhouette, wing structure and warm
  palette; no visible texture break-up.
- Ashes intro: ash terrain graded to warm charcoal, locked gate reads as cooled
  ember glass with a soft corona instead of a flat black disc.
- Chairman chapter: letter legible over the live phoenix; the scrim is feathered
  at its edges rather than cutting a rectangular band.
- Rebirth: title opacity floor raised from 0.40 to 0.62 so the heading remains
  readable while the particle assembly forms (final readability to be signed
  off visually).

---

## 2. What changed, by area

### Mobile and interaction
- `RegistrationModal.tsx` — one accessible registration surface for the whole
  site, honest TBA state, contact link, focus trap/restore, labelled dialog.
- `App.tsx` — modal ownership, scroll-lock coordination, dock visibility
  observer, lazy `CosmosStage` behind `Suspense`.
- `Navbar.tsx` — Register opens the shared dialog when the configured URL is
  still a placeholder; real URLs still open externally.
- `CulturalArenasSection.tsx` — mobile layout reduced to the accordion; entry
  action added inside the expanded row.
- `ExcitedCtaSection.tsx` — registration delegated to the shared dialog; the
  arenas modal remains, raised to `z-130` with a backdrop.
- `RisesFromAshesIntro.tsx` — disclaimer typography and reserved side padding;
  no overlap with sound controls.
- `RisesFromAshesWorld.ts` — short tab switches auto-resume; pauses only after
  a long absence.

### Loading and assets
- `App.tsx`, `PhoenixEngine.ts`, `webglSupport.ts`, `checkEligibility.ts` — the
  WebGL capability probe no longer imports the engine, which is what allowed
  three.js to leave the critical path.
- `public/assets/phoenix/phoenix_v2.glb` — WebP (q92 base, lossless normal) +
  Draco; 4.28 MB → 504 KB.
- `assets/_originals/` — source GLBs, intermediate passes and screen recordings
  excluded from the deploy.
- `vite.config.ts` — explicit `vendor` chunk for React/Lucide, normalized IDs.

### Art direction
- `RuinedCityEnvironment.ts` — surveyed ash terrain tinted and roughened into
  the ember-night palette.
- `TunnelAndPortal.ts` — locked seal rebuilt as cooled ember glass with fine
  fissures and a restrained additive corona.
- `ChairmanMessageSection.tsx` — feather-edged radial scrim behind the letter.
- `PhoenixRebirthSection.tsx` — title opacity floor raised from 0.40 to 0.62.
- `index.css` — meta text minimum raised from 10.4 px to 11 px.

---

## 3. Estimated / not independently measured

These are engineering estimates, not verified numbers:

- **Perceived load improvement** from removing ~1.05 MB of engine JS from the
  first paint. Real gains depend on network and device.
- **Texture fidelity** after WebP q92: visually checked on the hero; no
  side-by-side pixel diff was produced.
- **GPU memory** of the phoenix textures remains ~8.4 MB (1024 base + 512
  normal/ORM/emissive); WebP reduces transfer, not VRAM. KTX2 would be the next
  step if VRAM matters.
- **Art-direction quality** needs a designer's sign-off; the changes are
  conservative and reversible.

### FPS

No credible FPS number could be captured here: the test browser runs software
WebGL in a non-foreground tab, where `requestAnimationFrame` is throttled
(measured ~5 fps, not representative). Measure on target hardware with the
production build:

```
npm run build && npm run preview
# Chrome DevTools → Performance → record 10 s on the hero and during flight
```

The expected gain is scheduling (editorial shell first) rather than a higher
steady-state frame rate; the engine's quality tiers are unchanged.

---

## 4. Remaining issues and honest gaps

1. **Registration is still a TBA dialog.** No endpoint, pass catalogue or
   opening date exists, so no fake form was added.
2. **Duplicate Draco decoders in `dist`.** Three's `DRACOLoader` references its
   bundled decoder copies at build time even though `setDecoderPath('/draco/')`
   overrides them at runtime. They are never fetched by the app, but they add
   ~1.2 MB to the deploy folder. Removing them needs a custom decoder loader;
   deferred to avoid risk.
3. **Legacy-browser fallback.** The optimised phoenix requires WebP + Draco
   support. All current evergreen browsers qualify; the JPEG poster remains the
   fallback surface for unsupported GPUs.
4. **Crystal sanctuary geometry was not rebuilt.** The existing pedestal,
   kintsugi and reveal system were reviewed and left intact to avoid regressing
   the interaction; only the surrounding gate/terrain were re-graded.
5. **Chairman scrim** is a local fix; if the phoenix camera changes drastically,
   re-check the contrast at 360 px.
6. **iOS Safari** safe-area and dock behaviour should be confirmed on a physical
   device; only desktop-emulated widths were available here.
7. **Lint** (`oxlint`) remains blocked by Windows Application Control in this
   environment.

---

## 5. Required festival information

The site intentionally shows TBA / placeholder content until these are supplied:

- [ ] Exact festival dates, gate times and day-wise schedule
- [ ] Pass categories, prices, opening date and the real registration URL
- [ ] Official arena/venue names and campus access rules
- [ ] Confirmed lineup and performance schedule (Pro-Nite and competitions)
- [ ] Sponsor roster, logos and usage permissions
- [ ] Chairman's name, designation, approved portrait and final message
- [ ] Official social handles and press/contact addresses
- [ ] Ticketing terms, refund policy, accessibility and accommodation notes

---

## 6. Key files

| File | Change |
| --- | --- |
| `src/components/RegistrationModal.tsx` | New shared dialog |
| `src/App.tsx` | Modal state, lazy stage, dock observer, safe-area layout |
| `src/components/Navbar.tsx` | Register action routing |
| `src/components/CulturalArenasSection.tsx` | Single-source mobile arenas |
| `src/components/ExcitedCtaSection.tsx` | Shared registration, retained arenas modal |
| `src/components/RisesFromAshesIntro.tsx` | Disclaimer/sound overlap fix |
| `src/components/ChairmanMessageSection.tsx` | Legibility scrim |
| `src/components/PhoenixRebirthSection.tsx` | Title contrast floor |
| `src/engine/risesFromAshes/RisesFromAshesWorld.ts` | Long-absence-only pause |
| `src/engine/risesFromAshes/RuinedCityEnvironment.ts` | Ash terrain grade |
| `src/engine/risesFromAshes/TunnelAndPortal.ts` | Locked-gate art direction |
| `src/engine/webglSupport.ts` | New lightweight WebGL probe |
| `src/engine/PhoenixEngine.ts`, `checkEligibility.ts` | Probe import moved off the engine |
| `src/index.css` | Mobile meta type floor |
| `vite.config.ts` | Vendor chunking |
| `public/assets/phoenix/phoenix_v2.glb` | Optimised phoenix |
| `assets/_originals/*` | Preserved originals, not shipped |

---

## 7. Reproduce the checks

```bash
npm run build
node --import jiti/register --test "src/**/*.test.ts"
npm run preview

# verify the lazy split
Select-String -Path dist/index.html -Pattern "modulepreload"
# verify payload
Get-ChildItem dist -Recurse -File | Measure-Object Length -Sum
```

Browser checks used a production preview at 360, 390, 768, 1024, 1280 and
1440 px, with keyboard-only dialog/drawer passes and reduced-motion emulation.
