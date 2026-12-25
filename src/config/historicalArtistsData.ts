export interface PortraitTreatment {
  exposure: number
  contrast: number
  saturate: number
  focusX: number
  focusY: number
  zoom: number
}

export interface HistoricalArtist {
  id: string
  name: string
  year: number
  editionLabel: string
  role: string
  imageUrl: string | null
  hasLocalPhoto: boolean
  monogram: string
  note: string
  portraitTreatment?: PortraitTreatment
  imageProvenance?: {
    source: string
    sourceUrl?: string
    licenseStatus: string
    accessedAt: string
  }
}

/**
 * Confirmed historical performers from the official "ARTISTS VISITED" archive.
 * These are strictly past MOKSHA visitors and must NEVER be presented as
 * confirmed performers for the upcoming MOKSHA X edition.
 */
export const HISTORICAL_ARTISTS: HistoricalArtist[] = [
  {
    id: 'vishal-dadlani',
    name: 'Vishal Dadlani',
    year: 2012,
    editionLabel: 'Moksha 2012',
    role: 'Singer & Composer',
    imageUrl: '/assets/guests/vishal-dadlani.jpg',
    hasLocalPhoto: true,
    monogram: 'VD',
    note: 'Historical guest appearance at Moksha 2012.',
    portraitTreatment: { exposure: 0.9, contrast: 1.06, saturate: 0.96, focusX: 48, focusY: 14, zoom: 1.06 },
    imageProvenance: {
      source: 'Organiser / user-supplied press portrait',
      licenseStatus: 'Preview editorial asset — confirm permission before commercial launch',
      accessedAt: '2026-12-22',
    },
  },
  {
    id: 'monali-thakur',
    name: 'Monali Thakur',
    year: 2016,
    editionLabel: 'Moksha 2016',
    role: 'Playback Singer',
    imageUrl: '/assets/guests/monali-thakur.jpg',
    hasLocalPhoto: true,
    monogram: 'MT',
    note: 'Historical guest appearance at Moksha 2016.',
    portraitTreatment: { exposure: 0.72, contrast: 1.12, saturate: 0.9, focusX: 49, focusY: 10, zoom: 1.42 },
    imageProvenance: {
      source: 'Organiser / user-supplied press portrait',
      licenseStatus: 'Preview editorial asset — confirm permission before commercial launch',
      accessedAt: '2026-12-22',
    },
  },
  {
    id: 'sona-mohapatra',
    name: 'Sona Mohapatra',
    year: 2017,
    editionLabel: 'Moksha 2017',
    role: 'Singer & Producer',
    imageUrl: '/assets/guests/sona-mohapatra.jpg',
    hasLocalPhoto: true,
    monogram: 'SM',
    note: 'Historical guest appearance at Moksha 2017.',
    portraitTreatment: { exposure: 0.94, contrast: 1.04, saturate: 0.98, focusX: 50, focusY: 18, zoom: 1.0 },
    imageProvenance: {
      source: 'Organiser / user-supplied press portrait',
      licenseStatus: 'Preview editorial asset — confirm permission before commercial launch',
      accessedAt: '2026-12-22',
    },
  },
  {
    id: 'jubin-nautiyal',
    name: 'Jubin Nautiyal',
    year: 2018,
    editionLabel: 'Moksha 2018',
    role: 'Playback Singer',
    imageUrl: '/assets/guests/jubin-nautiyal.jpg',
    hasLocalPhoto: true,
    monogram: 'JN',
    note: 'Historical guest appearance at Moksha 2018.',
    portraitTreatment: { exposure: 0.84, contrast: 1.08, saturate: 0.92, focusX: 44, focusY: 12, zoom: 1.08 },
    imageProvenance: {
      source: 'Organiser / user-supplied press portrait',
      licenseStatus: 'Preview editorial asset — confirm permission before commercial launch',
      accessedAt: '2026-12-22',
    },
  },
  {
    id: 'neeraj-shridhar',
    name: 'Neeraj Shridhar',
    year: 2018,
    editionLabel: 'Moksha 2018',
    role: 'Vocalist & Performer',
    imageUrl: '/assets/guests/neeraj-shridhar.jpg',
    hasLocalPhoto: true,
    monogram: 'NS',
    note: 'Historical guest appearance at Moksha 2018.',
    portraitTreatment: { exposure: 0.92, contrast: 1.06, saturate: 0.96, focusX: 46, focusY: 12, zoom: 1.12 },
    imageProvenance: {
      source: 'Organiser / user-supplied press portrait',
      licenseStatus: 'Preview editorial asset — confirm permission before commercial launch',
      accessedAt: '2026-12-22',
    },
  },
  {
    id: 'nikhil-dsouza',
    name: "Nikhil D'Souza",
    year: 2019,
    editionLabel: 'Moksha 2019',
    role: 'Singer-Songwriter',
    imageUrl: '/assets/guests/nikhil-dsouza.jpg',
    hasLocalPhoto: true,
    monogram: 'ND',
    note: 'Historical guest appearance at Moksha 2019.',
    portraitTreatment: { exposure: 0.88, contrast: 1.06, saturate: 0.96, focusX: 52, focusY: 20, zoom: 1.0 },
    imageProvenance: {
      source: 'Organiser / user-supplied press portrait',
      licenseStatus: 'Preview editorial asset — confirm permission before commercial launch',
      accessedAt: '2026-12-22',
    },
  },
  {
    id: 'madhur-virli',
    name: 'Madhur Virli',
    year: 2025,
    editionLabel: 'Moksha 2025',
    role: 'Stand-up Comedian',
    imageUrl: '/assets/guests/madhur-virli.jpg',
    hasLocalPhoto: true,
    monogram: 'MV',
    note: 'Historical guest appearance at Moksha 2025.',
    portraitTreatment: { exposure: 0.96, contrast: 1.04, saturate: 0.98, focusX: 50, focusY: 18, zoom: 1.0 },
    imageProvenance: {
      source: 'Organiser / user-supplied press portrait',
      licenseStatus: 'Preview editorial asset — confirm permission before commercial launch',
      accessedAt: '2026-12-22',
    },
  },
  {
    id: 'onedge',
    name: 'OnEdge',
    year: 2025,
    editionLabel: 'Moksha 2025',
    role: 'Live Music Act',
    imageUrl: null,
    hasLocalPhoto: false,
    monogram: 'OE',
    note: 'Historical guest appearance at Moksha 2025. Typographic archive emblem displayed until verified stage photography is supplied.',
  },
  {
    id: 'yashraj',
    name: 'Yashraj',
    year: 2025,
    editionLabel: 'Moksha 2025',
    role: 'Rapper & Songwriter',
    imageUrl: '/assets/guests/yashraj.webp',
    hasLocalPhoto: true,
    monogram: 'YR',
    note: 'Historical guest appearance at Moksha 2025.',
    portraitTreatment: { exposure: 0.82, contrast: 0.96, saturate: 1.0, focusX: 58, focusY: 14, zoom: 1.08 },
    imageProvenance: {
      source: 'Represent Management official artist roster',
      sourceUrl: 'https://representmgmt.in/assets/yashraj.webp',
      licenseStatus: 'Preview press asset — confirm permission before commercial launch',
      accessedAt: '2026-12-22',
    },
  },
]
