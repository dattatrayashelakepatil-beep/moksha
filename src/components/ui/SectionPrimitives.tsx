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
 * Standardised editorial chapter header used across MOKSHA X sections
 * to establish unmistakable typographic consistency while allowing bespoke section layouts.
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
        <div className="inline-flex items-center gap-3 text-[10px] sm:text-[11px] tracking-[0.34em] uppercase text-amber-200/80 mb-4">
          <span className="font-editorial text-amber-300/90">{index}</span>
          <span className="w-6 h-px bg-amber-300/40" aria-hidden="true" />
          <span>{kicker}</span>
        </div>
        <h2 className="font-editorial text-[clamp(1.85rem,4.4vw,3.45rem)] font-semibold leading-[1.1] tracking-[0.04em] text-[#f5efe6] text-balance">
          {title}
        </h2>
        {subtitle && (
          <p className="mt-4 font-serif-body italic text-lg sm:text-2xl text-amber-100/80 leading-relaxed">
            {subtitle}
          </p>
        )}
      </header>
    )
  }

  if (align === 'left') {
    return (
      <header className={`max-w-3xl ${className}`} data-reveal="up">
        <div className="inline-flex items-center gap-3 text-[10px] sm:text-[11px] tracking-[0.34em] uppercase text-amber-200/80 mb-3.5">
          <span className="font-editorial text-amber-300/90">{index}</span>
          <span className="w-6 h-px bg-amber-300/40" aria-hidden="true" />
          <span>{kicker}</span>
        </div>
        <h2 className="font-editorial text-[clamp(1.8rem,4.1vw,3.25rem)] font-semibold leading-[1.1] tracking-[0.04em] text-[#f5efe6] text-balance">
          {title}
        </h2>
        {subtitle && (
          <p className="mt-3 text-xs sm:text-sm tracking-[0.24em] uppercase text-indigo-200/80">
            {subtitle}
          </p>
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
        <div className="inline-flex items-center gap-3 text-[10px] sm:text-[11px] tracking-[0.34em] uppercase text-amber-200/80 mb-3.5">
          <span className="font-editorial text-amber-300/90">{index}</span>
          <span className="w-7 h-px bg-amber-300/40" aria-hidden="true" />
          <span>{kicker}</span>
        </div>
        <h2 className="font-editorial text-[clamp(1.85rem,4.3vw,3.4rem)] font-semibold leading-[1.09] tracking-[0.04em] text-[#f5efe6] text-balance">
          {title}
        </h2>
        {subtitle && (
          <p className="mt-3 font-serif-body italic text-lg sm:text-xl text-amber-100/80">
            {subtitle}
          </p>
        )}
      </div>

      {aside && (
        <div className="lg:col-span-5 xl:col-span-4 lg:pb-1">
          <div className="border-l border-amber-300/25 pl-4 sm:pl-5 text-sm text-[#c9c5bc]/85 leading-relaxed">
            {aside}
          </div>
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
 * Refined desktop-only vertical editorial chapter rail (xl+ screens)
 * giving instant spatial orientation across the 9-chapter festival experience.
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
              className={`text-[9px] tracking-[0.24em] uppercase transition-all duration-300 ${
                isActive
                  ? 'opacity-100 translate-x-0 text-amber-200'
                  : 'opacity-0 translate-x-1.5 text-slate-400 group-hover:opacity-100 group-hover:translate-x-0'
              }`}
            >
              {item.shortLabel}
            </span>
            <span
              className={`font-editorial text-[9px] tracking-[0.14em] transition-colors ${
                isActive ? 'text-amber-300' : 'text-slate-500 group-hover:text-slate-300'
              }`}
            >
              {item.roman}
            </span>
            <span
              aria-hidden="true"
              className={`h-px transition-all duration-300 ${
                isActive
                  ? 'w-7 bg-gradient-to-r from-amber-400 to-amber-100'
                  : 'w-2.5 bg-white/25 group-hover:w-5 group-hover:bg-amber-300/60'
              }`}
            />
          </button>
        )
      })}
    </aside>
  )
}
