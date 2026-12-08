import { VERIFIED_AND_ARCHIVE_GUESTS, type GuestProfile } from './festivalData'

export type LegacyEditionFilter = 'all' | 'verified' | 'pre-2015' | 'honours'

export interface LegacyEditionFilterOption {
  id: LegacyEditionFilter
  label: string
}

export const LEGACY_EDITION_FILTERS: readonly LegacyEditionFilterOption[] = [
  { id: 'all', label: 'All Archive' },
  { id: 'verified', label: 'Verified Editions' },
  { id: 'pre-2015', label: 'Pre-2015 Archive' },
  { id: 'honours', label: 'Institute Honours' },
] as const

export type ArchivePrintAspect = 'tall' | 'classic' | 'square'

export interface LegacyArchiveEntry {
  profile: GuestProfile
  catalogCode: string
  editionTitle: string
  yearDisplay: string
  categoryLabel: string
  editionGroup: Exclude<LegacyEditionFilter, 'all'>
  isVerified: boolean
  statusLabel: 'Verified' | 'Archive Record'
  hasAuthenticPhoto: boolean
  /** Calibrated object-position focal point so faces are framed naturally without cropping heads/eyes */
  focalPoint: string
  /** Natural photographic print proportion variant */
  aspectVariant: ArchivePrintAspect
  /** CSS aspect-ratio matching the authentic source photo so images are never stretched */
  aspectRatioCss: string
  /** Per-photo warm museum colour grading harmonizing lighting & backgrounds into obsidian/amber */
  imageFilter: string
  /** Subtle warm tint glaze over bright/cool studio backdrops (e.g. white or cyan backdrops) */
  warmGlazeOpacity: number
}

interface CurationProfile {
  editionTitle: string
  yearDisplay: string
  editionGroup: Exclude<LegacyEditionFilter, 'all'>
  focalPoint: string
  aspectVariant: ArchivePrintAspect
  aspectRatioCss: string
  imageFilter: string
  warmGlazeOpacity: number
}

const CURATION_BY_ID: Record<string, CurationProfile> = {
  yashraj: {
    editionTitle: 'MOKSHA IX',
    yearDisplay: '2025',
    editionGroup: 'verified',
    focalPoint: '50% 22%',
    aspectVariant: 'classic',
    aspectRatioCss: '4 / 5',
    imageFilter: 'contrast(1.04) saturate(0.92)',
    warmGlazeOpacity: 0.08,
  },
  'nikhil-dsouza': {
    editionTitle: 'MOKSHA VI',
    yearDisplay: '2019',
    editionGroup: 'verified',
    focalPoint: '50% 24%',
    aspectVariant: 'square',
    aspectRatioCss: '10 / 11',
    imageFilter: 'sepia(0.14) contrast(1.07) saturate(0.92) brightness(0.96)',
    warmGlazeOpacity: 0.1,
  },
  'vishal-dadlani': {
    editionTitle: 'NIT Agartala Archive',
    yearDisplay: 'Pre-2015',
    editionGroup: 'pre-2015',
    focalPoint: '50% 20%',
    aspectVariant: 'square',
    aspectRatioCss: '10 / 11',
    // Warm tungsten shift softens the cool cyan press backdrop into cohesive amber-charcoal tones
    imageFilter: 'sepia(0.32) hue-rotate(-14deg) contrast(1.08) saturate(0.76) brightness(0.92)',
    warmGlazeOpacity: 0.24,
  },
  'sona-mohapatra': {
    editionTitle: 'NIT Agartala Archive',
    yearDisplay: 'Pre-2015',
    editionGroup: 'pre-2015',
    focalPoint: '50% 16%',
    aspectVariant: 'tall',
    aspectRatioCss: '3 / 4',
    imageFilter: 'sepia(0.14) contrast(1.05) saturate(0.9) brightness(0.95)',
    warmGlazeOpacity: 0.12,
  },
  'chetan-bhagat': {
    editionTitle: 'NIT Agartala Archive',
    yearDisplay: 'Pre-2015',
    editionGroup: 'pre-2015',
    focalPoint: '58% 16%',
    aspectVariant: 'classic',
    aspectRatioCss: '9 / 10',
    imageFilter: 'sepia(0.18) contrast(1.06) saturate(0.86) brightness(0.94)',
    warmGlazeOpacity: 0.16,
  },
  'kumar-vishwas': {
    editionTitle: 'NIT Agartala Archive',
    yearDisplay: 'Pre-2015',
    editionGroup: 'pre-2015',
    focalPoint: '48% 20%',
    aspectVariant: 'classic',
    aspectRatioCss: '9 / 10',
    imageFilter: 'sepia(0.16) contrast(1.06) saturate(0.88) brightness(0.95)',
    warmGlazeOpacity: 0.12,
  },
  'gautam-biswas': {
    editionTitle: 'Distinguished Guest',
    yearDisplay: 'Institute Archive',
    editionGroup: 'honours',
    focalPoint: '50% 20%',
    aspectVariant: 'square',
    aspectRatioCss: '10 / 11',
    // Archival warm parchment toning prevents stark white studio background from glaring on obsidian
    imageFilter: 'sepia(0.24) contrast(1.06) saturate(0.72) brightness(0.88)',
    warmGlazeOpacity: 0.22,
  },
  'chitta-maharaj': {
    editionTitle: 'Archive Collection',
    yearDisplay: 'Edition Pending',
    editionGroup: 'honours',
    focalPoint: '50% 24%',
    aspectVariant: 'classic',
    aspectRatioCss: '4 / 5',
    imageFilter: 'contrast(1.04) saturate(0.9)',
    warmGlazeOpacity: 0.08,
  },
}

