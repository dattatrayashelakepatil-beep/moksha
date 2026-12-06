import type { ScrollTrigger } from 'gsap/ScrollTrigger'

export type ScrollDeviceTier = 'desktop' | 'tablet' | 'mobile'

export interface SnapTuning {
  /** Minimum & maximum snap settle duration in seconds */
  duration: { min: number; max: number }
  /** Pause after scroll stops before settling smoothly into target */
  delay: number
  /** GSAP easing curve for natural continuation of momentum */
  ease: string
  /**
   * Fraction past a stage before directional snapping commits to the next stage.
   * Higher on mobile so snapping never fights casual thumb adjustments.
   */
  commitThreshold: number
  /** Velocity (px/s) above which directional commit becomes more responsive */
  velocityAssistPxPerSec: number
  /** Maximum distance from a snap point within which mobile will gently magnetize (1.0 = always snap) */
  snapZoneRadius: number
}

export interface IntroStageLabel {
  id:
    | 'cosmic-origin'
    | 'particle-formation'
    | 'phoenix-assembled'
    | 'phoenix-awakening'
    | 'camera-approach'
    | 'entering-phoenix'
    | 'website-reveal'
  progress: number
  caption: string
}

/**
 * 7 canonical progression points for the Cinematic Phoenix Introduction.
 * Every label aligns precisely with PhoenixEngine's 3D particle assembly,
 * awakening glow, camera dolly, portal aperture, and Hero reveal curves.
 */
export const INTRO_STAGE_LABELS: readonly IntroStageLabel[] = [
  { id: 'cosmic-origin', progress: 0.0, caption: 'Initial Cosmic Environment' },
  { id: 'particle-formation', progress: 0.24, caption: 'Particle Formation' },
  { id: 'phoenix-assembled', progress: 0.42, caption: 'Phoenix Fully Assembled' },
  { id: 'phoenix-awakening', progress: 0.56, caption: 'Phoenix Awakening' },
  { id: 'camera-approach', progress: 0.72, caption: 'Camera Approach' },
  { id: 'entering-phoenix', progress: 0.85, caption: 'Entering the Phoenix' },
  { id: 'website-reveal', progress: 1.0, caption: 'Main Website Reveal' },
] as const

/**
 * Percentage of the pinned Guests Showcase scroll range mapped to guest 0..(N-1).
 * The remaining tail (0.90 -> 1.00) provides a final-actor hold so the last guest
 * stays completely centered and readable before the pinned showcase releases.
 */
export const GUESTS_ACTIVE_ARC_SPAN = 0.9

/**
 * Responsive GSAP matchMedia queries matching our verified device matrix:
 * - Desktop: 1366x768, 1440x900, 1600x900, 1920x1080
 * - Tablet:  768x1024, 820x1180, 1024x768
 * - Mobile:  360x800, 375x812, 390x844, 414x896, 430x932
 */
export const SCROLL_MEDIA_QUERIES = {
  desktop: '(min-width: 1200px) and (prefers-reduced-motion: no-preference)',
  tablet: '(min-width: 640px) and (max-width: 1199.98px) and (prefers-reduced-motion: no-preference)',
  mobile: '(max-width: 639.98px) and (prefers-reduced-motion: no-preference)',
  reducedMotion: '(prefers-reduced-motion: reduce)',
} as const

// Shared programmatic scroll guard so clicking Skip Intro, Navbar links, or Guest dots
// never triggers a competing ScrollTrigger snap mid-navigation.
let programmaticScrollUntilMs = 0

export function markProgrammaticScroll(durationMs = 1200): void {
  if (typeof performance === 'undefined') return
  programmaticScrollUntilMs = Math.max(
    programmaticScrollUntilMs,
    performance.now() + Math.max(250, durationMs)
  )
}

export function isProgrammaticScrollActive(): boolean {
  if (typeof performance === 'undefined') return false
  return performance.now() < programmaticScrollUntilMs
}

