import { forwardRef, useImperativeHandle, useRef } from 'react'
import { Sparkles } from 'lucide-react'

export interface PhoenixRebirthHandle {
  setProgress: (progress: number) => void
}

interface PhoenixRebirthSectionProps {
  onReplayAssembly?: () => void
}

export const PhoenixRebirthSection = forwardRef<PhoenixRebirthHandle, PhoenixRebirthSectionProps>(
  function PhoenixRebirthSection({ onReplayAssembly }, ref) {
    const pctRef = useRef<HTMLSpanElement | null>(null)
    const stageRef = useRef<HTMLParagraphElement | null>(null)
    const barRef = useRef<HTMLDivElement | null>(null)
    const headingRef = useRef<HTMLHeadingElement | null>(null)

    useImperativeHandle(ref, () => ({
      setProgress(rawProgress: number) {
        const p = Math.max(0, Math.min(1, rawProgress))
        const pct = Math.round(p * 100)

        if (pctRef.current) {
          pctRef.current.textContent = `${pct}%`
        }
        if (stageRef.current) {
          stageRef.current.textContent =
            p < 0.34
              ? 'Phase I — Cosmic Embers Gather Into Constellation'
              : p < 0.68
                ? 'Phase II — Silhouette Locks From A Decade of Ashes'
                : 'Phase III — Wings Unfold, The Phoenix Returns'
        }
        if (barRef.current) {
          barRef.current.style.transform = `scaleX(${p.toFixed(4)})`
        }
        if (headingRef.current) {
          headingRef.current.style.opacity = (0.4 + p * 0.6).toFixed(3)
        }
      },
    }))

    return (
      <section
        id="rebirth"
        data-scene="rebirth"
        className="relative min-h-[155vh] flex flex-col justify-between py-16 sm:py-20 px-5 sm:px-8 lg:px-14"
      >
        {/* Top-pinned minimalist cinema title card — leaves center 72%+ open for the soaring 3D Phoenix */}
        <div className="sticky top-20 sm:top-24 z-10 max-w-3xl mx-auto w-full text-center pointer-events-none">
          <div className="inline-flex items-center gap-3 text-[10px] sm:text-[11px] tracking-[0.34em] uppercase text-amber-200/85 mb-3 tabular-nums">
            <span className="font-editorial text-amber-300">VII</span>
            <span className="w-6 h-px bg-amber-300/40" aria-hidden="true" />
            <span>Phoenix Rebirth</span>
            <span className="text-white/25">·</span>
            <span ref={pctRef} className="text-[#fff3cf]">
              0%
            </span>
          </div>

          <h2
            ref={headingRef}
            className="font-display text-[clamp(2rem,5.4vw,4rem)] font-bold leading-[1.04] tracking-[0.05em] text-[#f5efe6] text-balance drop-shadow-[0_10px_28px_rgba(2,3,11,0.75)]"
            style={{ opacity: 0.4 }}
          >
            THE PHOENIX <span className="gold-text-gradient">RETURNS.</span>
          </h2>

          <p
            ref={stageRef}
            className="mt-3 font-serif-body italic text-base sm:text-xl text-amber-100/85 tracking-wide"
          >
            Phase I — Cosmic Embers Gather Into Constellation
          </p>

          {/* Center-expanding gold hairline progress beam */}
          <div className="mt-4 max-w-[260px] mx-auto h-[1.5px] bg-white/12 rounded-full overflow-hidden">
            <div
              ref={barRef}
              className="h-full w-full origin-center bg-gradient-to-r from-orange-500 via-[#fff3cf] to-orange-500 will-change-transform"
              style={{ transform: 'scaleX(0)' }}
            />
          </div>
        </div>

        {/* Quiet bottom chapter transition cue + interactive GPU Particle Assembly Replay */}
        <div className="relative z-10 max-w-xl mx-auto text-center pb-6 flex flex-col items-center gap-4">
          {onReplayAssembly && (
            <button
              type="button"
              onClick={onReplayAssembly}
              className="btn-secondary-editorial pointer-events-auto rounded-full px-5 py-2.5 min-h-[44px] text-[10px] sm:text-[11px] tracking-[0.24em] uppercase text-[#F5EBDD] cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#FFB84A]" aria-hidden="true" />
              <span>Replay Particle Assembly</span>
            </button>
          )}
          <p className="text-[10px] sm:text-[11px] tracking-[0.3em] uppercase text-[#c9c5bc]/75">
            Reborn from ten editions of fire and memory
          </p>
        </div>
      </section>
    )
  }
)
