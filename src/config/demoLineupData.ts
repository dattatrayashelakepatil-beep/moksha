/**
 * MOKSHA X — Central Prototype Lineup Data (DEMO_DATA)
 *
 * Single source of truth for the 6 fictional demonstration performers featured inside
 * the 3D floating obsidian crystals during the Phoenix flight journey.
 *
 * IMPORTANT:
 * - These are entirely fictional demonstration identities for the prototype.
 * - Replace this single object when the official confirmed MOKSHA X lineup and dates
 *   are published by Gymkhana & Board of Cultural Committee, NIT Agartala.
 * - Uses DAY 01 / DAY 02 / DAY 03 only (no invented calendar dates, no fake portraits).
 */

export interface CrystalGeometryVariation {
  /** Number of vertical prism faces (5..7) for subtle variety within one crystal family */
  sides: number
  /** World-space total height of the tall vertical prism */
  worldHeight: number
  /** World-space horizontal width (radiusX) of the prism */
  worldRadiusX: number
  /** World-space thickness (radiusZ) of the prism */
  worldRadiusZ: number
  /** Top beveled pyramidal apex asymmetry [offsetX, offsetZ, crownHeightRatio] */
  crownApexOffset: [number, number, number]
  /** Subtle oblique cut on the lower faceted base */
  baseTilt: number
  /** Outer geodesic wireframe cage scale multiplier relative to half-height */
  cageRadiusMultiplier: number
  /** Outer geodesic cage vertical stretch (1.0 = spherical, 1.06 = tall ovoid) */
  cageStretchY: number
  /** Slow rotational velocity [rx, ry, rz] of the outer golden geometric cage */
  cageSpin: [number, number, number]
  /** Gentle crystal axial tilt [rx, ry, rz] in radians */
  crystalTilt: [number, number, number]
  /** Index selecting unique internal golden vein & bevel silhouette pattern (0..5) */
  veinVariant: number
}

export interface DemoCrystalPerformer {
  id: string
  crystalCode: string
  artist: string
  schedule: 'DAY 01' | 'DAY 02' | 'DAY 03'
  category: string
  description: string
  /** Spatial placement along the Phoenix flight spline */
  focusT: number
  side: 'left' | 'right'
  lateralDist: number
  yOffset: number
  zAhead: number
  variation: CrystalGeometryVariation
}

