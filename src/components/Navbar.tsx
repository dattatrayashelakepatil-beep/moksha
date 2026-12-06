import { useEffect, useState } from 'react'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import type { FestivalConfigData } from '../config/festivalData'
import type { SceneId } from '../engine/types'
import { CHAPTER_INDEX_ITEMS } from '../config/chapters'

interface NavbarProps {
  festival: FestivalConfigData
  activeScene: SceneId
  onNavigate: (targetId: string) => void
  onMenuOpenChange?: (open: boolean) => void
}

const DESKTOP_QUICK_LINKS: { id: SceneId; label: string }[] = [
  { id: 'universe', label: 'Decade' },
  { id: 'arenas', label: 'Arenas' },
  { id: 'guests', label: 'Guests' },
  { id: 'partners', label: 'Partners' },
  { id: 'legacy', label: 'Voices' },
]

export function Navbar({ festival, activeScene, onNavigate, onMenuOpenChange }: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    onMenuOpenChange?.(menuOpen)
  }, [menuOpen, onMenuOpenChange])

  useEffect(() => {
    if (!menuOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [menuOpen])

  const handleLink = (id: string) => {
    setMenuOpen(false)
    onNavigate(id)
  }

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-40 safe-top transition-all duration-300 ${
          scrolled
            ? 'bg-[#080604]/95 border-b border-[#A98743]/32 py-2.5 sm:py-3'
            : 'bg-gradient-to-b from-[#080604]/90 via-[#080604]/44 to-transparent py-3.5 sm:py-5'
        }`}
      >
        <div className="container-editorial px-3.5 sm:px-8 lg:px-14 flex items-center justify-between gap-2 sm:gap-8">
          {/* Left: Clean Single-Element Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleLink('hero')}
            className="text-left shrink-0 cursor-pointer min-h-[44px] inline-flex items-center"
          >
            <span className="font-display text-lg sm:text-xl font-medium tracking-[0.12em] text-[#FFF0D6] whitespace-nowrap leading-none">
              MOKSHA <span className="text-gold">{festival.edition.roman}</span>
            </span>
          </button>

          {/* Center: Single-Line Desktop Navigation (Manrope) */}
          <nav
            aria-label="Primary chapters"
            className="hidden lg:flex items-center gap-7 text-sm font-medium tracking-[0.02em]"
          >
            {DESKTOP_QUICK_LINKS.map((item) => {
              const isActive = activeScene === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleLink(item.id)}
                  aria-current={isActive ? 'location' : undefined}
                  className={`whitespace-nowrap shrink-0 py-2 transition-colors duration-150 cursor-pointer relative ${
                    isActive ? 'text-[#FFF0D6] font-semibold' : 'text-[#D8C5A5] hover:text-[#FFF0D6]'
                  }`}
                >
                  {item.label}
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-0 bottom-0 h-px bg-[#E8C98D] transition-opacity duration-150 ${
                      isActive ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                </button>
              )
            })}
          </nav>

          {/* Right: Single Primary Antique Gold Action + Quiet Index Trigger */}
          <div className="flex items-center gap-2 sm:gap-5 shrink-0">
            <a
              href={festival.links.registerUrl}
              onClick={(e) => {
                if (festival.links.registerUrl.startsWith('#')) {
                  e.preventDefault()
                  handleLink('excited')
                }
              }}
              className="btn-primary-gold rounded-[3px] px-3 sm:px-5 py-2 text-xs sm:text-sm font-bold tracking-[0.02em] min-h-[42px] whitespace-nowrap shrink-0"
            >
              <span>Register</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </a>

            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#D8C5A5] hover:text-[#FFF0D6] transition-colors duration-150 min-h-[44px] min-w-[44px] justify-center cursor-pointer shrink-0 whitespace-nowrap"
              aria-label="Open full chapter index"
              aria-expanded={menuOpen}
            >
              <Menu className="w-4 h-4 shrink-0 text-[#F2A33A]" />
              <span className="hidden sm:inline">Index</span>
            </button>
          </div>
        </div>
      </header>

      {/* Full-Screen Editorial Chapter Index Overlay */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#080604] flex flex-col justify-between p-5 sm:p-10 lg:p-12 overflow-y-auto safe-top safe-bottom"
          role="dialog"
          aria-modal="true"
          aria-label="Festival chapter index"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMenuOpen(false)
          }}
        >
          <div className="relative z-10 flex items-center justify-between max-w-6xl mx-auto w-full gap-4 pb-4 border-b border-[#A98743]/35">
            <span className="font-display text-xl sm:text-2xl font-medium tracking-[0.12em] text-[#FFF0D6] whitespace-nowrap">
              MOKSHA <span className="text-gold">{festival.edition.roman}</span>
            </span>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="inline-flex items-center gap-2 text-sm font-medium text-[#D8C5A5] hover:text-[#FFF0D6] min-h-[44px] px-3 cursor-pointer shrink-0 transition-colors"
              aria-label="Close chapter index"
            >
              <span>Close</span>
              <X className="w-5 h-5 text-[#E8C98D]" />
            </button>
          </div>

          <nav className="relative z-10 max-w-6xl mx-auto w-full my-auto py-8">
            <p className="type-meta text-[#E8C98D] mb-6">
              Index
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-1">
              {CHAPTER_INDEX_ITEMS.map((item) => {
                const isActive = activeScene === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleLink(item.id)}
                    aria-current={isActive ? 'location' : undefined}
                    className={`group flex items-center justify-between gap-4 py-3.5 text-left border-b transition-colors cursor-pointer min-h-[54px] ${
                      isActive
                        ? 'border-[#E8C98D]'
                        : 'border-[#A98743]/28 hover:border-[#E8C98D]/70'
                    }`}
                  >
                    <span className="flex items-baseline gap-4 min-w-0">
                      <span className="type-meta text-[#E8C98D] w-8 shrink-0">
                        {item.roman}
                      </span>
                      <span
                        className={`type-subheading transition-all duration-200 truncate ${
                          isActive
                            ? 'text-[#E8C98D]'
                            : 'text-[#FFF0D6] group-hover:text-[#E8C98D] group-hover:translate-x-1.5'
                        }`}
                      >
                        {item.fullLabel}
                      </span>
                    </span>
                    <ArrowUpRight
                      className={`w-4 h-4 shrink-0 transition-all duration-200 ${
                        isActive
                          ? 'text-[#E8C98D] opacity-100'
                          : 'text-[#E8C98D] opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0'
                      }`}
                    />
                  </button>
                )
              })}
            </div>
          </nav>

          <div className="relative z-10 max-w-6xl mx-auto w-full flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 type-meta text-[#D8C5A5] pt-5 border-t border-[#A98743]/35">
            <span>NIT Agartala</span>
            <a
              href={`mailto:${festival.links.contactEmail}`}
              className="text-[#FFF0D6] hover:text-[#E8C98D] transition-colors"
            >
              {festival.links.contactEmail}
            </a>
          </div>
        </div>
      )}
    </>
  )
}
