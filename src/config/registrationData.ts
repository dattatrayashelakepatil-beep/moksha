export interface FestPassCategory {
  id: string
  name: string
  tagline: string
  description: string
  /** Official price in INR once confirmed; null displays TBA. */
  priceInr: number | null
  priceDisplay: string
  validity: string
  entryConditions: string
  status: 'tba' | 'available' | 'sold-out'
  statusLabel: string
}

export interface RegistrationConfig {
  passesOpen: boolean
  announcementTitle: string
  announcementMessage: string
  visitorInformation: {
    venue: string
    accommodation: string
    food: string
    transport: string
  }
  termsAndConditions: string[]
}

export const REGISTRATION_CONFIG: RegistrationConfig = {
  passesOpen: false,
  announcementTitle: 'Official Fest Pass Pricing & Release Dates TBA',
  announcementMessage:
    'Outsider festival passes for MOKSHA X will be issued exclusively through this official platform once the Board of Cultural Committee finalises pass categories, pricing, and payment gateway credentials.',
  visitorInformation: {
    venue: 'National Institute of Technology Agartala (NIT Agartala), Jirania, Tripura 799046.',
    accommodation:
      'Paid visitor accommodation is planned at the International Guest House, NIT Agartala (booked separately from fest passes; tariffs and booking process TBA).',
    food: 'Meals are not included with accommodation or fest passes; campus food stalls and canteens operate separately.',
    transport:
      'Visiting guests arrange their own travel to NIT Agartala (Jirania). No official festival pickup service has been announced.',
  },
  termsAndConditions: [
    'Valid government-issued photo ID and institutional college ID are mandatory for outsider entry.',
    'Fest passes are non-transferable and subject to NIT Agartala campus security regulations.',
    'No payments are processed until official pass pricing and merchant gateway verification are active.',
    'Pass confirmation is issued only after verified server-side payment confirmation.',
  ],
}

export const FEST_PASS_CATEGORIES: FestPassCategory[] = [
  {
    id: 'single-day-pass',
    name: 'Single-Day Visitor Pass',
    tagline: 'Tentative Category · Pricing TBA',
    description:
      'Planned access for visiting students for one designated festival day at NIT Agartala.',
    priceInr: null,
    priceDisplay: 'TBA',
    validity: '1 Festival Day (Exact dates TBA)',
    entryConditions: 'Valid college/photo ID required at campus entry gate.',
    status: 'tba',
    statusLabel: 'Details TBA',
  },
  {
    id: 'full-fest-pass',
    name: 'Full-Festival Pass',
    tagline: 'Tentative Category · Pricing TBA',
    description:
      'Planned all-days access to open-air concerts, main cultural showcases, and campus arenas.',
    priceInr: null,
    priceDisplay: 'TBA',
    validity: 'All Official Festival Days (Dates TBA)',
    entryConditions: 'Valid college/photo ID required; separate registration applies for specific competitions.',
    status: 'tba',
    statusLabel: 'Details TBA',
  },
  {
    id: 'group-pass',
    name: 'Delegation / Group Pass',
    tagline: 'Tentative Category · Pricing TBA',
    description:
      'Planned group pass option for visiting college contingents and competition teams.',
    priceInr: null,
    priceDisplay: 'TBA',
    validity: 'Festival Duration (Details TBA)',
    entryConditions: 'Contingent list and institutional verification rules TBA.',
    status: 'tba',
    statusLabel: 'Details TBA',
  },
]
