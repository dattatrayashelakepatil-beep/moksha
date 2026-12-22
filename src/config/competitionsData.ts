export type CompetitionSlug =
  | 'nlc-debate'
  | 'mun'
  | 'short-film'
  | 'dance'
  | 'open-mic'
  | 'nita-got-latent'

export interface CompetitionFieldConfig {
  id: string
  label: string
  type: 'text' | 'select' | 'textarea' | 'number' | 'file'
  required: boolean
  placeholder?: string
  options?: string[]
  helperText?: string
}

export interface CompetitionFaq {
  question: string
  answer: string
}

export interface CompetitionItem {
  id: string
  slug: CompetitionSlug
  route: `/competitions/${CompetitionSlug}`
  index: string
  title: string
  category: string
  shortIntro: string
  about: string
  description: string
  eligibility: string
  participationFormat: string
  teamOrIndividual: string
  rules: string[]
  registrationDeadline: string
  registrationFee: string
  prizes: string
  registrationStatus: 'open' | 'tba' | 'closed'
  registrationStatusLabel: string
  accentHue: string
  motif: 'oratory' | 'diplomacy' | 'cinema' | 'rhythm' | 'acoustic' | 'spotlight'
  faqs: CompetitionFaq[]
  customFields: CompetitionFieldConfig[]
}

