export interface MerchandiseVariant {
  id: string
  name: string
  hex: string
}

export interface MerchandiseProduct {
  id: string
  slug: string
  name: string
  tagline: string
  description: string
  category: string
  sizes: string[]
  variants: MerchandiseVariant[]
  /** Official price in INR once confirmed by organisers; null shows TBA. */
  priceInr: number | null
  priceDisplay: string
  availability: 'coming-soon' | 'available' | 'sold-out'
  availabilityLabel: string
  /** Authentic product photo path in /public/assets/merch/, or null when pending. */
  imageUrl: string | null
  imageAlt: string
  placeholderLabel: string
  featured: boolean
  fulfilmentNote: string
}

export interface MerchandiseConfig {
  storefrontOpen: boolean
  fulfilmentOptions: {
    id: 'campus-collection'
    label: string
    description: string
  }[]
  announcementNote: string
}

export const MERCHANDISE_CONFIG: MerchandiseConfig = {
  storefrontOpen: false,
  fulfilmentOptions: [
    {
      id: 'campus-collection',
      label: 'NIT Agartala Campus Collection',
      description:
        'Collect in person at the official MOKSHA X Merchandise Desk, NIT Agartala campus during festival hours (valid order ID & photo ID required).',
    },
  ],
  announcementNote: 'Official 10th Edition apparel and collector pieces.',
}

export const MERCHANDISE_PRODUCTS: MerchandiseProduct[] = [
  {
    id: 'moksha-x-oversized-tee',
    slug: 'moksha-x-edition-tee',
    name: 'MOKSHA X · 10th Edition Tee',
    tagline: 'A Decade of Culture · Heavyweight Commemorative Edition',
    description:
      'Heavyweight 10th Edition festival tee with the Phoenix crest.',
    category: 'Apparel',
    sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
    variants: [
      { id: 'obsidian', name: 'Obsidian Black', hex: '#0D0B09' },
      { id: 'ember', name: 'Burnt Ember', hex: '#A94312' },
    ],
    priceInr: null,
    priceDisplay: 'TBA',
    availability: 'coming-soon',
    availabilityLabel: 'TBA',
    imageUrl: null,
    imageAlt: 'MOKSHA X 10th Edition commemorative t-shirt placeholder',
    placeholderLabel: 'Preview Pending',
    featured: true,
    fulfilmentNote: 'Campus collection at NIT Agartala (delivery options TBA).',
  },
  {
    id: 'moksha-x-hoodie',
    slug: 'moksha-x-phoenix-hoodie',
    name: 'MOKSHA X · Phoenix Crest Hoodie',
    tagline: '10th Edition Collector Fleece',
    description:
      'Collector pullover fleece for evening Pro-Nite sessions.',
    category: 'Outerwear',
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    variants: [
      { id: 'charcoal', name: 'Deep Charcoal', hex: '#181411' },
    ],
    priceInr: null,
    priceDisplay: 'TBA',
    availability: 'coming-soon',
    availabilityLabel: 'TBA',
    imageUrl: null,
    imageAlt: 'MOKSHA X Phoenix Crest Hoodie placeholder',
    placeholderLabel: 'Preview Pending',
    featured: false,
    fulfilmentNote: 'Campus collection at NIT Agartala (delivery options TBA).',
  },
  {
    id: 'moksha-x-tote-pack',
    slug: 'moksha-x-collector-kit',
    name: 'MOKSHA X · Festival Collector Kit',
    tagline: 'Tote, Lanyard & Commemorative Crest',
    description:
      'Curated tote, lanyard, and commemorative crest.',
    category: 'Accessories',
    sizes: ['One Size'],
    variants: [
      { id: 'obsidian-gold', name: 'Obsidian & Gold', hex: '#A98743' },
    ],
    priceInr: null,
    priceDisplay: 'TBA',
    availability: 'coming-soon',
    availabilityLabel: 'TBA',
    imageUrl: null,
    imageAlt: 'MOKSHA X Festival Collector Kit placeholder',
    placeholderLabel: 'Preview Pending',
    featured: false,
    fulfilmentNote: 'Campus collection at NIT Agartala.',
  },
]

export function getMerchandiseById(idOrSlug: string | null): MerchandiseProduct {
  if (!idOrSlug) return MERCHANDISE_PRODUCTS[0]
  return (
    MERCHANDISE_PRODUCTS.find((item) => item.id === idOrSlug || item.slug === idOrSlug) ??
    MERCHANDISE_PRODUCTS[0]
  )
}
