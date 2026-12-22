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
  onFlyBirdClick?: () => void
  flyBirdAvailable?: boolean
}

const NAV_LINKS: { id: string; label: string; route?: string }[] = [
  { id: 'scale', label: 'Scale' },
  { id: 'merchandise', label: 'Merchandise', route: '/merchandise' },
  { id: 'events', label: 'Events' },
  { id: 'competitions', label: 'Competitions', route: '/competitions' },
  { id: 'artists', label: 'Artists' },
  { id: 'gallery', label: 'Gallery' },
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
            ? 'bg-[#08080A]/92 backdrop-blur-[10px] border-white/[0.09]'
            : 'bg-[#08080A]/45 backdrop-blur-[4px] border-white/[0.06]'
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
                  className={`relative py-2 font-body text-xs uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                    isActive
                      ? 'text-[#FFF0D6]'
                      : 'text-[#D8C5A5]/80 hover:text-[#FFF0D6]'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-0.5 h-[1.5px] bg-[#E85D1A]"
                    />
                  )}
                </button>
              )
            })}
          </nav>

          {/* Right: Fly Bird + My Plan + Persistent Register CTA + Sound + Mobile Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {onFlyBirdClick && flyBirdAvailable && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiCue('chapter')
                  onFlyBirdClick()
                }}
                title="Launch interactive 3D Phoenix flight experience"
                className="hidden md:inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-sm border border-[#E8C98D]/35 bg-[#15100C]/85 text-[#E8C98D] hover:text-[#FFF0D6] hover:border-[#FFC15A]/70 transition-colors cursor-pointer"
              >
                <Feather className="w-3.5 h-3.5 text-[#FFC15A]" aria-hidden="true" />
                <span className="font-mono text-[11px] uppercase tracking-[0.12em]">
                  Fly the Bird
                </span>
              </button>
            )}

            {onOpenPlan && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiCue('cta')
                  onOpenPlan()
                }}
                aria-label={`Open My Plan (${planCount} saved)`}
                className="relative inline-flex items-center gap-1.5 min-h-[44px] px-2.5 rounded-md text-[#FFF0D6] hover:bg-white/[0.06] transition-colors cursor-pointer"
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
                className="uppercase tracking-[0.12em] text-[11px] sm:text-xs px-3.5 sm:px-4 min-h-[40px]"
              >
                Register
              </MokshaButton>
            )}

            <button
              type="button"
              onClick={() => void soundEngine.toggle()}
              aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}
              aria-pressed={soundEnabled}
              className="hidden sm:inline-flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] rounded-md text-[#D8C5A5] hover:text-[#FFF0D6] hover:bg-white/[0.06] transition-colors cursor-pointer"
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
              className="xl:hidden inline-flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] rounded-md text-[#FFF0D6] hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Compact Navigation Drawer */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#08080A]/96 backdrop-blur-[10px] flex flex-col justify-between p-5 sm:p-8 overflow-y-auto"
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
                className="inline-flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] rounded-md text-[#D8C5A5] hover:text-[#FFF0D6]"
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
