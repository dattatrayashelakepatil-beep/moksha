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
  { id: 'universe', label: 'The Decade' },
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
        className={`fixed inset-x-0 top-0 z-40 safe-top transition-all duration-400 ${
          scrolled
            ? 'bg-[#070912]/94 border-b border-[#FFB84A]/15 py-2.5 sm:py-3'
            : 'bg-gradient-to-b from-[#070912]/84 via-[#070912]/38 to-transparent py-3.5 sm:py-5'
        }`}
      >
        <div className="container-editorial px-4 sm:px-8 lg:px-14 flex items-center justify-between gap-3">
          {/* Left: Brand Monogram & Wordmark */}
          <button
            type="button"
            onClick={() => handleLink('hero')}
            className="flex items-center gap-3 text-left shrink-0 cursor-pointer group min-h-[44px]"
          >
            <span
              aria-hidden="true"
              className="hidden sm:inline-flex w-8 h-8 rounded-full border border-amber-300/35 bg-[#070a1b] items-center justify-center font-display text-xs text-amber-200 group-hover:border-amber-200/75 transition-colors"
            >
              {festival.edition.roman}
            </span>
            <span className="flex flex-col">
              <span className="font-display text-sm sm:text-[17px] tracking-[0.2em] text-[#f5efe6] group-hover:text-[#fff3cf] transition-colors whitespace-nowrap leading-none">
                {festival.edition.title}
              </span>
              <span className="text-[9px] tracking-[0.3em] uppercase text-amber-200/65 whitespace-nowrap mt-1">
                NIT Agartala · 10th Edition
              </span>
            </span>
          </button>

          {/* Center: Single-Line Desktop Navigation */}
          <nav
            aria-label="Primary chapters"
            className="hidden lg:flex items-center gap-7 text-[11px] tracking-[0.22em] uppercase"
          >
            {DESKTOP_QUICK_LINKS.map((item) => {
              const isActive = activeScene === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleLink(item.id)}
                  className={`whitespace-nowrap shrink-0 py-2 transition-colors cursor-pointer relative ${
                    isActive ? 'text-[#fff3cf]' : 'text-[#c9c5bc]/75 hover:text-[#f5efe6]'
                  }`}
                >
                  {item.label}
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-amber-300 to-transparent transition-opacity duration-300 ${
                      isActive ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                </button>
              )
            })}
          </nav>

          {/* Right: Register CTA + Index Trigger */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <a
              href={festival.links.registerUrl}
              onClick={(e) => {
                if (festival.links.registerUrl.startsWith('#')) {
                  e.preventDefault()
                  handleLink('excited')
                }
              }}
              className="btn-primary-gold rounded-full px-3.5 sm:px-5 py-2 text-[10px] sm:text-[11px] font-medium tracking-[0.2em] uppercase min-h-[44px] whitespace-nowrap shrink-0"
            >
              <span>Register</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            </a>

            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="btn-secondary-editorial rounded-full text-[10px] sm:text-[11px] tracking-[0.2em] uppercase min-h-[44px] min-w-[44px] px-3 sm:px-4 cursor-pointer shrink-0 whitespace-nowrap"
              aria-label="Open full chapter index"
              aria-expanded={menuOpen}
            >
              <Menu className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Index</span>
            </button>
          </div>
        </div>
      </header>

      {/* Full-Screen Editorial Chapter Index Overlay */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#070912]/97 flex flex-col justify-between p-5 sm:p-10 lg:p-12 overflow-y-auto safe-top safe-bottom"
          role="dialog"
          aria-modal="true"
          aria-label="Festival chapter index"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMenuOpen(false)
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-x-0 bottom-0 h-80 opacity-40"
            style={{
              background:
                'radial-gradient(ellipse at 50% 100%, rgba(255,96,41,0.22), rgba(66,20,33,0.34) 48%, transparent 74%)',
            }}
          />

          <div className="relative z-10 flex items-center justify-between max-w-6xl mx-auto w-full gap-4 pb-4 border-b border-white/10">
            <div className="flex items-baseline gap-3 min-w-0">
              <span className="font-display text-lg sm:text-xl tracking-[0.2em] text-[#fff3cf] whitespace-nowrap">
                {festival.edition.title}
              </span>
              <span className="text-[10px] sm:text-[11px] tracking-[0.28em] uppercase text-[#8b91a6] hidden sm:inline whitespace-nowrap">
                {festival.edition.subtitle} · NIT Agartala
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="inline-flex items-center gap-2 text-xs tracking-[0.22em] uppercase text-[#c9c5bc] hover:text-[#fff3cf] min-h-[44px] px-3 cursor-pointer shrink-0 transition-colors"
              aria-label="Close chapter index"
            >
              <span>Close</span>
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="relative z-10 max-w-6xl mx-auto w-full my-auto py-8">
            <p className="text-[10px] sm:text-[11px] tracking-[0.34em] uppercase text-amber-300/80 mb-6">
              Programme Index · {festival.edition.tagline}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-1">
              {CHAPTER_INDEX_ITEMS.map((item) => {
                const isActive = activeScene === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleLink(item.id)}
                    className={`group flex items-center justify-between gap-4 py-3.5 text-left border-b transition-colors cursor-pointer min-h-[52px] ${
                      isActive
                        ? 'border-amber-300/55'
                        : 'border-white/10 hover:border-amber-300/40'
                    }`}
                  >
                    <span className="flex items-baseline gap-4 min-w-0">
                      <span className="font-editorial text-xs tracking-[0.2em] text-amber-300/70 w-7 shrink-0">
                        {item.roman}
                      </span>
                      <span
                        className={`font-editorial text-lg sm:text-2xl tracking-[0.04em] transition-all duration-300 truncate ${
                          isActive
                            ? 'text-[#fff3cf]'
                            : 'text-[#f5efe6]/85 group-hover:text-[#fff3cf] group-hover:translate-x-1.5'
                        }`}
                      >
                        {item.fullLabel}
                      </span>
                    </span>
                    <ArrowUpRight
                      className={`w-4 h-4 shrink-0 transition-all duration-300 ${
                        isActive
                          ? 'text-amber-300 opacity-100'
                          : 'text-amber-300/70 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0'
                      }`}
                    />
                  </button>
                )
              })}
            </div>
          </nav>

          <div className="relative z-10 max-w-6xl mx-auto w-full flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[10px] sm:text-xs tracking-[0.2em] uppercase text-[#8b91a6] pt-5 border-t border-white/10">
            <span>Gymkhana · Board of Cultural Committee · NIT Agartala</span>
            <a
              href={`mailto:${festival.links.contactEmail}`}
              className="text-amber-200/85 hover:text-[#fff3cf] transition-colors"
            >
              {festival.links.contactEmail}
            </a>
          </div>
        </div>
      )}
    </>
  )
}
