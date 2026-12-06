import { useEffect, useState, type CSSProperties } from 'react'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import type { FestivalConfigData } from '../config/festivalData'
import type { SceneId } from '../engine/types'
import { CHAPTER_INDEX_ITEMS } from '../config/chapters'
import { soundEngine } from '../engine/SoundEngine'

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

const ROLLING_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'
const ROLLING_TRANSITION = `transform 0.75s ${ROLLING_EASE}, opacity 0.75s ${ROLLING_EASE}, filter 0.75s ${ROLLING_EASE}`

export function RollingBrandLogo({ roman = 'X' }: { roman?: string }) {
  const [step, setStep] = useState<{ active: number; exiting: number | null }>({
    active: 0,
    exiting: null,
  })
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (paused) return undefined
    const timer = window.setInterval(() => {
      setStep((prev) => ({
        active: (prev.active + 1) % 3,
        exiting: prev.active,
      }))
    }, 3200)
    return () => window.clearInterval(timer)
  }, [paused])

  const getLayerStyle = (index: number): CSSProperties => {
    const isActive = step.active === index
    const isExiting = step.exiting === index
    if (isActive) {
      return {
        transform: 'translateY(0%)',
        opacity: 1,
        filter: 'blur(0px)',
        transition: ROLLING_TRANSITION,
      }
    }
    if (isExiting) {
      return {
        transform: 'translateY(-100%)',
        opacity: 0,
        filter: 'blur(4px)',
        transition: ROLLING_TRANSITION,
      }
    }
    return {
      transform: 'translateY(100%)',
      opacity: 0,
      filter: 'blur(4px)',
      transition: 'none',
    }
  }

  return (
    <span
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      data-rolling-logo="true"
      data-active-index={step.active}
      className="relative inline-flex items-center h-10 md:h-12 min-w-[180px] overflow-hidden text-[#e6cc93] drop-shadow-[0_0_12px_rgba(212,175,55,0.3)] select-none"
    >
      {/* Screen-reader accessible label */}
      <span className="sr-only">MOKSHA {roman}</span>

      {/* State 1: Regal Editorial Serif (Cinzel + italicized larger serif X) */}
      <span
        aria-hidden="true"
        data-logo-state="0"
        style={{
          ...getLayerStyle(0),
          fontFamily: "'Cinzel', serif",
        }}
        className="absolute inset-0 flex items-center gap-2 text-lg sm:text-xl font-medium uppercase tracking-[0.14em] text-[#e6cc93] whitespace-nowrap leading-none will-change-[transform,opacity,filter]"
      >
        <span>MOKSHA</span>
        <span
          style={{ fontFamily: "'Cinzel', Georgia, serif" }}
          className="italic text-[1.15em] font-semibold tracking-normal text-[#e6cc93] leading-none"
        >
          {roman}
        </span>
      </span>

      {/* State 2: Modern Devanagari-Inspired Display (Yatra One + shirorekha top bar + stylized X) */}
      <span
        aria-hidden="true"
        data-logo-state="1"
        style={getLayerStyle(1)}
        className="absolute inset-0 flex items-center gap-2 text-lg sm:text-xl text-[#e6cc93] whitespace-nowrap leading-none will-change-[transform,opacity,filter]"
      >
        <span
          style={{ fontFamily: "'Yatra One', system-ui, sans-serif" }}
          className="border-t border-[#e6cc93]/80 pt-0.5 tracking-[0.06em] uppercase text-[#e6cc93] leading-none"
        >
          MOKSHA
        </span>
        <span
          style={{ fontFamily: "'Yatra One', 'Cinzel', serif" }}
          className="italic text-[1.12em] tracking-normal text-[#e6cc93] leading-none"
        >
          {roman}
        </span>
      </span>

      {/* State 3: Modern Minimalist Hindi Devanagari (Noto Serif Devanagari मोक्ष + refined italic serif X) */}
      <span
        aria-hidden="true"
        data-logo-state="2"
        style={getLayerStyle(2)}
        className="absolute inset-0 flex items-center gap-2.5 text-lg sm:text-xl text-[#e6cc93] whitespace-nowrap leading-none will-change-[transform,opacity,filter]"
      >
        <span
          style={{ fontFamily: "'Noto Serif Devanagari', serif" }}
          className="font-normal tracking-[0.04em] text-[1.08em] text-[#e6cc93] leading-none"
        >
          मोक्ष
        </span>
        <span
          style={{ fontFamily: "'Cinzel', Georgia, serif" }}
          className="italic text-[1.15em] font-medium tracking-normal text-[#e6cc93] leading-none"
        >
          {roman}
        </span>
      </span>
    </span>
  )
}

export function Navbar({ festival, activeScene, onNavigate, onMenuOpenChange }: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(() => soundEngine.isEnabled())
  const [volume, setVolume] = useState(() => soundEngine.getVolume())

  useEffect(() => {
    return soundEngine.subscribe(() => {
      setSoundEnabled(soundEngine.isEnabled())
      setVolume(soundEngine.getVolume())
    })
  }, [])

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
          {/* Left: 3-Font Rolling Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleLink('hero')}
            aria-label={`MOKSHA ${festival.edition.roman} — Return to top`}
            className="text-left shrink-0 cursor-pointer min-h-[44px] inline-flex items-center"
          >
            <RollingBrandLogo roman={festival.edition.roman} />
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

          {/* Right: Minimal Sound Control (Sound ON/OFF + Master Volume) + Register CTA + Index Trigger */}
          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            <div
              className="flex items-center gap-2 rounded-[3px] border border-[#A98743]/40 bg-[#080604]/80 px-2.5 py-0.5 transition-colors duration-150 hover:border-[#E8C98D]/75"
              data-nav-audio-control="true"
              data-sound-state={soundEnabled ? 'on' : 'off'}
            >
              <button
                type="button"
                onClick={() => void soundEngine.toggle()}
                aria-pressed={soundEnabled}
                aria-label={soundEnabled ? 'Sound On — click to mute' : 'Sound Off — click to enable sound'}
                className="inline-flex min-h-[38px] items-center justify-center gap-2 type-meta font-medium text-[#FFF0D6] hover:text-[#E8C98D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="flex h-3.5 w-3.5 items-end justify-center gap-[2px]" aria-hidden="true">
                  <span
                    className={`w-[2px] rounded-full transition-all duration-300 ${
                      soundEnabled ? 'audio-bar-1 bg-[#F2A33A] h-full' : 'bg-[#D8C5A5]/50 h-[4px]'
                    }`}
                  />
                  <span
                    className={`w-[2px] rounded-full transition-all duration-300 ${
                      soundEnabled ? 'audio-bar-2 bg-[#E8C98D] h-full' : 'bg-[#D8C5A5]/50 h-[7px]'
                    }`}
                  />
                  <span
                    className={`w-[2px] rounded-full transition-all duration-300 ${
                      soundEnabled ? 'audio-bar-3 bg-[#F2A33A] h-full' : 'bg-[#D8C5A5]/50 h-[4px]'
                    }`}
                  />
                </span>
                <span className="hidden sm:inline">{soundEnabled ? 'Sound On' : 'Sound Off'}</span>
              </button>

              {soundEnabled && (
                <input
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.05}
                  value={volume}
                  onChange={(e) => soundEngine.setVolume(Number(e.target.value))}
                  aria-label="Master volume"
                  className="h-1 w-14 sm:w-16 cursor-pointer appearance-none rounded-full bg-[#A98743]/35 accent-[#E8C98D]"
                />
              )}
            </div>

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