export const COMPETITIONS: CompetitionItem[] = [
  {
    id: 'nlc-debate',
    slug: 'nlc-debate',
    route: '/competitions/nlc-debate',
    index: '01',
    title: 'NLC DEBATE',
    category: 'Speaking & Debate',
    shortIntro:
      'Sharp parliamentary argumentation, rebuttal, and structured civic discourse at NIT Agartala.',
    about:
      'The NLC Debate brings together articulate speakers from NIT Agartala and visiting institutions for rounds of structured debate, adjudication, and rebuttal.',
    description:
      'Participants engage across preliminary and final motions testing clarity of thought, evidence, persuasive delivery, and parliamentary decorum. Official motion themes and round timings will be published by the organising committee.',
    eligibility: 'College and university students with valid institutional ID (final rules TBA).',
    participationFormat: 'Multi-round live parliamentary / formal debate (format TBA).',
    teamOrIndividual: 'Individual or Team (final squad size TBA).',
    rules: [
      'Official debate format, speaking durations, and motion release rules will be confirmed by NLC.',
      'Participants must carry valid student identification during reporting.',
      'Adjudicator decisions will be final as per the published rulebook.',
    ],
    registrationDeadline: 'TBA',
    registrationFee: 'TBA',
    prizes: 'TBA',
    registrationStatus: 'tba',
    registrationStatusLabel: 'Registration Opening Soon (TBA)',
    accentHue: '#E8C98D',
    motif: 'oratory',
    faqs: [
      {
        question: 'Can students from outside NIT Agartala participate?',
        answer: 'Yes, external college participants are welcome subject to official eligibility guidelines and fest pass rules once published.',
      },
      {
        question: 'Will motions be released in advance?',
        answer: 'Motion release timing depends on the final debate format, which is currently TBA.',
      },
    ],
    customFields: [
      {
        id: 'speakingRole',
        label: 'Preferred Participation Mode',
        type: 'select',
        required: true,
        options: ['Individual Speaker', '2-Member Team', '3-Member Team (Subject to Rules)'],
      },
      {
        id: 'teamDetails',
        label: 'Team / Partner Details (if applicable)',
        type: 'textarea',
        required: false,
        placeholder: 'List co-speaker name(s) and institution if registering as a team.',
      },
    ],
  },
  {
    id: 'mun',
    slug: 'mun',
    route: '/competitions/mun',
    index: '02',
    title: 'MODEL UNITED NATIONS (MUN)',
    category: 'Conference & Diplomacy',
    shortIntro:
      'Diplomatic simulation, committee resolutions, and international policy negotiation.',
    about:
      'MOKSHA Model United Nations convenes student delegates to debate global policy, draft resolutions, and represent international portfolios across simulated committees.',
    description:
      'Delegates navigate formal debate, moderated and unmoderated caucuses, and resolution drafting under executive board Chairs. Committee agendas, country matrices, and background guides will be released upon official launch.',
    eligibility: 'College and senior school delegates as permitted by official MUN guidelines (TBA).',
    participationFormat: 'Multi-session committee conference (schedule TBA).',
    teamOrIndividual: 'Individual Delegate / Institutional Delegation (TBA).',
    rules: [
      'Portfolio allotments and committee assignments are managed by the MUN Secretariat.',
      'Standard parliamentary procedure and dress code apply during committee sessions.',
      'Final committee list and background guides will be published prior to conference.',
    ],
    registrationDeadline: 'TBA',
    registrationFee: 'TBA',
    prizes: 'TBA',
    registrationStatus: 'tba',
    registrationStatusLabel: 'Registration Opening Soon (TBA)',
    accentHue: '#A98743',
    motif: 'diplomacy',
    faqs: [
      {
        question: 'How are committees and portfolios allotted?',
        answer: 'Delegates submit preferences during registration; final allotments are confirmed by the MUN Secretariat once registration opens.',
      },
      {
        question: 'Are prior MUN experiences mandatory?',
        answer: 'First-time and experienced delegates are both encouraged to apply; final eligibility details will be posted with the brochure.',
      },
    ],
    customFields: [
      {
        id: 'delegationType',
        label: 'Delegation Type',
        type: 'select',
        required: true,
        options: ['Individual Delegate', 'Institutional Delegation'],
      },
      {
        id: 'committeePreference',
        label: 'Committee Preference & Prior Experience',
        type: 'textarea',
        required: false,
        placeholder: 'Note preferred committee type or previous MUN experience (committees TBA).',
      },
    ],
  },
  {
    id: 'short-film',
    slug: 'short-film',
    route: '/competitions/short-film',
    index: '03',
    title: 'SHORT FILM COMPETITION',
    category: 'Film & Creative Media',
    shortIntro:
      'Original narrative, documentary, and experimental cinema crafted by student filmmakers.',
    about:
      'The Short Film Competition invites student directors, cinematographers, and editors to present original stories on screen at MOKSHA X.',
    description:
      'Entries are evaluated on storytelling, direction, cinematography, sound design, and editing. Official runtime limits, theme prompts, and screening formats will be confirmed in the competition rulebook.',
    eligibility: 'Student filmmakers and collegiate production teams (rules TBA).',
    participationFormat: 'Film submission + curated screening (format TBA).',
    teamOrIndividual: 'Individual or Production Team (cast & crew size TBA).',
    rules: [
      'Submissions must be original work with cleared music and visual rights.',
      'Accepted runtime, aspect ratio, and subtitle rules will be published before submission opens.',
      'Only safe, verified media files or approved submission links are accepted.',
    ],
    registrationDeadline: 'TBA',
    registrationFee: 'TBA',
    prizes: 'TBA',
    registrationStatus: 'tba',
    registrationStatusLabel: 'Submissions Opening Soon (TBA)',
    accentHue: '#D95C18',
    motif: 'cinema',
    faqs: [
      {
        question: 'What video formats or upload sizes are supported?',
        answer: 'Final submission specifications (MP4/MOV or screened link rules) will be confirmed when submissions open.',
      },
      {
        question: 'Can a team submit more than one film?',
        answer: 'Submission limits per team will be specified in the official rulebook.',
      },
    ],
    customFields: [
      {
        id: 'filmTitle',
        label: 'Film Title',
        type: 'text',
        required: true,
        placeholder: 'Working or final title of your short film',
      },
      {
        id: 'teamCrewDetails',
        label: 'Crew & Cast Summary',
        type: 'textarea',
        required: true,
        placeholder: 'Director, cinematographer, editor, and team member names.',
      },
      {
        id: 'submissionNotes',
        label: 'Synopsis & Runtime (Minutes)',
        type: 'textarea',
        required: true,
        placeholder: 'Brief synopsis and approximate runtime.',
      },
      {
        id: 'mediaAttachment',
        label: 'Poster / Press Kit or Pitch Deck (Optional · PDF/PNG/JPG, max 5MB)',
        type: 'file',
        required: false,
        helperText: 'Full film upload instructions will be enabled once submissions open.',
      },
    ],
  },
  {
    id: 'dance',
    slug: 'dance',
    route: '/competitions/dance',
    index: '04',
    title: 'DANCE COMPETITION',
    category: 'Dance & Performance',
    shortIntro:
      'Solo showcases, classical precision, and high-voltage crew choreography.',
    about:
      'From classical grace to street battles and synchronised crew routines, the MOKSHA X Dance Competition celebrates movement on the main festival stage.',
    description:
      'Performers compete across solo and group divisions judged on choreography, musicality, stage presence, synchronisation, and costume expression. Official time limits and audio submission rules are TBA.',
    eligibility: 'Collegiate solo dancers and dance crews (eligibility details TBA).',
    participationFormat: 'Preliminary & Stage Finale rounds (format TBA).',
    teamOrIndividual: 'Solo or Group Crew (team limits TBA).',
    rules: [
      'Audio tracks must be submitted in the approved format prior to stage check.',
      'Props or stage effects requiring open flame, water, or hazardous materials are prohibited.',
      'Exact time limits and judging rubrics will be published before registration opens.',
    ],
    registrationDeadline: 'TBA',
    registrationFee: 'TBA',
    prizes: 'TBA',
    registrationStatus: 'tba',
    registrationStatusLabel: 'Registration Opening Soon (TBA)',
    accentHue: '#F07822',
    motif: 'rhythm',
    faqs: [
      {
        question: 'Can we register for both Solo and Group categories?',
        answer: 'Cross-category rules will be confirmed in the official dance rulebook.',
      },
      {
        question: 'What is the maximum crew size?',
        answer: 'Official minimum and maximum team sizes are TBA.',
      },
    ],
    customFields: [
      {
        id: 'entryFormat',
        label: 'Entry Category',
        type: 'select',
        required: true,
        options: ['Solo', 'Duet / Trio', 'Group Crew'],
      },
      {
        id: 'teamSize',
        label: 'Number of Performers',
        type: 'number',
        required: true,
        placeholder: 'e.g. 1 for solo, 8 for crew',
      },
      {
        id: 'performanceDetails',
        label: 'Dance Style & Performance Notes',
        type: 'textarea',
        required: true,
        placeholder: 'Style (Classical, Hip-Hop, Contemporary, Fusion) and brief concept.',
      },
    ],
  },
  {
    id: 'open-mic',
    slug: 'open-mic',
    route: '/competitions/open-mic',
    index: '05',
    title: 'OPEN MIC',
    category: 'Music & Open Performance',
    shortIntro:
      'Acoustic vocals, spoken word, poetry, beatboxing, and raw solo stagecraft.',
    about:
      'Open Mic creates an intimate stage for singers, poets, storytellers, and acoustic performers to share original or curated pieces with the festival crowd.',
    description:
      'Designed for stripped-back, authentic live expression, Open Mic welcomes solo and acoustic acts across music, poetry, and spoken word. Slot durations and soundcheck schedules are TBA.',
    eligibility: 'Open to student performers and registered festival visitors (final rules TBA).',
    participationFormat: 'Live stage slot (duration TBA).',
    teamOrIndividual: 'Individual or Acoustic Duo (TBA).',
    rules: [
      'Performers bring their own personal instruments if required; basic stage mics are provided.',
      'Content must adhere to campus cultural guidelines.',
      'Slot order and time limits will be communicated to confirmed registrants.',
    ],
    registrationDeadline: 'TBA',
    registrationFee: 'TBA',
    prizes: 'TBA',
    registrationStatus: 'tba',
    registrationStatusLabel: 'Registration Opening Soon (TBA)',
    accentHue: '#F2A33A',
    motif: 'acoustic',
    faqs: [
      {
        question: 'What genres are welcome at Open Mic?',
        answer: 'Acoustic music, original songwriting, poetry, storytelling, and spoken word are all welcome.',
      },
    ],
    customFields: [
      {
        id: 'performanceCategory',
        label: 'Performance Category',
        type: 'select',
        required: true,
        options: ['Vocal / Acoustic Music', 'Poetry / Spoken Word', 'Storytelling', 'Beatboxing / Instrumental', 'Other'],
      },
      {
        id: 'performanceDescription',
        label: 'Performance Description & Instrument Needs',
        type: 'textarea',
        required: true,
        placeholder: 'Describe your piece and whether you need mic/guitar input.',
      },
    ],
  },
  {
    id: 'nita-got-latent',
    slug: 'nita-got-latent',
    route: '/competitions/nita-got-latent',
    index: '06',
    title: 'NITA GOT LATENT',
    category: 'Talent & Entertainment',
    shortIntro:
      'Unfiltered campus talent, wit, variety acts, and spontaneous stage entertainment.',
    about:
      'NITA Got Latent celebrates unexpected skills, variety performances, comedy, mimicry, magic, and bold live entertainment.',
    description:
      'Inspired by variety talent showcases, contestants bring their most memorable, surprising, or crowd-pleasing act before a panel and live audience. Audition and finale formats are TBA.',
    eligibility: 'College students and registered festival participants (rules TBA).',
    participationFormat: 'Live stage showcase & panel interaction (format TBA).',
    teamOrIndividual: 'Individual or Small Act (TBA).',
    rules: [
      'Acts must be safe for a live campus audience and stage environment.',
      'Time limits, judging criteria, and round structure will be announced by the organisers.',
    ],
    registrationDeadline: 'TBA',
    registrationFee: 'TBA',
    prizes: 'TBA',
    registrationStatus: 'tba',
    registrationStatusLabel: 'Registration Opening Soon (TBA)',
    accentHue: '#FFC15A',
    motif: 'spotlight',
    faqs: [
      {
        question: 'What kind of talents can be performed?',
        answer: 'Music, comedy, magic, mimicry, beatboxing, juggling, or any original variety act.',
      },
    ],
    customFields: [
      {
        id: 'talentType',
        label: 'Talent / Act Title',
        type: 'text',
        required: true,
        placeholder: 'e.g. Beatboxing, Stand-up, Close-up Magic, Variety Act',
      },
      {
        id: 'talentDescription',
        label: 'Describe Your Act & Stage Requirements',
        type: 'textarea',
        required: true,
        placeholder: 'Tell the organisers what makes your act stand out.',
      },
    ],
  },
]

export function getCompetitionBySlug(slug: string): CompetitionItem | undefined {
  return COMPETITIONS.find((c) => c.slug === slug)
}
