import { forwardRef, useImperativeHandle, useRef } from 'react'
import { MokshaButton } from './ui/MokshaButton'

export interface PhoenixRebirthHandle {
  setProgress: (progress: number) => void
}

interface PhoenixRebirthSectionProps {
  onReplayAssembly?: () => void
}

export const PhoenixRebirthSection = forwardRef<PhoenixRebirthHandle, PhoenixRebirthSectionProps>(
  function PhoenixRebirthSection({ onReplayAssembly }, ref) {
    const stageRef = useRef<HTMLParagraphElement | null>(null)
    const headingRef = useRef<HTMLHeadingElement | null>(null)

    useImperativeHandle(ref, () => ({
      setProgress(rawProgress: number) {
        const p = Math.max(0, Math.min(1, rawProgress))

        if (stageRef.current) {
          stageRef.current.textContent =
            p < 0.34 ? 'Embers Gather' : p < 0.68 ? 'Forming' : 'Reborn'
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
          <p className="type-meta text-[#E8C98D] mb-3">
            Rebirth
          </p>

          <h2
            ref={headingRef}
            className="type-major text-[#FFF0D6] text-balance"
            style={{ opacity: 0.4 }}
          >
            The Phoenix <span className="text-gold">returns.</span>
          </h2>

          <p
            ref={stageRef}
            className="mt-3 type-meta text-[#D8C5A5]"
          >
            Embers Gather
          </p>
        </div>

        {/* Interactive GPU Particle Assembly Replay */}
        <div className="relative z-10 max-w-xl mx-auto text-center pb-6">
          {onReplayAssembly && (
            <MokshaButton
              variant="secondary"
              size="md"
              onClick={onReplayAssembly}
              className="pointer-events-auto uppercase tracking-[0.1em]"
            >
              <span>Replay Assembly</span>
            </MokshaButton>
          )}
        </div>
      </section>
    )
  }
)
