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
    imageProvenance: {
      source: 'Represent Management official artist roster',
      sourceUrl: 'https://representmgmt.in/assets/yashraj.webp',
      licenseStatus: 'Preview press asset — confirm permission before commercial launch',
      accessedAt: '2026-12-22',
    },
  },
]
