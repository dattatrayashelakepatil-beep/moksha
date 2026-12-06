import type { ReactNode } from 'react'
import type { SceneId } from '../../engine/types'
import { CHAPTER_INDEX_ITEMS } from '../../config/chapters'

interface ChapterHeaderProps {
  index: string
  kicker: string
  title: ReactNode
  subtitle?: string
  aside?: ReactNode
  align?: 'split' | 'center' | 'left'
  className?: string
}

/**
 * Standardised editorial chapter header built on the MOKSHA X Black & Gold identity:
 * - Metadata index & kicker: IBM Plex Mono (#B68D45 Antique Gold index + #BEB08F Warm Sand label)
 * - Section heading: Cormorant Garamond (#E4CC96 Champagne Gold)
 * - Subtitle & aside: Manrope (#BEB08F Warm Sand)
 */
export function ChapterHeader({
  index,
  kicker,
  title,
  subtitle,
  aside,
  align = 'split',
  className = '',
}: ChapterHeaderProps) {
  if (align === 'center') {
    return (
      <header className={`text-center max-w-3xl mx-auto ${className}`} data-reveal="up">
        <div className="inline-flex items-center gap-3 type-meta text-[#BEB08F] mb-4">
          <span className="text-[#B68D45] font-semibold tabular-nums">{index}</span>
          <span className="w-6 h-px bg-[#80643B]/75" aria-hidden="true" />
          <span>{kicker}</span>
        </div>
        <h2 className="type-section text-[#E4CC96] text-balance">{title}</h2>
        {subtitle && (
          <p className="mt-4 type-body text-[#BEB08F] font-medium max-w-2xl mx-auto">
            {subtitle}
          </p>
        )}
      </header>
    )
  }

  if (align === 'left') {
    return (
      <header className={`max-w-3xl ${className}`} data-reveal="up">
        <div className="inline-flex items-center gap-3 type-meta text-[#BEB08F] mb-3.5">
          <span className="text-[#B68D45] font-semibold tabular-nums">{index}</span>
          <span className="w-6 h-px bg-[#80643B]/75" aria-hidden="true" />
          <span>{kicker}</span>
        </div>
        <h2 className="type-section text-[#E4CC96] text-balance">{title}</h2>
        {subtitle && (
          <p className="mt-3 type-meta text-[#9A8C70]">{subtitle}</p>
        )}
      </header>
    )
  }

  return (
    <header
      className={`grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-end ${className}`}
      data-reveal="up"
    >
      <div className="lg:col-span-7 xl:col-span-8">
        <div className="inline-flex items-center gap-3 type-meta text-[#BEB08F] mb-3.5">
          <span className="text-[#B68D45] font-semibold tabular-nums">{index}</span>
          <span className="w-7 h-px bg-[#80643B]/75" aria-hidden="true" />
          <span>{kicker}</span>
        </div>
        <h2 className="type-section text-[#E4CC96] text-balance">{title}</h2>
        {subtitle && (
          <p className="mt-3 type-body text-[#BEB08F] font-medium">{subtitle}</p>
        )}
      </div>

      {aside && (
        <div className="lg:col-span-5 xl:col-span-4 lg:pb-1">
          <p className="text-sm sm:text-[15px] text-[#BEB08F] leading-[1.7] max-w-[42ch]">
            {aside}
          </p>
        </div>
      )}
    </header>
  )
}

export function SectionDivider({ subtle = false }: { subtle?: boolean }) {
  return (
    <div className="container-editorial px-5 sm:px-8 lg:px-14" aria-hidden="true">
      <div className={subtle ? 'hairline-subtle' : 'hairline-gold'} />
    </div>
  )
}

interface ChapterRailProps {
  activeScene: SceneId
  onNavigate: (id: string) => void
}

/**
 * Desktop vertical chapter progress rail using Warm Sand defaults, Muted Bronze hairlines,
 * and Antique Gold active states.
 */
export function ChapterRail({ activeScene, onNavigate }: ChapterRailProps) {
  return (
    <aside
      aria-label="Chapter progress"
      className="hidden xl:flex fixed right-6 top-1/2 -translate-y-1/2 z-30 flex-col items-end gap-2.5 select-none"
    >
      {CHAPTER_INDEX_ITEMS.map((item) => {
        const isActive = activeScene === item.id
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigate(item.id)}
            aria-label={`Jump to chapter ${item.roman}: ${item.fullLabel}`}
            aria-current={isActive ? 'true' : undefined}
            className="group flex items-center gap-2.5 py-1 cursor-pointer focus-visible:outline-none"
          >
            <span
              className={`font-mono-meta text-[10px] tracking-[0.16em] uppercase transition-all duration-300 ${
                isActive
                  ? 'opacity-100 translate-x-0 text-[#E4CC96]'
                  : 'opacity-0 translate-x-1.5 text-[#9A8C70] group-hover:opacity-100 group-hover:translate-x-0'
              }`}
            >
              {item.shortLabel}
            </span>
            <span
              className={`font-mono-meta text-[10px] tracking-[0.12em] transition-colors ${
                isActive ? 'text-[#B68D45] font-semibold' : 'text-[#9A8C70] group-hover:text-[#E4CC96]'
              }`}
            >
              {item.roman}
            </span>
            <span
              aria-hidden="true"
              className={`h-[1.5px] transition-all duration-300 ${
                isActive
                  ? 'w-7 bg-[#B68D45]'
                  : 'w-2.5 bg-[#80643B]/45 group-hover:w-5 group-hover:bg-[#B68D45]/80'
              }`}
            />
          </button>
        )
      })}
    </aside>
  )
}
