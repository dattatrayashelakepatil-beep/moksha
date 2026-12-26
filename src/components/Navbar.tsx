import { useEffect, useState } from 'react'
import { ArrowUpRight, Bookmark, Feather, Menu, Volume2, VolumeX, X } from 'lucide-react'
import type { FestivalConfigData } from '../config/festivalData'
import { soundEngine } from '../engine/SoundEngine'
import { useRouter } from '../router/RouterContext'
import { MokshaButton } from './ui/MokshaButton'

interface NavbarProps {
  festival: FestivalConfigData
  activeSection: string
  planCount: number
  onNavigate: (id: string) => void
  onMenuOpenChange?: (open: boolean) => void
  onRegisterClick?: () => void
  onOpenPlan?: () => void
  onOpenIndex?: () => void
  onFlyBirdClick?: () => void
  flyBirdAvailable?: boolean
}

const NAV_LINKS: { id: string; label: string; route?: string }[] = [
  { id: 'about', label: 'About' },
  { id: 'events', label: 'Events' },
  { id: 'artists', label: 'Artists' },
  { id: 'legacy', label: 'Legacy' },
  { id: 'gallery', label: 'Gallery' },
  { id: 'visit', label: 'Visit' },
]

export function RollingBrandLogo({ roman = 'X' }: { roman?: string }) {
  return (
    <span className="font-display text-sm sm:text-base font-medium tracking-[0.2em] text-[#FFF0D6]">
      MOKSHA <span className="text-gold">{roman}</span>
    </span>
  )
}

