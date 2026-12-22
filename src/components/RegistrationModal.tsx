import { useEffect, useRef } from 'react'
import { ArrowRight, Ticket, Trophy, X } from 'lucide-react'
import type { FestivalConfigData } from '../config/festivalData'
import { useRouter } from '../router/RouterContext'
import { soundEngine } from '../engine/SoundEngine'
import { MokshaButton } from './ui/MokshaButton'

interface RegistrationModalProps {
  open: boolean
  onClose: () => void
  festival: FestivalConfigData
  onOpenChange?: (open: boolean) => void
}

/**
 * Authoritative two-choice registration selector modal:
 * 1) COMPETITION REGISTRATION -> /competitions
 * 2) FEST PASSES -> /register/passes
 */
export function RegistrationModal({
  open,
  onClose,
  festival,
  onOpenChange,
}: RegistrationModalProps) {
  const { navigate } = useRouter()
  const panelRef = useRef<HTMLDivElement | null>(null)
  const restoreFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    onOpenChange?.(open)
  }, [open, onOpenChange])

  useEffect(() => {
    if (!open) return undefined

    restoreFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null

    const focusTimer = window.requestAnimationFrame(() => {
      panelRef.current?.querySelector<HTMLElement>('button')?.focus()
    })

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
        return
      }
      if (e.key !== 'Tab') return

      const panel = panelRef.current
      if (!panel) return
      const focusable = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])'
        )
      ).filter((node) => node.offsetParent !== null)

      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      window.cancelAnimationFrame(focusTimer)
      document.removeEventListener('keydown', onKeyDown)
      restoreFocusRef.current?.focus?.()
    }
  }, [open, onClose])

  if (!open) return null

  const choose = (route: string) => {
    soundEngine.playUiCue('cta')
    onClose()
    navigate(route)
  }

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center overflow-y-auto bg-[#080604]/95 p-4 backdrop-blur-[4px] sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      data-testid="registration-modal"
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="registration-modal-title"
        className="editorial-surface relative my-auto w-full max-w-3xl rounded-sm p-6 sm:p-9"
      >
        <MokshaButton
          variant="icon"
          size="sm"
          onClick={onClose}
          aria-label="Close registration dialog"
          className="absolute top-4 right-4 sm:top-5 sm:right-5"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </MokshaButton>

        <p className="type-meta text-[#FFC15A] pr-10">
          {festival.edition.title} · NIT Agartala
        </p>

        <h2
          id="registration-modal-title"
          className="mt-2 font-display text-2xl sm:text-3xl text-[#FFF0D6]"
        >
          Choose Your Registration Path
        </h2>

        <p className="mt-2 font-body text-sm text-[#D8C5A5]/85">
          Select whether you are registering to compete in MOKSHA X events or obtaining visitor
          fest passes.
        </p>

        <div className="mt-7 grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* CHOICE 1 — COMPETITION REGISTRATION */}
          <div className="rounded-sm border border-[#A98743]/35 bg-[#0D0A08] p-6 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-sm border border-[#E8C98D]/40 bg-[#18120D] flex items-center justify-center text-[#FFC15A]">
                <Trophy className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="type-meta text-[#E8C98D]">Choice 01</p>
              <h3 className="font-display text-xl text-[#FFF0D6]">
                COMPETITION REGISTRATION
              </h3>
              <p className="font-body text-sm text-[#D8C5A5]/85 leading-relaxed">
                Explore competitions and register to participate.
              </p>
            </div>

            <MokshaButton
              variant="secondary"
              size="md"
              onClick={() => choose('/competitions')}
              className="w-full uppercase tracking-[0.12em] text-xs"
            >
              EXPLORE COMPETITIONS <ArrowRight className="w-4 h-4 ml-1.5" aria-hidden="true" />
            </MokshaButton>
          </div>

          {/* CHOICE 2 — FEST PASSES */}
          <div className="rounded-sm border border-[#D95C18]/45 bg-[#120B08] p-6 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-sm border border-[#D95C18]/50 bg-[#1D100A] flex items-center justify-center text-[#FFC15A]">
                <Ticket className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="type-meta text-[#FFC15A]">Choice 02</p>
              <h3 className="font-display text-xl text-[#FFF0D6]">
                FEST PASSES
              </h3>
              <p className="font-body text-sm text-[#D8C5A5]/85 leading-relaxed">
                Get access to MOKSHA X as a festival visitor.
              </p>
            </div>

            <MokshaButton
              variant="primary"
              size="md"
              onClick={() => choose('/register/passes')}
              className="w-full uppercase tracking-[0.12em] text-xs"
            >
              GET FEST PASSES <ArrowRight className="w-4 h-4 ml-1.5" aria-hidden="true" />
            </MokshaButton>
          </div>
        </div>
      </div>
    </div>
  )
}