export function resolveScrollDeviceTier(viewportWidth: number): ScrollDeviceTier {
  if (viewportWidth >= 1200) return 'desktop'
  if (viewportWidth >= 640) return 'tablet'
  return 'mobile'
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val))
}

export interface IntroScrollConfig {
  tier: ScrollDeviceTier
  scrollDistancePx: number
  scrub: number
  snap: SnapTuning
}

/**
 * Dynamically calculates Phoenix Intro scroll distance & snap tuning from actual
 * viewport dimensions and section height so scrolling feels consistent across
 * 1366x768 laptops, 1920x1080 desktops, tablets, and mobile phones.
 */
export function computeIntroScrollConfig(
  viewportWidth: number,
  viewportHeight: number,
  sectionHeight?: number
): IntroScrollConfig {
  const tier = resolveScrollDeviceTier(viewportWidth)
  const vh = Math.max(sectionHeight || viewportHeight, 520)
  const stageCount = INTRO_STAGE_LABELS.length - 1 // 6 intervals across 7 landmarks

  if (tier === 'desktop') {
    // ~0.525 viewport heights per cinematic stage (~3.15vh total across all 7 landmarks)
    // 1366x768 -> ~2420px | 1440x900 -> ~2835px | 1920x1080 -> ~3400px
    const perStagePx = clamp(vh * 0.525, 390, 570)
    return {
      tier,
      scrollDistancePx: Math.round(perStagePx * stageCount),
      scrub: 0.58,
      snap: {
        duration: { min: 0.34, max: 0.72 },
        delay: 0.14,
        ease: 'power2.out',
        commitThreshold: 0.24,
        velocityAssistPxPerSec: 420,
        snapZoneRadius: 1.0,
      },
    }
  }

  if (tier === 'tablet') {
    // Shorter, comfortable tablet pin distance scaled to portrait vs landscape height
    // 1024x768 -> ~1960px | 768x1024 -> ~2550px | 820x1180 -> ~2700px
    const aspectScale = viewportWidth > viewportHeight ? 0.425 : 0.41
    const perStagePx = clamp(vh * aspectScale, 320, 450)
    return {
      tier,
      scrollDistancePx: Math.round(perStagePx * stageCount),
      scrub: 0.5,
      snap: {
        duration: { min: 0.32, max: 0.64 },
        delay: 0.18,
        ease: 'power2.out',
        commitThreshold: 0.28,
        velocityAssistPxPerSec: 480,
        snapZoneRadius: 1.0,
      },
    }
  }

  // Mobile: shorter, thumb-friendly progression (~2.02vh total, ~1560-1920px)
  // Higher delay & gentler commit threshold so snapping never fights natural touch scrolling
  const perStagePx = clamp(vh * 0.338, 258, 320)
  return {
    tier,
    scrollDistancePx: Math.round(perStagePx * stageCount),
    scrub: 0.42,
    snap: {
      duration: { min: 0.28, max: 0.56 },
      delay: 0.24,
      ease: 'power2.out',
      commitThreshold: 0.34,
      velocityAssistPxPerSec: 540,
      snapZoneRadius: 0.46,
    },
  }
}

export interface GuestsScrollConfig {
  tier: ScrollDeviceTier
  scrollDistancePx: number
  scrub: number
  snapPoints: number[]
  activeArcSpan: number
  snap: SnapTuning
}

/**
 * Dynamically calculates Guests Semicircular Carousel scroll distance & snap targets
 * directly from the actual guest count, card width, and viewport dimensions.
 * Guarantees every guest has a centered focal stop and the final guest remains fully
 * visible during the release dwell before unpinning.
 */
