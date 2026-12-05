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
      'As NIT Agartala steps into the landmark tenth edition of Moksha, we celebrate ten extraordinary chapters of artistic courage, nocturnal melodies, and the vibrant spirit of our campus.',
      "What began as a student-led cultural dream has grown into one of Northeast India's most cherished stages — uniting artists, thinkers, alumni, and dreamers beneath a single sky.",
      'This draft message is prepared for official review and approval by the Chairman, Board of Cultural Committee, NIT Agartala.',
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
    title: 'Pro-Nite & Headliner Concerts',
    tag: 'Main Stage · Star Nights',
    summary:
      'Open-air concert nights bringing live vocalists, bands, and thousands of voices beneath the NIT Agartala sky.',
  },
  {
    id: 'elegancia',
    index: '02',
    title: 'Elegancia · Fashion Showcase',
    tag: 'Runway & Theme Couture',
    summary:
      'The signature runway spectacle celebrating conceptual styling, choreography, lighting, and theatrical couture.',
  },
  {
    id: 'bands',
    index: '03',
    title: 'Battle of Bands & Acoustic Soul',
    tag: 'Music & Live Percussion',
    summary:
      'Original ensembles, indie sets, rock riffs, and unplugged vocal sessions echoing across the campus grounds.',
  },
  {
    id: 'nrityanjali',
    index: '04',
    title: 'Nrityanjali & Street Dance',
    tag: 'Classical · Hip-Hop · Crew',
    summary:
      'From classical grace to high-energy street battles and synchronized crew showcases across every rhythm.',
  },
  {
    id: 'dramatics',
    index: '05',
    title: 'Nukkad & Stage Dramatics',
    tag: 'Theatre & Storytelling',
    summary:
      'Street theatre circles and proscenium productions built on fearless student writing and ensemble performance.',
  },
  {
    id: 'literary',
    index: '06',
    title: 'Literary & Fine Arts Arena',
    tag: 'Debate · Poetry · Canvas',
    summary:
      'Spoken word, parliamentary discourse, live sketching, and visual installations shaping the intellectual heart of Moksha.',
  },
]