/** Default initial featured performer: Nikhil D'Souza (Verified Moksha VI headliner with authentic portrait) */
export const DEFAULT_FEATURED_GUEST_ID = 'nikhil-dsouza'

export function buildLegacyArchiveEntries(
  guests: readonly GuestProfile[] = VERIFIED_AND_ARCHIVE_GUESTS
): LegacyArchiveEntry[] {
  return guests.map((profile, index) => {
    const curation = CURATION_BY_ID[profile.id] ?? {
      editionTitle: profile.edition,
      yearDisplay: 'Archive',
      editionGroup: profile.verifiedStatus === 'verified' ? 'verified' : 'pre-2015',
      focalPoint: '50% 20%',
      aspectVariant: 'classic',
      aspectRatioCss: '4 / 5',
      imageFilter: 'sepia(0.14) contrast(1.05) saturate(0.9) brightness(0.95)',
      warmGlazeOpacity: 0.12,
    }

    const isVerified = profile.verifiedStatus === 'verified'
    const hasAuthenticPhoto = Boolean(
      profile.imageUrl && (profile.hasLocalPhoto || profile.imageUrl.startsWith('http'))
    )

    return {
      profile,
      catalogCode: `ARC-${String(index + 1).padStart(2, '0')}`,
      editionTitle: curation.editionTitle,
      yearDisplay: curation.yearDisplay,
      categoryLabel: profile.profession,
      editionGroup: curation.editionGroup,
      isVerified,
      statusLabel: isVerified ? 'Verified' : 'Archive Record',
      hasAuthenticPhoto,
      focalPoint: curation.focalPoint,
      aspectVariant: curation.aspectVariant,
      aspectRatioCss: curation.aspectRatioCss,
      imageFilter: curation.imageFilter,
      warmGlazeOpacity: curation.warmGlazeOpacity,
    }
  })
}

export function filterArchiveEntries(
  entries: readonly LegacyArchiveEntry[],
  filter: LegacyEditionFilter
): LegacyArchiveEntry[] {
  if (filter === 'all') return [...entries]
  return entries.filter((entry) => entry.editionGroup === filter)
}

export function resolveSelectedIndex(
  entries: readonly LegacyArchiveEntry[],
  selectedId: string
): number {
  if (entries.length === 0) return 0
  const found = entries.findIndex((entry) => entry.profile.id === selectedId)
  if (found >= 0) return found
  const defaultIdx = entries.findIndex((entry) => entry.profile.id === DEFAULT_FEATURED_GUEST_ID)
  return defaultIdx >= 0 ? defaultIdx : 0
}

export function stepArchiveIndex(currentIndex: number, total: number, delta: -1 | 1): number {
  if (total <= 0) return 0
  return (currentIndex + delta + total) % total
}

export interface ExhibitionSlotTransform {
  /** Signed circular offset from the selected featured portrait (0 = center featured) */
  offset: number
  /** Whether this portrait is mounted visibly on the 3D exhibition wall */
  visible: boolean
  /** Horizontal offset in px from stage center */
  xPx: number
  /** Vertical offset in px from stage center (creates intentional museum wall rhythm) */
  yPx: number
  /** Physical 3D Z depth in px (positive = foreground centerpiece, negative = recessed wall) */
  zPx: number
  /** Controlled inward gallery angle in deg (static when settled, never continuously spinning) */
  rotateYDeg: number
  /** Subtle perspective tilt in deg */
  rotateXDeg: number
  /** Print scale relative to centerpiece */
  scale: number
  /** Gallery luminance / visual prominence */
  opacity: number
  /** Z-stacking order */
  zIndex: number
  /** Ambient lighting brightness multiplier (center = 1, recessed = quieter) */
  brightness: number
}

export type ExhibitionViewportMode = 'desktop' | 'tablet' | 'mobile'

export function resolveExhibitionViewportMode(stageWidth: number): ExhibitionViewportMode {
  if (stageWidth >= 960) return 'desktop'
  if (stageWidth >= 560) return 'tablet'
  return 'mobile'
}

