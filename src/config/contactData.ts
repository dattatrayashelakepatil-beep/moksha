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
    roleBadge: 'Committee · 01',
    name: 'Representative (TBA)',
    designation: 'General Secretary, Cultural · NIT Agartala',
    email: 'bcc.moksha@nita.ac.in',
    phone: null,
    isPlaceholder: true,
    note: '',
  },
  {
    id: 'cultural-secretary-2',
    roleBadge: 'Committee · 02',
    name: 'Coordinator (TBA)',
    designation: 'Board of Cultural Committee · NIT Agartala',
    email: 'bcc.moksha@nita.ac.in',
    phone: null,
    isPlaceholder: true,
    note: '',
  },
  {
    id: 'cultural-secretary-3',
    roleBadge: 'Committee · 03',
    name: 'Operations Lead (TBA)',
    designation: 'Gymkhana Cultural Wing · NIT Agartala',
    email: 'bcc.moksha@nita.ac.in',
    phone: null,
    isPlaceholder: true,
    note: '',
  },
]