export function computeGuestsScrollConfig(
  guestCount: number,
  viewportWidth: number,
  viewportHeight: number,
  cardWidth: number
): GuestsScrollConfig {
  const tier = resolveScrollDeviceTier(viewportWidth)
  const vh = Math.max(viewportHeight, 520)
  const steps = Math.max(1, guestCount - 1)
  const activeArcSpan = guestCount > 1 ? GUESTS_ACTIVE_ARC_SPAN : 1.0

  // Build dynamic snap points: one exact focal stop per guest across [0 .. activeArcSpan]
  const snapPoints: number[] = []
  for (let i = 0; i < guestCount; i++) {
    snapPoints.push(guestCount > 1 ? Number(((i / steps) * activeArcSpan).toFixed(5)) : 0)
  }

  if (tier === 'desktop') {
    const perGuestPx = clamp(vh * 0.35 + cardWidth * 0.16, 320, 440)
    const dwellPx = Math.round(perGuestPx * 0.62)
    return {
      tier,
      scrollDistancePx: Math.round(steps * perGuestPx + dwellPx),
      scrub: 0.48,
      snapPoints,
      activeArcSpan,
      snap: {
        duration: { min: 0.28, max: 0.58 },
        delay: 0.11,
        ease: 'power2.out',
        commitThreshold: 0.22,
        velocityAssistPxPerSec: 360,
        snapZoneRadius: 1.0,
      },
    }
  }

  if (tier === 'tablet') {
    const perGuestPx = clamp(vh * 0.275 + cardWidth * 0.12, 240, 330)
    const dwellPx = Math.round(perGuestPx * 0.56)
    return {
      tier,
      scrollDistancePx: Math.round(steps * perGuestPx + dwellPx),
      scrub: 0.42,
      snapPoints,
      activeArcSpan,
      snap: {
        duration: { min: 0.26, max: 0.54 },
        delay: 0.16,
        ease: 'power2.out',
        commitThreshold: 0.26,
        velocityAssistPxPerSec: 440,
        snapZoneRadius: 1.0,
      },
    }
  }

  // Mobile: concise per-guest drag distance so visitors effortlessly inspect every guest
  const perGuestPx = clamp(vh * 0.225 + cardWidth * 0.1, 186, 244)
  const dwellPx = Math.round(perGuestPx * 0.52)
  return {
    tier,
    scrollDistancePx: Math.round(steps * perGuestPx + dwellPx),
    scrub: 0.36,
    snapPoints,
    activeArcSpan,
    snap: {
      duration: { min: 0.24, max: 0.48 },
      delay: 0.22,
      ease: 'power2.out',
      commitThreshold: 0.31,
      velocityAssistPxPerSec: 520,
      snapZoneRadius: 1.0,
    },
  }
}

export interface RebirthScrollConfig {
  tier: ScrollDeviceTier
  scrub: number
  snapPoints: number[]
  snap: SnapTuning
}

/**
 * Calibrated 3-phase progression for the Phoenix Rebirth climax section (#rebirth):
 * 0.00 (Ember Constellation) -> 0.50 (Silhouette Lock) -> 1.00 (The Phoenix Returns).
 */
export function computeRebirthScrollConfig(viewportWidth: number): RebirthScrollConfig {
  const tier = resolveScrollDeviceTier(viewportWidth)
  return {
    tier,
    scrub: tier === 'mobile' ? 0.4 : 0.55,
    snapPoints: [0, 0.5, 1],
    snap:
      tier === 'desktop'
        ? {
            duration: { min: 0.32, max: 0.65 },
            delay: 0.16,
            ease: 'power2.out',
            commitThreshold: 0.28,
            velocityAssistPxPerSec: 450,
            snapZoneRadius: 0.34,
          }
        : {
            duration: { min: 0.28, max: 0.55 },
            delay: 0.22,
            ease: 'power2.out',
            commitThreshold: 0.34,
            velocityAssistPxPerSec: 520,
            snapZoneRadius: 0.28,
          },
  }
}