export const VERIFIED_AND_ARCHIVE_GUESTS: GuestProfile[] = [
  {
    id: 'yashraj',
    name: 'Yashraj',
    profession: 'Rapper, Singer & Songwriter',
    edition: 'MOKSHA IX · 2025',
    eventAssociation: 'Headline Star Night Concert',
    description:
      'Headlined the 9th edition of Moksha at NIT Agartala, igniting the main stage with an electrifying hip-hop and live concert performance.',
    verifiedStatus: 'verified',
    imageUrl: '/assets/guests/yashraj.jpg',
    hasLocalPhoto: false,
    accentHue: 'from-amber-500/30 via-orange-600/20 to-transparent',
    monogram: 'YR',
  },
  {
    id: 'nikhil-dsouza',
    name: "Nikhil D'Souza",
    profession: 'Playback Singer & Acoustic Artist',
    edition: 'MOKSHA VI · 2019',
    eventAssociation: 'Pro-Nite Live Concert',
    description:
      'Captivated thousands under the NIT Agartala night sky during Moksha VI with iconic acoustic hits and soulful crowd sing-alongs.',
    verifiedStatus: 'verified',
    imageUrl: '/assets/guests/nikhil-dsouza.jpg',
    hasLocalPhoto: true,
    accentHue: 'from-indigo-500/30 via-amber-500/20 to-transparent',
    monogram: 'ND',
  },
  {
    id: 'vishal-dadlani',
    name: 'Vishal Dadlani',
    profession: 'Playback Singer & Music Composer',
    edition: 'MOKSHA ARCHIVE · PRE-2015 ERA',
    eventAssociation: 'NIT Agartala Cultural Stage (Edition Pending Verification)',
    description:
      'Featured in NIT Agartala historical festival archives (Moksha / Aayam era). Exact archived edition documentation and press photography remain pending verification.',
    verifiedStatus: 'archive-verify',
    imageUrl: '/assets/guests/vishal-dadlani.jpg',
    hasLocalPhoto: true,
    accentHue: 'from-rose-500/25 via-amber-500/20 to-transparent',
    monogram: 'VD',
  },
  {
    id: 'sona-mohapatra',
    name: 'Sona Mohapatra',
    profession: 'Singer, Composer & Music Producer',
    edition: 'MOKSHA ARCHIVE · PRE-2015 ERA',
    eventAssociation: 'NIT Agartala Cultural Stage (Edition Pending Verification)',
    description:
      'Remembered among the acclaimed vocalists in NIT Agartala cultural fest archives. Exact Moksha edition attribution and archive photography are pending verification.',
    verifiedStatus: 'archive-verify',
    imageUrl: '/assets/guests/sona-mohapatra.jpg',
    hasLocalPhoto: true,
    accentHue: 'from-amber-400/25 via-violet-500/20 to-transparent',
    monogram: 'SM',
  },
  {
    id: 'chetan-bhagat',
    name: 'Chetan Bhagat',
    profession: 'Author & Keynote Speaker',
    edition: 'MOKSHA ARCHIVE · PRE-2015 ERA',
    eventAssociation: 'NIT Agartala Literary / Keynote Session (Edition Pending Verification)',
    description:
      'Recorded in NIT Agartala fest legacy archives as a guest speaker inspiring students across campus.',
    verifiedStatus: 'archive-verify',
    imageUrl: '/assets/guests/chetan-bhagat.jpg',
    hasLocalPhoto: true,
    accentHue: 'from-blue-500/25 via-amber-500/15 to-transparent',
    monogram: 'CB',
  },
  {
    id: 'kumar-vishwas',
    name: 'Dr. Kumar Vishwas',
    profession: 'Poet, Author & Orator',
    edition: 'MOKSHA ARCHIVE · PRE-2015 ERA',
    eventAssociation: 'Kavi Sammelan / Keynote Archive (Edition Pending Verification)',
    description:
      'Recognised in NIT Agartala historical festival records for commanding audiences with verse, wit, and eloquence.',
    verifiedStatus: 'archive-verify',
    imageUrl: '/assets/guests/kumar-vishwas.jpg',
    hasLocalPhoto: true,
    accentHue: 'from-orange-500/25 via-amber-400/20 to-transparent',
    monogram: 'KV',
  },
  {
    id: 'gautam-biswas',
    name: 'Prof. Gautam Biswas',
    profession: 'Academician & Former Director, IIT Guwahati',
    edition: 'NIT AGARTALA DISTINGUISHED GUEST',
    eventAssociation: 'Academic & Institute Ceremony (Archive Record)',
    description:
      'Honoured by NIT Agartala (Honoris Causa) and recorded as a distinguished guest speaker in institute archives.',
    verifiedStatus: 'archive-verify',
    imageUrl: '/assets/guests/gautam-biswas.jpg',
    hasLocalPhoto: true,
    accentHue: 'from-cyan-500/20 via-indigo-500/20 to-transparent',
    monogram: 'GB',
  },
  {
    id: 'chitta-maharaj',
    name: 'Padma Shri Chitta Maharaj Ji',
    profession: 'Spiritual Leader & Padma Shri Awardee',
    edition: 'ARCHIVE RECORD · EDITION PENDING VERIFICATION',
    eventAssociation: 'Historical Archive Entry — Pending Official Record',
    description:
      'Reserved archive record awaiting official photographic documentation and exact Moksha edition attribution from the NIT Agartala organising team.',
    verifiedStatus: 'placeholder',
    imageUrl: '/assets/guests/chitta-maharaj.jpg',
    hasLocalPhoto: false,
    accentHue: 'from-amber-300/25 via-orange-500/15 to-transparent',
    monogram: 'CM',
  },
]

