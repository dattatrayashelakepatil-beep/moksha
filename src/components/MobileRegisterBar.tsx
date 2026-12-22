import { ArrowUpRight } from 'lucide-react'
import { soundEngine } from '../engine/SoundEngine'
import { MokshaButton } from './ui/MokshaButton'

interface MobileRegisterBarProps {
  visible: boolean
  onRegisterClick: () => void
}

/**
 * Persistent mobile bottom registration bar.
 * Respects safe-area-inset-bottom and stays hidden during intro/Phoenix flight overlays.
 */
export function MobileRegisterBar({ visible, onRegisterClick }: MobileRegisterBarProps) {
  if (!visible) return null

  return (
    <div
      className="fixed bottom-0 inset-x-0 z-40 sm:hidden bg-[#080604]/95 backdrop-blur-md border-t border-[#A98743]/28 px-4 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))]"
      role="region"
      aria-label="Quick registration"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-xs tracking-[0.16em] text-[#FFF0D6] truncate">
            MOKSHA X
          </p>
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#E8C98D]/80 truncate">
            Competitions &amp; Fest Passes
          </p>
        </div>

        <MokshaButton
          variant="primary"
          size="sm"
          onClick={() => {
            soundEngine.playUiCue('cta')
            onRegisterClick()
          }}
          className="uppercase tracking-[0.14em] text-[11px] px-4 min-h-[42px] shrink-0"
        >
          Register <ArrowUpRight className="w-3.5 h-3.5 ml-1" aria-hidden="true" />
        </MokshaButton>
      </div>
    </div>
  )
}
