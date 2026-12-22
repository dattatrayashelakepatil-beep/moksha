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
  },
  {
    id: 'monali-thakur',
    name: 'Monali Thakur',
    year: 2016,
    editionLabel: 'Moksha 2016',
    role: 'Playback Singer',
    imageUrl: null,
    hasLocalPhoto: false,
    monogram: 'MT',
    note: 'Historical guest appearance at Moksha 2016. Portrait pending archive upload.',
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
  },
  {
    id: 'jubin-nautiyal',
    name: 'Jubin Nautiyal',
    year: 2018,
    editionLabel: 'Moksha 2018',
    role: 'Playback Singer',
    imageUrl: null,
    hasLocalPhoto: false,
    monogram: 'JN',
    note: 'Historical guest appearance at Moksha 2018. Portrait pending archive upload.',
  },
  {
    id: 'neeraj-shridhar',
    name: 'Neeraj Shridhar',
    year: 2018,
    editionLabel: 'Moksha 2018',
    role: 'Vocalist & Performer',
    imageUrl: null,
    hasLocalPhoto: false,
    monogram: 'NS',
    note: 'Historical guest appearance at Moksha 2018. Portrait pending archive upload.',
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
  },
  {
    id: 'madhur-virli',
    name: 'Madhur Virli',
    year: 2025,
    editionLabel: 'Moksha 2025',
    role: 'Stand-up Comedian',
    imageUrl: null,
    hasLocalPhoto: false,
    monogram: 'MV',
    note: 'Historical guest appearance at Moksha 2025. Portrait pending archive upload.',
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
    note: 'Historical guest appearance at Moksha 2025. Portrait pending archive upload.',
  },
  {
    id: 'yashraj',
    name: 'Yashraj',
    year: 2025,
    editionLabel: 'Moksha 2025',
    role: 'Rapper & Songwriter',
    imageUrl: null,
    hasLocalPhoto: false,
    monogram: 'YR',
    note: 'Historical guest appearance at Moksha 2025. Portrait pending archive upload.',
  },
]
