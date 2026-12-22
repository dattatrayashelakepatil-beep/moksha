export interface GymkhanaContactCard {
  id: string
  roleBadge: string
  name: string
  designation: string
  email: string | null
  phone: string | null
  isPlaceholder: boolean
  note: string
}

export const GYMKHANA_CONTACTS: GymkhanaContactCard[] = [
  {
    id: 'cultural-secretary-1',
    roleBadge: 'CULTURAL COMMITTEE · 01',
    name: 'Gymkhana Representative (TBA)',
    designation: 'General Secretary / Cultural · Gymkhana, NIT Agartala',
    email: 'bcc.moksha@nita.ac.in',
    phone: null,
    isPlaceholder: true,
    note: 'Official name and direct contact number will be updated once confirmed by Gymkhana.',
  },
  {
    id: 'cultural-secretary-2',
    roleBadge: 'CULTURAL COMMITTEE · 02',
    name: 'Cultural Coordinator (TBA)',
    designation: 'Board of Cultural Committee · NIT Agartala',
    email: 'bcc.moksha@nita.ac.in',
    phone: null,
    isPlaceholder: true,
    note: 'Competition and outsider hospitality coordinator details pending official confirmation.',
  },
  {
    id: 'cultural-secretary-3',
    roleBadge: 'CULTURAL COMMITTEE · 03',
    name: 'Festival Operations Lead (TBA)',
    designation: 'Gymkhana Cultural Wing · NIT Agartala',
    email: 'bcc.moksha@nita.ac.in',
    phone: null,
    isPlaceholder: true,
    note: 'Sponsorship, pass desk, and merchandise queries desk details pending official confirmation.',
  },
]
