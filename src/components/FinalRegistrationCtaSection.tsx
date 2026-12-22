import { ArrowUpRight } from 'lucide-react'
import { soundEngine } from '../engine/SoundEngine'
import { MokshaButton } from './ui/MokshaButton'

interface FinalRegistrationCtaSectionProps {
  onRegisterClick: () => void
}

export function FinalRegistrationCtaSection({
  onRegisterClick,
}: FinalRegistrationCtaSectionProps) {
  return (
    <section
      id="register-cta"
      data-scene="footer"
      aria-labelledby="final-cta-heading"
      className="relative py-24 sm:py-32 px-5 sm:px-8 lg:px-14 xl:px-24 bg-[#080604] border-t border-[#A98743]/18 overflow-hidden"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 62% 72% at 50% 50%, rgba(217, 92, 24, 0.16), rgba(8, 6, 4, 0) 72%)',
        }}
      />

      <div className="container-editorial relative z-10 max-w-4xl mx-auto text-center space-y-6">
        <p className="type-meta text-[#FFC15A] tracking-[0.22em]">
          07 · JOIN THE 10TH EDITION
        </p>

        <h2
          id="final-cta-heading"
          className="font-display text-4xl sm:text-6xl lg:text-[4.25rem] leading-[1.02] tracking-[0.04em] text-[#FFF0D6]"
        >
          EXPERIENCE <span className="text-gold">MOKSHA X</span>
        </h2>

        <p className="font-body text-sm sm:text-base text-[#D8C5A5]/90 max-w-2xl mx-auto leading-relaxed">
          Whether you are stepping onto the competition stage or visiting NIT Agartala to
          experience Pro-Nite concerts, cultural showcases, and campus arenas, start your
          registration below.
        </p>

        <div className="pt-3 flex justify-center">
          <MokshaButton
            variant="primary"
            size="lg"
            onClick={() => {
              soundEngine.playUiCue('cta')
              onRegisterClick()
            }}
            className="uppercase tracking-[0.16em] px-8 py-4 text-xs sm:text-sm"
          >
            REGISTER NOW <ArrowUpRight className="w-4 h-4 ml-2" aria-hidden="true" />
          </MokshaButton>
        </div>
      </div>
    </section>
  )
}