export function Navbar({
  festival,
  activeSection,
  planCount,
  onNavigate,
  onMenuOpenChange,
  onRegisterClick,
  onOpenPlan,
  onOpenIndex,
  onFlyBirdClick,
  flyBirdAvailable = false,
}: NavbarProps) {
  const { pathname, navigate } = useRouter()
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(() => soundEngine.isEnabled())

  useEffect(() => {
    return soundEngine.subscribe(() => setSoundEnabled(soundEngine.isEnabled()))
  }, [])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && menuOpen) {
        onMenuOpenChange?.(false)
        setMenuOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [menuOpen, onMenuOpenChange])

  const setMenuState = (open: boolean) => {
    onMenuOpenChange?.(open)
    setMenuOpen(open)
  }

  const handleNavItem = (item: { id: string; route?: string }) => {
    setMenuState(false)
    if (pathname === '/') {
      onNavigate(item.id)
    } else if (item.route && (pathname.startsWith(item.route) || item.route === '/merchandise' || item.route === '/competitions')) {
      navigate(item.route)
    } else {
      navigate('/', { scrollToId: item.id })
    }
  }

  const handleHome = () => {
    setMenuState(false)
    if (pathname === '/') {
      onNavigate('hero')
    } else {
      navigate('/')
    }
  }

  return (
    <>
      <header
        className={`fixed top-0 inset-x-0 z-40 transition-colors duration-200 border-b ${
          scrolled || pathname !== '/'
            ? 'bg-[#0C0806]/78 backdrop-blur-md border-[#A98743]/22'
            : 'bg-[#080604]/28 backdrop-blur-[4px] border-[#A98743]/12'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-10 h-16 flex items-center justify-between gap-3">
          {/* Left: MOKSHA X Identity */}
          <button
            type="button"
            onClick={handleHome}
            aria-label="MOKSHA X — Return to homepage"
            className="font-display text-sm sm:text-base font-medium tracking-[0.2em] text-[#FFF0D6] hover:text-[#E8C98D] transition-colors cursor-pointer shrink-0 py-2"
          >
            MOKSHA <span className="text-gold">{festival.edition.roman}</span>
          </button>

          {/* Centre: Desktop Navigation */}
          <nav aria-label="Primary navigation" className="hidden xl:flex items-center gap-6">
            {onOpenIndex && pathname === '/' && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiCue('chapter')
                  onOpenIndex()
                }}
                className="moksha-btn-nav text-xs uppercase tracking-[0.14em] text-[#FFC15A]"
              >
                Index
              </button>
            )}
            {NAV_LINKS.map((item) => {
              const isActive =
                (pathname === '/' && activeSection === item.id) ||
                (item.route && pathname.startsWith(item.route))
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavItem(item)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`moksha-btn-nav text-xs uppercase tracking-[0.14em] ${
                    isActive ? 'is-active' : ''
                  }`}
                >
                  {item.label}
                </button>
              )
            })}
          </nav>

          {/* Right: Fly Bird + My Plan + Persistent Register CTA + Sound + Mobile Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {onFlyBirdClick && flyBirdAvailable && (
              <MokshaButton
                variant="special"
                size="sm"
                onClick={() => {
                  soundEngine.playUiCue('chapter')
                  onFlyBirdClick()
                }}
                title="Launch interactive 3D Phoenix flight experience"
                className="hidden md:inline-flex min-h-[38px] px-3 uppercase tracking-[0.12em] text-[11px]"
              >
                <Feather className="w-3.5 h-3.5 text-[#FFC15A]" aria-hidden="true" />
                <span>Fly the Bird</span>
              </MokshaButton>
            )}

            {onOpenPlan && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiCue('cta')
                  onOpenPlan()
                }}
                aria-label={`Open My Plan (${planCount} saved)`}
                className="moksha-btn-secondary min-h-[38px] px-2.5 text-xs"
              >
                <Bookmark
                  className={`w-4 h-4 ${planCount > 0 ? 'text-[#E6A93C] fill-[#E6A93C]/25' : 'text-[#D8C5A5]'}`}
                  aria-hidden="true"
                />
                <span className="type-meta text-[#E6A93C] tabular-nums">{planCount}</span>
              </button>
            )}

            {onRegisterClick && (
              <MokshaButton
                variant="primary"
                size="sm"
                onClick={() => {
                  soundEngine.playUiCue('cta')
                  onRegisterClick()
                }}
                className="uppercase tracking-[0.12em] text-[11px] sm:text-xs px-3.5 sm:px-4 min-h-[38px]"
              >
                Register
              </MokshaButton>
            )}

            <button
              type="button"
              onClick={() => void soundEngine.toggle()}
              aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}
              aria-pressed={soundEnabled}
              className="inline-flex moksha-btn-icon h-[38px] w-[38px] min-h-[38px] min-w-[38px]"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-[#E6A93C]" aria-hidden="true" />
              ) : (
                <VolumeX className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMenuState(!menuOpen)}
              aria-expanded={menuOpen}
              aria-label="Open navigation menu"
              className="xl:hidden moksha-btn-icon h-10 w-10 min-h-[40px] min-w-[40px]"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Compact Navigation Drawer */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-[130] bg-[#0A0705]/86 backdrop-blur-xl flex flex-col justify-between p-5 sm:p-8 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/[0.09]">
            <span className="font-display text-base font-medium tracking-[0.2em] text-[#FFF0D6]">
              MOKSHA <span className="text-gold">{festival.edition.roman}</span>
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void soundEngine.toggle()}
                aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}
                aria-pressed={soundEnabled}
                className="inline-flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] rounded-[5px] text-[#D8C5A5] hover:text-[#FFF0D6] cursor-pointer"
              >
                {soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-[#E6A93C]" aria-hidden="true" />
                ) : (
                  <VolumeX className="w-4 h-4" aria-hidden="true" />
                )}
              </button>

              <MokshaButton
                variant="icon"
                size="sm"
                onClick={() => setMenuState(false)}
                aria-label="Close navigation menu"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </MokshaButton>
            </div>
          </div>

          <nav className="my-auto py-6 divide-y divide-white/[0.09]">
            {onOpenIndex && pathname === '/' && (
              <button
                type="button"
                onClick={() => {
                  setMenuState(false)
                  soundEngine.playUiCue('chapter')
                  onOpenIndex()
                }}
                className="w-full flex items-center justify-between py-4 text-left min-h-[52px] cursor-pointer"
              >
                <span className="font-display text-xl sm:text-2xl text-[#FFC15A]">
                  MOKSHA X Index
                </span>
                <ArrowUpRight className="w-4 h-4 text-[#FFC15A]" aria-hidden="true" />
              </button>
            )}
            {NAV_LINKS.map((item) => {
              const isActive = pathname === '/' && activeSection === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavItem(item)}
                  className="w-full flex items-center justify-between py-4 text-left min-h-[52px] cursor-pointer"
                >
                  <span
                    className={`font-display text-xl sm:text-2xl transition-colors ${
                      isActive ? 'text-[#E6A93C]' : 'text-[#FFF0D6]'
                    }`}
                  >
                    {item.label}
                  </span>
                  <ArrowUpRight className="w-4 h-4 text-[#E8C98D]" aria-hidden="true" />
                </button>
              )
            })}

            {onFlyBirdClick && flyBirdAvailable && (
              <button
                type="button"
                onClick={() => {
                  setMenuState(false)
                  soundEngine.playUiCue('chapter')
                  onFlyBirdClick()
                }}
                className="w-full flex items-center justify-between py-4 text-left min-h-[52px] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5 font-display text-xl text-[#FFC15A]">
                  <Feather className="w-5 h-5" aria-hidden="true" />
                  Fly the Moksha Bird
                </span>
                <ArrowUpRight className="w-4 h-4 text-[#FFC15A]" aria-hidden="true" />
              </button>
            )}
          </nav>

          <div className="pt-4 border-t border-white/[0.09] flex items-center justify-between gap-3">
            {onOpenPlan && (
              <MokshaButton
                variant="secondary"
                size="md"
                onClick={() => {
                  setMenuState(false)
                  onOpenPlan()
                }}
              >
                My Plan ({planCount})
              </MokshaButton>
            )}
            {onRegisterClick && (
              <MokshaButton
                variant="primary"
                size="md"
                onClick={() => {
                  setMenuState(false)
                  onRegisterClick()
                }}
                className="uppercase"
              >
                Register
              </MokshaButton>
            )}
          </div>
        </div>
      )}
    </>
  )
}
