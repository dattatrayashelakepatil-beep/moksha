export interface GuestProfile {
  id: string
  name: string
  profession: string
  edition: string
  eventAssociation: string
  description: string
  verifiedStatus: 'verified' | 'archive-verify' | 'placeholder'
  imageUrl?: string
  /** Set to true once the corresponding portrait file exists in /public/assets/guests/ */
  hasLocalPhoto?: boolean
  accentHue: string
  monogram: string
}

export interface CulturalArenaItem {
  id: string
  index: string
  title: string
  tag: string
  summary: string
}

export interface SponsorItem {
  id: string
  name: string
  tier: string
  accentColor: string
  logoUrl?: string
  isPlaceholder: boolean
}

export interface TestimonialItem {
  id: string
  category: 'STUDENT VOICES' | 'ARTIST VOICES' | 'ALUMNI VOICES'
  quote: string
  author: string
  role: string
  editionTag: string
  isPlaceholder: boolean
}

export interface FestivalConfigData {
  edition: {
    roman: string
    number: number
    title: string
    subtitle: string
    tagline: string
  }
  dates: {
    isConfirmed: boolean
    dayDisplay: string
    monthDisplay: string
    yearTarget: string
    yearPrevious: string
    note: string
  }
  links: {
    registerUrl: string
    eventsUrl: string
    officialWebsite: string
    instagram: string
    youtube: string
    facebook: string
    contactEmail: string
  }
  chairman: {
    isPlaceholder: boolean
    name: string
    designation: string
    photoUrl: string
    /** Set to true once the official portrait file is placed at photoUrl */
    hasLocalPhoto?: boolean
    draftMessage: string[]
    signatureText: string
  }
}

export const DEFAULT_FESTIVAL_DATA: FestivalConfigData = {
  edition: {
    roman: 'X',
    number: 10,
    title: 'MOKSHA X',
    subtitle: 'THE 10TH EDITION',
    tagline: 'A DECADE OF CULTURE. A NEW ERA RISES.',
  },
  dates: {
    isConfirmed: false,
    dayDisplay: 'TBA',
    monthDisplay: '2026',
    yearTarget: '2026',
    yearPrevious: '2025',
    note: 'Official schedule to be announced by Gymkhana & Board of Cultural Committee, NIT Agartala.',
  },
  links: {
    registerUrl: '#register-coming-soon',
    eventsUrl: '#arenas',
    officialWebsite: 'https://www.nita.ac.in',
    instagram: 'https://www.instagram.com/',
    youtube: 'https://www.youtube.com/',
    facebook: 'https://www.facebook.com/',
    contactEmail: 'bcc.moksha@nita.ac.in',
  },
  chairman: {
    isPlaceholder: true,
    name: 'Chairman, Board of Cultural Committee',
    designation: 'Board of Cultural Committee · NIT Agartala',
    photoUrl: '/assets/chairman/chairman.jpg',
    hasLocalPhoto: false,
    draftMessage: [
      'As NIT Agartala enters the tenth edition of Moksha, we honour a decade of music, stagecraft, and student-led artistry.',
      "What began on our campus has grown into one of Northeast India's most cherished cultural gatherings — uniting artists, alumni, and students beneath one sky.",
      'Draft message pending official approval by the Chairman, BCC.',
    ],
    signatureText: 'Chairman, BCC · NIT Agartala',
  },
}

export async function loadFestivalConfig(): Promise<FestivalConfigData> {
  try {
    const res = await fetch('/config/festival.json', { cache: 'no-store' })
    if (!res.ok) return DEFAULT_FESTIVAL_DATA
    const json = (await res.json()) as Partial<FestivalConfigData>
    return {
      edition: { ...DEFAULT_FESTIVAL_DATA.edition, ...(json.edition || {}) },
      dates: { ...DEFAULT_FESTIVAL_DATA.dates, ...(json.dates || {}) },
      links: { ...DEFAULT_FESTIVAL_DATA.links, ...(json.links || {}) },
      chairman: { ...DEFAULT_FESTIVAL_DATA.chairman, ...(json.chairman || {}) },
    }
  } catch {
    return DEFAULT_FESTIVAL_DATA
  }
}