/**
 * Computes deterministic, non-overlapping circular offset in [-floor(N/2) .. +floor(N/2)]
 * so clicking any surrounding portrait brings it smoothly to center (offset 0) while
 * reorganizing surrounding exhibition prints symmetrically around it.
 */
export function computeCircularOffset(index: number, activeIndex: number, total: number): number {
  if (total <= 1) return 0
  let diff = index - activeIndex
  const half = total / 2
  if (diff > half) diff -= total
  if (diff <= -half) diff += total
  return diff
}

/**
 * Curated 3D exhibition wall layout.
 * - Offset 0: Prominent Featured Legacy centerpiece elevated forward in Z-space.
 * - Offsets ±1: Flanking inner exhibition prints stepped back in depth with slight asymmetric height.
 * - Offsets ±2: Deeper peripheral prints completing the physical gallery wall on wide desktops.
 * - Offsets ±3+: Gracefully recessed behind the gallery plane (accessible via archive strip & Prev/Next).
 */
export function computeArchiveSlotTransform(
  index: number,
  activeIndex: number,
  total: number,
  stageWidth: number
): ExhibitionSlotTransform {
  const offset = computeCircularOffset(index, activeIndex, total)
  const mode = resolveExhibitionViewportMode(stageWidth)

  if (offset === 0) {
    return {
      offset: 0,
      visible: true,
      xPx: 0,
      yPx: 0,
      zPx: 68,
      rotateYDeg: 0,
      rotateXDeg: 0,
      scale: 1,
      opacity: 1,
      zIndex: 50,
      brightness: 1,
    }
  }

  const sign = offset > 0 ? 1 : -1
  const abs = Math.abs(offset)

  if (mode === 'desktop') {
    const spread1 = Math.min(312, Math.max(235, stageWidth * 0.255))
    const spread2 = Math.min(545, Math.max(415, stageWidth * 0.44))

    if (abs === 1) {
      // Intentional museum salon asymmetry: left neighbor hangs slightly higher, right slightly lower
      return {
        offset,
        visible: true,
        xPx: Math.round(sign * spread1),
        yPx: sign < 0 ? -24 : 22,
        zPx: -48,
        rotateYDeg: -sign * 10,
        rotateXDeg: sign < 0 ? 1.5 : -1,
        scale: 0.72,
        opacity: 0.88,
        zIndex: 35,
        brightness: 0.76,
      }
    }

    if (abs === 2) {
      return {
        offset,
        visible: true,
        xPx: Math.round(sign * spread2),
        yPx: sign < 0 ? 28 : -26,
        zPx: -136,
        rotateYDeg: -sign * 16,
        rotateXDeg: sign < 0 ? -1.5 : 1.5,
        scale: 0.54,
        opacity: 0.62,
        zIndex: 20,
        brightness: 0.62,
      }
    }

    return {
      offset,
      visible: false,
      xPx: Math.round(sign * (spread2 + 95)),
      yPx: sign < 0 ? -10 : 12,
      zPx: -220,
      rotateYDeg: -sign * 20,
      rotateXDeg: 0,
      scale: 0.42,
      opacity: 0,
      zIndex: 5,
      brightness: 0.5,
    }
  }

  if (mode === 'tablet') {
    const spread1 = Math.min(255, Math.max(185, stageWidth * 0.34))
    if (abs === 1) {
      return {
        offset,
        visible: true,
        xPx: Math.round(sign * spread1),
        yPx: sign < 0 ? -16 : 16,
        zPx: -64,
        rotateYDeg: -sign * 11,
        rotateXDeg: 0,
        scale: 0.68,
        opacity: 0.8,
        zIndex: 30,
        brightness: 0.72,
      }
    }

    return {
      offset,
      visible: false,
      xPx: Math.round(sign * (spread1 + 90)),
      yPx: 0,
      zPx: -180,
      rotateYDeg: -sign * 16,
      rotateXDeg: 0,
      scale: 0.46,
      opacity: 0,
      zIndex: 5,
      brightness: 0.55,
    }
  }

  // Mobile: clear prominent center print with subtle peeking depth neighbors
  const spreadMobile = Math.min(182, Math.max(136, stageWidth * 0.43))
  if (abs === 1) {
    return {
      offset,
      visible: true,
      xPx: Math.round(sign * spreadMobile),
      yPx: sign < 0 ? -8 : 10,
      zPx: -72,
      rotateYDeg: -sign * 12,
      rotateXDeg: 0,
      scale: 0.66,
      opacity: 0.52,
      zIndex: 25,
      brightness: 0.64,
    }
  }

  return {
    offset,
    visible: false,
    xPx: Math.round(sign * (spreadMobile + 70)),
    yPx: 0,
    zPx: -160,
    rotateYDeg: -sign * 16,
    rotateXDeg: 0,
    scale: 0.48,
    opacity: 0,
    zIndex: 5,
    brightness: 0.5,
  }
}
