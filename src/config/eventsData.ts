export type EventVisualStyle =
  | 'headliner-editorial'
  | 'nightlife-stage'
  | 'spotlight-comedy'
  | 'couture-runway'
  | 'theatrical-stage'
  | 'acoustic-ensemble'

export interface MainEventItem {
  id: string
  slug: string
  index: string
  title: string
  category: string
  tagline: string
  shortDescription: string
  overview: string
  format: string
  venue: string
  schedule: string
  participation: string
  status: 'announced' | 'tba'
  statusLabel: string
  visualStyle: EventVisualStyle
  accentColor: string
}

export const MAIN_EVENTS: MainEventItem[] = [
  {
    id: 'main-artist',
    slug: 'main-artist',
    index: '01',
    title: 'MAIN ARTIST',
    category: 'Headline Pro-Nite',
    tagline: 'The signature open-air concert of the 10th Edition',
    shortDescription: 'National touring headliners on the open-air main stage.',
    overview:
      'The flagship evening concert of MOKSHA X brings thousands of students, alumni, and visiting guests together for a high-production live music experience. Official performer announcements will be published once confirmed by the Board of Cultural Committee.',
    format: 'Live Headline Concert · Open-Air Arena',
    venue: 'NIT Agartala Main Arena (Final stage layout TBA)',
    schedule: 'TBA',
    participation: 'Open to valid MOKSHA X pass holders and NIT Agartala students.',
    status: 'tba',
    statusLabel: 'TBA',
    visualStyle: 'headliner-editorial',
    accentColor: '#F2A33A',
  },
  {
    id: 'dj-performance',
    slug: 'dj-performance',
    index: '02',
    title: 'DJ PERFORMANCE',
    category: 'Electronic & Nightlife',
    tagline: 'High-energy soundscapes, bass, and visual lighting',
    shortDescription: 'Late-night electronic sets and kinetic stage lighting.',
    overview:
      'Designed around kinetic lighting, sub-bass production, and crowd energy, the DJ Night closes out festival evenings with curated electronic sets. Artist and timing details will be announced prior to the festival.',
    format: 'Live DJ Set & Lighting Production',
    venue: 'NIT Agartala Main Arena (TBA)',
    schedule: 'TBA',
    participation: 'Entry with valid festival pass or institutional ID as per official guidelines.',
    status: 'tba',
    statusLabel: 'TBA',
    visualStyle: 'nightlife-stage',
    accentColor: '#E85D1A',
  },
  {
    id: 'stand-up-comedy',
    slug: 'stand-up-comedy',
    index: '03',
    title: 'STAND-UP COMEDY',
    category: 'Live Comedy',
    tagline: 'Sharp wit, storytelling, and an intimate packed house',
    shortDescription: 'Live stand-up sets from touring comics.',
    overview:
      'Bringing contemporary stand-up comedy to the NIT Agartala stage, this showcase pairs fast-paced sets with audience interaction. Performer lineup and seating details remain TBA.',
    format: 'Live Stand-Up Showcase',
    venue: 'Auditorium / Main Stage (TBA)',
    schedule: 'TBA',
    participation: 'Open to pass holders subject to venue capacity.',
    status: 'tba',
    statusLabel: 'TBA',
    visualStyle: 'spotlight-comedy',
    accentColor: '#FFC15A',
  },
  {
    id: 'elegancia',
    slug: 'elegancia',
    index: '04',
    title: 'ELEGANCIA',
    category: 'Fashion & Couture',
    tagline: 'Thematic couture, styling, and choreographed runway',
    shortDescription: 'Signature couture and choreographed runway showcase.',
    overview:
      'Elegancia celebrates visual storytelling through fashion, original silhouettes, lighting cues, and ensemble runway direction. Theme details and participation guidelines will be confirmed by the organisers.',
    format: 'Thematic Runway & Couture Showcase',
    venue: 'Main Arena Runway (TBA)',
    schedule: 'TBA',
    participation: 'Team & showcase rules TBA.',
    status: 'tba',
    statusLabel: 'TBA',
    visualStyle: 'couture-runway',
    accentColor: '#E8C98D',
  },
  {
    id: 'aaveg-drama',
    slug: 'aaveg-drama',
    index: '05',
    title: 'AAVEG DRAMA',
    category: 'Theatre & Stagecraft',
    tagline: 'Theatrical intensity, ensemble voice, and dramatic storytelling',
    shortDescription: 'Original stage productions and street theatre by Aaveg.',
    overview:
      'Aaveg Drama anchors the dramatic arts at MOKSHA X, spotlighting original scripts, ensemble physicality, and socially resonant storytelling on stage and in campus quadrangles.',
    format: 'Stage Theatre & Dramatic Production',
    venue: 'NIT Agartala Auditorium / Quadrangle (TBA)',
    schedule: 'TBA',
    participation: 'Showcase & entry details TBA.',
    status: 'tba',
    statusLabel: 'TBA',
    visualStyle: 'theatrical-stage',
    accentColor: '#D95C18',
  },
  {
    id: 'malhar-music',
    slug: 'malhar-music',
    index: '06',
    title: 'MUSIC PERFORMANCE BY MALHAR',
    category: 'Campus Music Collective',
    tagline: 'Live vocals, acoustic arrangements, and ensemble harmony',
    shortDescription: 'Live vocal and acoustic arrangements by Malhar.',
    overview:
      'Malhar brings the musical soul of NIT Agartala to the festival stage, uniting vocalists and instrumentalists across classical, fusion, indie, and contemporary repertoires.',
    format: 'Live Ensemble & Vocal Concert',
    venue: 'Campus Stage (TBA)',
    schedule: 'TBA',
    participation: 'Open to all festival attendees.',
    status: 'tba',
    statusLabel: 'TBA',
    visualStyle: 'acoustic-ensemble',
    accentColor: '#A98743',
  },
]

export function getEventBySlug(slug: string): MainEventItem | undefined {
  return MAIN_EVENTS.find((ev) => ev.slug === slug)
}