export const CULTURAL_ARENAS: CulturalArenaItem[] = [
  {
    id: 'pronite',
    index: '01',
    title: 'Pro-Nite Concerts',
    tag: 'Main Stage',
    summary: 'Open-air headline nights beneath the NIT Agartala sky.',
  },
  {
    id: 'elegancia',
    index: '02',
    title: 'Elegancia',
    tag: 'Fashion & Couture',
    summary: 'Conceptual styling, choreography, and theatrical runway couture.',
  },
  {
    id: 'bands',
    index: '03',
    title: 'Battle of Bands',
    tag: 'Live Music',
    summary: 'Original ensembles, indie sets, and acoustic sessions.',
  },
  {
    id: 'nrityanjali',
    index: '04',
    title: 'Nrityanjali & Street Dance',
    tag: 'Classical & Hip-Hop',
    summary: 'Classical recitals, street battles, and crew choreography.',
  },
  {
    id: 'dramatics',
    index: '05',
    title: 'Nukkad & Dramatics',
    tag: 'Theatre',
    summary: 'Street theatre circles and stage productions by student ensembles.',
  },
  {
    id: 'literary',
    index: '06',
    title: 'Literary & Fine Arts',
    tag: 'Debate · Poetry · Art',
    summary: 'Parliamentary debate, spoken word, and live visual arts.',
  },
]

export const VERIFIED_AND_ARCHIVE_GUESTS: GuestProfile[] = [
  {
    id: 'yashraj',
    name: 'Yashraj',
    profession: 'Rapper & Songwriter',
    edition: 'MOKSHA IX · 2025',
    eventAssociation: 'Headline Concert',
    description: 'Headlined Moksha IX at NIT Agartala with a live hip-hop main-stage performance.',
    verifiedStatus: 'verified',
    imageUrl: '/assets/guests/yashraj.jpg',
    hasLocalPhoto: false,
    accentHue: 'from-[#181719]/50 via-[#111113]/20 to-transparent',
    monogram: 'YR',
  },
  {
    id: 'nikhil-dsouza',
    name: "Nikhil D'Souza",
    profession: 'Playback Singer',
    edition: 'MOKSHA VI · 2019',
    eventAssociation: 'Pro-Nite Concert',
    description: 'Performed acoustic hits and crowd anthems under the NIT Agartala night sky.',
    verifiedStatus: 'verified',
    imageUrl: '/assets/guests/nikhil-dsouza.jpg',
    hasLocalPhoto: true,
    accentHue: 'from-[#181719]/40 via-[#111113]/15 to-transparent',
    monogram: 'ND',
  },
  {
    id: 'vishal-dadlani',
    name: 'Vishal Dadlani',
    profession: 'Singer & Composer',
    edition: 'ARCHIVE · PRE-2015',
    eventAssociation: 'Cultural Stage (Edition Pending)',
    description: 'Featured in NIT Agartala festival archives (Moksha / Aayam era). Edition details pending verification.',
    verifiedStatus: 'archive-verify',
    imageUrl: '/assets/guests/vishal-dadlani.jpg',
    hasLocalPhoto: true,
    accentHue: 'from-[#181719]/40 via-[#111113]/15 to-transparent',
    monogram: 'VD',
  },
  {
    id: 'sona-mohapatra',
    name: 'Sona Mohapatra',
    profession: 'Singer & Producer',
    edition: 'ARCHIVE · PRE-2015',
    eventAssociation: 'Cultural Stage (Edition Pending)',
    description: 'Acclaimed vocalist recorded in NIT Agartala cultural archives. Edition attribution pending verification.',
    verifiedStatus: 'archive-verify',
    imageUrl: '/assets/guests/sona-mohapatra.jpg',
    hasLocalPhoto: true,
    accentHue: 'from-[#181719]/40 via-[#111113]/15 to-transparent',
    monogram: 'SM',
  },
  {
    id: 'chetan-bhagat',
    name: 'Chetan Bhagat',
    profession: 'Author & Speaker',
    edition: 'ARCHIVE · PRE-2015',
    eventAssociation: 'Keynote Session (Edition Pending)',
    description: 'Recorded in NIT Agartala archives as a keynote speaker.',
    verifiedStatus: 'archive-verify',
    imageUrl: '/assets/guests/chetan-bhagat.jpg',
    hasLocalPhoto: true,
    accentHue: 'from-[#181719]/40 via-[#111113]/15 to-transparent',
    monogram: 'CB',
  },
  {
    id: 'kumar-vishwas',
    name: 'Dr. Kumar Vishwas',
    profession: 'Poet & Orator',
    edition: 'ARCHIVE · PRE-2015',
    eventAssociation: 'Kavi Sammelan (Edition Pending)',
    description: 'Featured in NIT Agartala archives for verse and spoken-word performances.',
    verifiedStatus: 'archive-verify',
    imageUrl: '/assets/guests/kumar-vishwas.jpg',
    hasLocalPhoto: true,
    accentHue: 'from-[#181719]/40 via-[#111113]/15 to-transparent',
    monogram: 'KV',
  },
  {
    id: 'gautam-biswas',
    name: 'Prof. Gautam Biswas',
    profession: 'Former Director, IIT Guwahati',
    edition: 'DISTINGUISHED GUEST',
    eventAssociation: 'Institute Ceremony Archive',
    description: 'Honoured by NIT Agartala (Honoris Causa) and featured in institute archives.',
    verifiedStatus: 'archive-verify',
    imageUrl: '/assets/guests/gautam-biswas.jpg',
    hasLocalPhoto: true,
    accentHue: 'from-[#181719]/40 via-[#111113]/15 to-transparent',
    monogram: 'GB',
  },
  {
    id: 'chitta-maharaj',
    name: 'Padma Shri Chitta Maharaj Ji',
    profession: 'Spiritual Leader',
    edition: 'ARCHIVE · EDITION PENDING',
    eventAssociation: 'Archive Record',
    description: 'Archive record awaiting official photograph and Moksha edition attribution.',
    verifiedStatus: 'placeholder',
    imageUrl: '/assets/guests/chitta-maharaj.jpg',
    hasLocalPhoto: false,
    accentHue: 'from-[#181719]/50 via-[#111113]/20 to-transparent',
    monogram: 'CM',
  },
]

