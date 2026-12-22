export type GalleryCategory =
  | 'All'
  | 'Performances'
  | 'Crowd'
  | 'Stage'
  | 'Competitions'
  | 'Cultural activities'
  | 'Behind the scenes'

export const GALLERY_CATEGORIES: GalleryCategory[] = [
  'All',
  'Performances',
  'Crowd',
  'Stage',
  'Competitions',
  'Cultural activities',
  'Behind the scenes',
]

export interface GalleryPhotoItem {
  id: string
  title: string
  caption: string
  category: Exclude<GalleryCategory, 'All'>
  edition: string
  /** Path in /public/assets/gallery/ once authentic MOKSHA photographs are added, or null for labelled placeholder. */
  imageUrl: string | null
  isPlaceholder: boolean
  aspect: 'tall' | 'wide' | 'square' | 'portrait'
  featured?: boolean
}

/**
 * Central MOKSHA Photo Gallery registry.
 *
 * HOW TO ADD AUTHENTIC MOKSHA PHOTOGRAPHS:
 * 1. Place the verified photograph in `public/assets/gallery/<filename>.webp` (or `.jpg`).
 * 2. Update `imageUrl: '/assets/gallery/<filename>.webp'` and set `isPlaceholder: false`.
 * 3. Keep `caption`, `category`, and `edition` accurate to the real photograph.
 * Never substitute unrelated stock photography.
 */
export const GALLERY_PHOTOS: GalleryPhotoItem[] = [
  {
    id: 'gal-perf-main',
    title: 'Pro-Nite Main Stage Illumination',
    caption: 'Pro-Nite headline performance archive.',
    category: 'Performances',
    edition: 'Archive',
    imageUrl: null,
    isPlaceholder: true,
    aspect: 'wide',
    featured: true,
  },
  {
    id: 'gal-crowd-arena',
    title: 'Open-Air Arena Crowd',
    caption: 'NIT Agartala open-air arena crowd.',
    category: 'Crowd',
    edition: 'Archive',
    imageUrl: null,
    isPlaceholder: true,
    aspect: 'tall',
  },
  {
    id: 'gal-stage-rig',
    title: 'Main Stage Lighting & Sound Rig',
    caption: 'Main stage lighting and sound rig.',
    category: 'Stage',
    edition: 'Archive',
    imageUrl: null,
    isPlaceholder: true,
    aspect: 'square',
  },
  {
    id: 'gal-comp-dance',
    title: 'Dance & Choreography Finale',
    caption: 'Dance and choreography finale.',
    category: 'Competitions',
    edition: 'Archive',
    imageUrl: null,
    isPlaceholder: true,
    aspect: 'portrait',
  },
  {
    id: 'gal-cultural-elegancia',
    title: 'Elegancia & Cultural Showcase',
    caption: 'Elegancia runway and cultural showcase.',
    category: 'Cultural activities',
    edition: 'Archive',
    imageUrl: null,
    isPlaceholder: true,
    aspect: 'wide',
  },
  {
    id: 'gal-bts-crew',
    title: 'Gymkhana & Crew Backstage',
    caption: 'Gymkhana and crew backstage.',
    category: 'Behind the scenes',
    edition: 'Archive',
    imageUrl: null,
    isPlaceholder: true,
    aspect: 'square',
  },
]
