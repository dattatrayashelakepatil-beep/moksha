import { forwardRef, useImperativeHandle, useRef } from 'react'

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
              ? 'Phase I — Embers Gather Into Constellation'
              : p < 0.68
                ? 'Phase II — Silhouette Forms From Ashes'
                : 'Phase III — The Phoenix Returns'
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
        className="relative min-h-[122svh] sm:min-h-[138svh] lg:min-h-[155svh] flex flex-col justify-between py-16 sm:py-20 px-5 sm:px-8 lg:px-14"
      >
        {/* Top-pinned minimalist cinema title card — leaves center 72%+ open for the soaring 3D Phoenix */}
        <div className="sticky top-20 sm:top-24 z-10 max-w-3xl mx-auto w-full text-center pointer-events-none">
          <div className="inline-flex items-center gap-3 font-mono-meta text-[11px] tracking-[0.2em] uppercase text-[#BEB08F] mb-3 tabular-nums">
            <span className="text-[#B68D45] font-semibold">07</span>
            <span>Phoenix Rebirth</span>
            <span className="text-[#80643B]/65">·</span>
            <span ref={pctRef} className="text-[#E4CC96] font-semibold">
              0%
            </span>
          </div>

          <h2
            ref={headingRef}
            className="font-display text-[clamp(2.6rem,5.8vw,4.95rem)] font-semibold leading-[1.0] tracking-[-0.012em] text-[#E4CC96] text-balance"
            style={{ opacity: 0.4 }}
          >
            The Phoenix{' '}
            <span className="italic font-medium gold-foil-text">returns.</span>
          </h2>

          <p
            ref={stageRef}
            className="mt-3 font-body font-medium text-sm sm:text-base text-[#BEB08F]"
          >
            Phase I — Embers Gather Into Constellation
          </p>

          {/* Clean Antique Gold hairline progress rule */}
          <div className="mt-4 max-w-[220px] mx-auto h-px bg-[#80643B]/35 overflow-hidden">
            <div
              ref={barRef}
              className="h-full w-full origin-center bg-[#B68D45] will-change-transform"
              style={{ transform: 'scaleX(0)' }}
            />
          </div>
        </div>

        {/* Interactive GPU Particle Assembly Replay */}
        <div className="relative z-10 max-w-xl mx-auto text-center pb-6">
          {onReplayAssembly && (
            <button
              type="button"
              onClick={onReplayAssembly}
              className="btn-secondary-editorial pointer-events-auto rounded-[3px] px-5 py-2.5 min-h-[44px] text-xs font-semibold tracking-[0.06em] uppercase cursor-pointer"
            >
              <span>Replay Particle Assembly</span>
            </button>
          )}
        </div>
      </section>
    )
  }
)