export const DEMO_DATA = {
  isPrototypeLineup: true,
  disclaimer: 'Prototype Demonstration Lineup · Official Moksha X Schedule TBA',
  crystals: [
    {
      id: 'crystal-01-astra-vale',
      crystalCode: 'CRYSTAL 01',
      artist: 'ASTRA VALE',
      schedule: 'DAY 01',
      category: 'LIVE MUSIC',
      description: 'Opening night headline performance.',
      focusT: 0.45,
      side: 'right',
      lateralDist: 3.65,
      yOffset: 0.42,
      zAhead: 4.1,
      variation: {
        sides: 6,
        worldHeight: 3.55,
        worldRadiusX: 0.88,
        worldRadiusZ: 0.66,
        crownApexOffset: [-0.08, 0.05, 0.24],
        baseTilt: 0.14,
        cageRadiusMultiplier: 1.48,
        cageStretchY: 1.02,
        cageSpin: [0.05, 0.16, 0.03],
        crystalTilt: [0.04, -0.22, -0.04],
        veinVariant: 0,
      },
    },
    {
      id: 'crystal-02-nyra-sol',
      crystalCode: 'CRYSTAL 02',
      artist: 'NYRA SOL',
      schedule: 'DAY 01',
      category: 'LIVE PERFORMANCE',
      description: 'A special evening performance.',
      focusT: 0.51,
      side: 'left',
      lateralDist: 3.55,
      yOffset: -0.28,
      zAhead: 3.9,
      variation: {
        sides: 5,
        worldHeight: 3.35,
        worldRadiusX: 0.84,
        worldRadiusZ: 0.64,
        crownApexOffset: [0.11, -0.04, 0.22],
        baseTilt: -0.16,
        cageRadiusMultiplier: 1.54,
        cageStretchY: 1.05,
        cageSpin: [-0.04, -0.14, 0.04],
        crystalTilt: [-0.05, 0.25, 0.05],
        veinVariant: 1,
      },
    },
    {
      id: 'crystal-03-kairo-venn',
      crystalCode: 'CRYSTAL 03',
      artist: 'KAIRO VENN',
      schedule: 'DAY 02',
      category: 'ELECTRONIC MUSIC',
      description: 'Featured festival performance.',
      focusT: 0.57,
      side: 'right',
      lateralDist: 3.8,
      yOffset: 0.78,
      zAhead: 4.3,
      variation: {
        sides: 7,
        worldHeight: 3.72,
        worldRadiusX: 0.86,
        worldRadiusZ: 0.68,
        crownApexOffset: [-0.05, -0.07, 0.26],
        baseTilt: 0.18,
        cageRadiusMultiplier: 1.44,
        cageStretchY: 0.99,
        cageSpin: [0.06, 0.18, -0.03],
        crystalTilt: [0.06, -0.28, -0.03],
        veinVariant: 2,
      },
    },
    {
      id: 'crystal-04-orin-ashfall',
      crystalCode: 'CRYSTAL 04',
      artist: 'ORIN ASHFALL',
      schedule: 'DAY 02',
      category: 'LIVE MUSIC',
      description: 'Special guest appearance.',
      focusT: 0.63,
      side: 'left',
      lateralDist: 3.7,
      yOffset: -0.36,
      zAhead: 4.0,
      variation: {
        sides: 6,
        worldHeight: 3.48,
        worldRadiusX: 0.91,
        worldRadiusZ: 0.65,
        crownApexOffset: [0.09, 0.06, 0.23],
        baseTilt: -0.13,
        cageRadiusMultiplier: 1.5,
        cageStretchY: 1.04,
        cageSpin: [-0.05, 0.15, -0.04],
        crystalTilt: [-0.04, 0.22, 0.04],
        veinVariant: 3,
      },
    },
    {
      id: 'crystal-05-velvet-comets',
      crystalCode: 'CRYSTAL 05',
      artist: 'THE VELVET COMETS',
      schedule: 'DAY 03',
      category: 'BAND PERFORMANCE',
      description: 'Closing night musical performance.',
      focusT: 0.69,
      side: 'right',
      lateralDist: 3.6,
      yOffset: 0.62,
      zAhead: 4.15,
      variation: {
        sides: 5,
        worldHeight: 3.65,
        worldRadiusX: 0.9,
        worldRadiusZ: 0.7,
        crownApexOffset: [-0.1, 0.04, 0.25],
        baseTilt: 0.15,
        cageRadiusMultiplier: 1.46,
        cageStretchY: 1.01,
        cageSpin: [0.04, -0.17, 0.05],
        crystalTilt: [0.05, -0.24, -0.05],
        veinVariant: 4,
      },
    },
    {
      id: 'crystal-06-lyra-nox',
      crystalCode: 'CRYSTAL 06',
      artist: 'LYRA NOX',
      schedule: 'DAY 03',
      category: 'SPECIAL PERFORMANCE',
      description: 'Featured closing event.',
      focusT: 0.75,
      side: 'left',
      lateralDist: 3.55,
      yOffset: 0.22,
      zAhead: 3.95,
      variation: {
        sides: 7,
        worldHeight: 3.42,
        worldRadiusX: 0.85,
        worldRadiusZ: 0.63,
        crownApexOffset: [0.07, -0.06, 0.24],
        baseTilt: -0.17,
        cageRadiusMultiplier: 1.52,
        cageStretchY: 1.03,
        cageSpin: [-0.06, 0.16, 0.03],
        crystalTilt: [-0.05, 0.26, 0.04],
        veinVariant: 5,
      },
    },
  ] as readonly DemoCrystalPerformer[],
} as const