/**
 * Intelligent directional, velocity-aware, single-stage-safe snap resolver.
 *
 * Guarantees:
 * - Never jumps across multiple stages beyond where the visitor scrolled.
 * - Uses scroll direction + scroll velocity to settle naturally forward or backward.
 * - Respects programmatic navigation guards (Skip Intro, Prev/Next, Navbar links).
 * - Optionally preserves a final-item release tail (for Guests Showcase) so visitors
 *   scrolling past the final actor exit smoothly into the next section.
 */
export function resolveDirectionalSnapTarget(
  value: number,
  points: readonly number[],
  tuning: SnapTuning,
  direction: number,
  velocityPxPerSec: number,
  options?: {
    /** If true and value is past the last point near 1.0 moving forward, allow clean exit to 1.0 */
    allowTailRelease?: boolean
    tailReleaseThreshold?: number
  }
): number {
  if (points.length === 0) return value
  if (isProgrammaticScrollActive()) return value

  const v = clamp(value, 0, 1)
  const first = points[0]
  const last = points[points.length - 1]

  if (v <= first) return first

  // Handle final-actor dwell tail (e.g. 0.90 -> 1.00 in Guests Showcase):
  // Stopping inside the dwell holds the final guest centered; scrolling cleanly past it releases forward.
  if (v >= last) {
    if (options?.allowTailRelease) {
      const releaseAt = options.tailReleaseThreshold ?? 0.968
      if (direction >= 0 && v >= releaseAt) {
        return 1.0
      }
      return last
    }
    return last
  }

  // Locate the enclosing interval [points[lo], points[hi]]
  let loIdx = 0
  for (let i = 0; i < points.length - 1; i++) {
    if (v >= points[i] && v <= points[i + 1]) {
      loIdx = i
      break
    }
  }

  const lower = points[loIdx]
  const upper = points[loIdx + 1]
  const span = Math.max(upper - lower, 0.0001)
  const fracInInterval = (v - lower) / span

  // Velocity slightly lowers the commit threshold so brisk deliberate swipes feel effortless,
  // while still strictly capping to the adjacent stage (never skipping multiple stages!)
  const absVel = Math.abs(velocityPxPerSec)
  const velBoost = clamp(absVel / Math.max(tuning.velocityAssistPxPerSec, 1), 0, 1) * 0.1
  const effectiveCommit = clamp(tuning.commitThreshold - velBoost, 0.14, 0.45)

  let chosen: number
  if (direction > 0) {
    chosen = fracInInterval >= effectiveCommit ? upper : lower
  } else if (direction < 0) {
    chosen = 1 - fracInInterval >= effectiveCommit ? lower : upper
  } else {
    chosen = fracInInterval >= 0.5 ? upper : lower
  }

  // Optional snap-zone radius (e.g. mobile intro or subtle rebirth) so mid-range micro-pauses
  // don't aggressively yank the viewport when outside the magnetic attraction band.
  if (tuning.snapZoneRadius < 0.99) {
    const distNorm = Math.abs(chosen - v) / span
    if (distNorm > tuning.snapZoneRadius) {
      return v
    }
  }

  return chosen
}

/**
 * Helper to create a GSAP ScrollTrigger `snap` config object powered by
 * `resolveDirectionalSnapTarget`.
 */
export function createScrollTriggerSnapConfig(
  getPoints: () => readonly number[],
  tuning: SnapTuning,
  options?: {
    allowTailRelease?: boolean
    tailReleaseThreshold?: number
  }
): ScrollTrigger.SnapVars {
  return {
    snapTo: (value: number, st?: ScrollTrigger) => {
      const points = getPoints()
      return resolveDirectionalSnapTarget(
        value,
        points,
        tuning,
        st?.direction || 0,
        st?.getVelocity ? st.getVelocity() : 0,
        options
      )
    },
    duration: tuning.duration,
    delay: tuning.delay,
    ease: tuning.ease,
    directional: false,
    inertia: false,
  }
}