export const SPONSOR_PLACEHOLDERS: SponsorItem[] = [
  { id: 'sp-1', name: 'TITLE PARTNER', tier: 'Title Sponsor', accentColor: '#F36B2B', isPlaceholder: true },
  { id: 'sp-2', name: 'CO-POWERED BY', tier: 'Associate Partner', accentColor: '#FF8247', isPlaceholder: true },
  { id: 'sp-3', name: 'YOUTH CULTURE PARTNER', tier: 'Cultural Partner', accentColor: '#F36B2B', isPlaceholder: true },
  { id: 'sp-4', name: 'STAGE & SOUND PARTNER', tier: 'Production Partner', accentColor: '#FFA16B', isPlaceholder: true },
  { id: 'sp-5', name: 'OFFICIAL MEDIA PARTNER', tier: 'Media Partner', accentColor: '#F36B2B', isPlaceholder: true },
  { id: 'sp-6', name: 'HOSPITALITY PARTNER', tier: 'Stay & Travel', accentColor: '#FF8247', isPlaceholder: true },
  { id: 'sp-7', name: 'ENERGY & BEVERAGE', tier: 'Refreshment Partner', accentColor: '#F36B2B', isPlaceholder: true },
  { id: 'sp-8', name: 'MERCHANDISE PARTNER', tier: 'Apparel Partner', accentColor: '#FFA16B', isPlaceholder: true },
]

export const TESTIMONIAL_PLACEHOLDERS: TestimonialItem[] = [
  {
    id: 'tv-s1',
    category: 'STUDENT VOICES',
    quote:
      'When five thousand voices sing together beneath the NIT Agartala sky, Moksha feels less like a festival and more like home.',
    author: 'Student Voice',
    role: 'NIT Agartala',
    editionTag: 'Sample Quote',
    isPlaceholder: true,
  },
  {
    id: 'tv-s2',
    category: 'STUDENT VOICES',
    quote:
      'From late-night rehearsals to Elegancia and Pro-Nite, every hour of Moksha outlives our four years on campus.',
    author: 'Cultural Coordinator',
    role: 'Board of Cultural Committee',
    editionTag: 'Sample Quote',
    isPlaceholder: true,
  },
  {
    id: 'tv-a1',
    category: 'ARTIST VOICES',
    quote:
      'There is an unmatched warmth in Agartala — the moment you step onstage, the crowd carries every note into the night.',
    author: 'Guest Performer',
    role: 'Concert Artist',
    editionTag: 'Sample Quote',
    isPlaceholder: true,
  },
  {
    id: 'tv-a2',
    category: 'ARTIST VOICES',
    quote:
      'Student-run hospitality with festival-grade stagecraft — one of the most electric campus nights on tour.',
    author: 'Stage Headliner',
    role: 'Live Band',
    editionTag: 'Sample Quote',
    isPlaceholder: true,
  },
  {
    id: 'tv-al1',
    category: 'ALUMNI VOICES',
    quote:
      'Years after graduating, it is still the golden glow of Moksha nights that brings us back to campus.',
    author: 'NIT Agartala Alumnus',
    role: 'Alumni Archive',
    editionTag: 'Sample Quote',
    isPlaceholder: true,
  },
  {
    id: 'tv-al2',
    category: 'ALUMNI VOICES',
    quote:
      'Watching Moksha reach its tenth edition feels like seeing a torch we lit in college burn brighter than ever.',
    author: 'Former Gymkhana Member',
    role: 'NIT Agartala',
    editionTag: 'Sample Quote',
    isPlaceholder: true,
  },
]