export const SPONSOR_PLACEHOLDERS: SponsorItem[] = [
  { id: 'sp-1', name: 'TITLE PARTNER', tier: 'Title Sponsor', accentColor: '#ffd982', isPlaceholder: true },
  { id: 'sp-2', name: 'CO-POWERED BY', tier: 'Associate Partner', accentColor: '#f46d22', isPlaceholder: true },
  { id: 'sp-3', name: 'YOUTH CULTURE PARTNER', tier: 'Cultural Partner', accentColor: '#7ca2ff', isPlaceholder: true },
  { id: 'sp-4', name: 'STAGE & SOUND PARTNER', tier: 'Production Partner', accentColor: '#ff9b42', isPlaceholder: true },
  { id: 'sp-5', name: 'OFFICIAL MEDIA PARTNER', tier: 'Media Partner', accentColor: '#c4b5fd', isPlaceholder: true },
  { id: 'sp-6', name: 'HOSPITALITY PARTNER', tier: 'Stay & Travel', accentColor: '#6ee7b7', isPlaceholder: true },
  { id: 'sp-7', name: 'ENERGY & BEVERAGE', tier: 'Refreshment Partner', accentColor: '#fca5a5', isPlaceholder: true },
  { id: 'sp-8', name: 'MERCHANDISE PARTNER', tier: 'Apparel Partner', accentColor: '#fde68a', isPlaceholder: true },
]

export const TESTIMONIAL_PLACEHOLDERS: TestimonialItem[] = [
  {
    id: 'tv-s1',
    category: 'STUDENT VOICES',
    quote:
      'When the main stage lights sweep across the NIT Agartala grounds and five thousand voices sing together under the stars, you realise why Moksha feels less like a fest and more like home.',
    author: 'Student Voice · Sample Copy',
    role: 'B.Tech Undergraduate · NIT Agartala',
    editionTag: 'Draft Quote · Pending Official Attribution',
    isPlaceholder: true,
  },
  {
    id: 'tv-s2',
    category: 'STUDENT VOICES',
    quote:
      'From late-night rehearsals in the SAC corridor to the roar of Elegancia and Pro-Nite, every hour of Moksha builds memories that outlive our four years on campus.',
    author: 'Cultural Club Coordinator · Sample Copy',
    role: 'Board of Cultural Committee',
    editionTag: 'Draft Quote · Pending Official Attribution',
    isPlaceholder: true,
  },
  {
    id: 'tv-a1',
    category: 'ARTIST VOICES',
    quote:
      'There is an unmatched warmth in Agartala — the moment you step onto the Moksha stage, the raw energy of the crowd carries every note into the night sky.',
    author: 'Guest Performer · Sample Copy',
    role: 'Featured Concert Artist',
    editionTag: 'Draft Quote · Pending Approved Attribution',
    isPlaceholder: true,
  },
  {
    id: 'tv-a2',
    category: 'ARTIST VOICES',
    quote:
      'Student-run hospitality with festival-grade stagecraft. Performing at NIT Agartala remains one of the most electric college nights on our tour calendar.',
    author: 'Stage Headliner · Sample Copy',
    role: 'Live Band / Soloist',
    editionTag: 'Draft Quote · Pending Approved Attribution',
    isPlaceholder: true,
  },
  {
    id: 'tv-al1',
    category: 'ALUMNI VOICES',
    quote:
      'Years after graduating from NIT Agartala, it is still the golden glow of Moksha nights — the stage, the friendships, the chaos — that brings us back every time.',
    author: 'NIT Agartala Alumnus · Sample Copy',
    role: 'Alumni Batch Archive',
    editionTag: 'Draft Quote · Pending Alumni Submission',
    isPlaceholder: true,
  },
  {
    id: 'tv-al2',
    category: 'ALUMNI VOICES',
    quote:
      'Watching Moksha evolve from its earliest editions into the tenth chapter feels like seeing a torch we lit in college burn brighter than ever.',
    author: 'Former Gymkhana Member · Sample Copy',
    role: 'Class Archive · NIT Agartala',
    editionTag: 'Draft Quote · Pending Alumni Submission',
    isPlaceholder: true,
  },
]
