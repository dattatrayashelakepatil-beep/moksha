import type { SceneId } from '../engine/types'

export interface ChapterIndexItem {
  id: SceneId
  roman: string
  shortLabel: string
  fullLabel: string
}

export const CHAPTER_INDEX_ITEMS: ChapterIndexItem[] = [
  { id: 'hero', roman: 'I', shortLabel: 'Rise', fullLabel: 'The Phoenix Rises' },
  { id: 'universe', roman: 'II', shortLabel: 'Decade', fullLabel: 'Moksha X · The Decade' },
  { id: 'arenas', roman: 'III', shortLabel: 'Arenas', fullLabel: 'Cultural Arenas' },
  { id: 'guests', roman: 'IV', shortLabel: 'Legacy', fullLabel: 'Guests & Stage Legacy' },
  { id: 'partners', roman: 'V', shortLabel: 'Partners', fullLabel: 'Our Partners' },
  { id: 'legacy', roman: 'VI', shortLabel: 'Voices', fullLabel: 'Voices of Moksha' },
  { id: 'rebirth', roman: 'VII', shortLabel: 'Rebirth', fullLabel: 'Phoenix Rebirth' },
  { id: 'chairman', roman: 'VIII', shortLabel: 'Address', fullLabel: "Chairman's Message" },
  { id: 'excited', roman: 'IX', shortLabel: 'Join', fullLabel: 'Moksha X Is Calling' },
]
