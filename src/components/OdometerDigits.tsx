import { forwardRef, useImperativeHandle, useRef } from 'react'

export interface OdometerReelHandle {
  setProgress: (progress: number) => void
}

interface DigitReelProps {
  chars: string[]
  initialProgress?: number
  className?: string
  glyphClassName?: string
}

/**
 * Mechanical odometer drum driven imperatively via DOM transform (zero React re-renders).
 * Gradient text classes are applied per-glyph to prevent WebKit/Blink compositing blanking.
 */
export const OdometerReel = forwardRef<OdometerReelHandle, DigitReelProps>(
  function OdometerReel({ chars, initialProgress = 0, className = '', glyphClassName = '' }, ref) {
    const trackRef = useRef<HTMLSpanElement | null>(null)
    const count = Math.max(chars.length, 1)
    const maxIndex = Math.max(count - 1, 1)

    const initialClamped = Math.max(0, Math.min(1, initialProgress))
    const initialOffset = -(initialClamped * maxIndex * 100) / count

    useImperativeHandle(
      ref,
      () => ({
        setProgress(progress: number) {
          const el = trackRef.current
          if (!el) return
          const clamped = Math.max(0, Math.min(1, progress))
          const offsetPercent = -(clamped * maxIndex * 100) / count
          el.style.transform = `translate3d(0, ${offsetPercent}%, 0)`
        },
      }),
      [count, maxIndex]
    )

    return (
      <span
        className={`relative inline-block overflow-hidden align-top leading-none select-none lining-nums tabular-nums ${className}`}
        style={{ height: '1.12em' }}
      >
        <span
          ref={trackRef}
          className="flex flex-col will-change-transform"
          style={{
            transform: `translate3d(0, ${initialOffset}%, 0)`,
          }}
        >
          {chars.map((ch, idx) => (
            <span
              key={`${ch}-${idx}`}
              className={`flex items-center justify-center shrink-0 ${glyphClassName}`}
              style={{ height: '1.12em' }}
            >
              {ch}
            </span>
          ))}
        </span>
      </span>
    )
  }
)

export interface EditionDateOdometerHandle {
  setProgress: (progress: number) => void
}

interface EditionDateOdometerProps {
  dayDisplay: string
  monthDisplay: string
  yearTarget: string
  isConfirmed: boolean
}

export const EditionDateOdometer = forwardRef<EditionDateOdometerHandle, EditionDateOdometerProps>(
  function EditionDateOdometer({ dayDisplay, monthDisplay, yearTarget, isConfirmed }, ref) {
    const yearChars = yearTarget.padStart(4, '2').slice(0, 4).split('')

    const d0Ref = useRef<OdometerReelHandle | null>(null)
    const d1Ref = useRef<OdometerReelHandle | null>(null)
    const romanRef = useRef<OdometerReelHandle | null>(null)
    const dayRef = useRef<OdometerReelHandle | null>(null)
    const monthRef = useRef<OdometerReelHandle | null>(null)
    const y2Ref = useRef<OdometerReelHandle | null>(null)
    const y3Ref = useRef<OdometerReelHandle | null>(null)

    useImperativeHandle(ref, () => ({
      setProgress(rawProgress: number) {
        const p = Math.max(0, Math.min(1, rawProgress))
        const editionProgress = Math.min(1, p * 1.15)
        const d0 = Math.min(1, Math.max(0, editionProgress * 1.2))
        const d1 = Math.min(1, Math.max(0, (editionProgress - 0.12) * 1.25))
        const yThird = Math.min(1, Math.max(0, p * 1.15))
        const yLast = Math.min(1, Math.max(0, (p - 0.15) * 1.3))

        d0Ref.current?.setProgress(d0)
        d1Ref.current?.setProgress(d1)
        romanRef.current?.setProgress(d1)
        dayRef.current?.setProgress(yLast)
        monthRef.current?.setProgress(yThird)
        y2Ref.current?.setProgress(yThird)
        y3Ref.current?.setProgress(yLast)
      },
    }))

    return (
      <div className="relative py-10 sm:py-12 border-y border-[#80643B]/32">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-end">
          {/* Left: Scroll-Controlled Edition Counter -> X */}
          <div className="lg:col-span-6 flex flex-col gap-3">
            <div className="flex items-center gap-3 type-meta text-[#BEB08F]">
              <span className="text-[#B68D45] font-semibold">01</span>
              <span>Edition Counter · I to X</span>
            </div>

            <div className="flex items-baseline gap-3 sm:gap-5 flex-wrap pt-1">
              <div className="font-display text-[clamp(3.25rem,7.6vw,5.75rem)] font-semibold tracking-[-0.015em] text-[#E4CC96] flex items-center">
                <OdometerReel
                  ref={d0Ref}
                  chars={['0', '0', '0', '1']}
                  className="min-w-[0.68em]"
                />
                <OdometerReel
                  ref={d1Ref}
                  chars={['1', '5', '8', '9', '0']}
                  className="min-w-[0.68em]"
                  glyphClassName="text-[#E4CC96]"
                />
              </div>

              <span className="text-[#80643B]/55 font-display font-medium text-3xl sm:text-5xl select-none">
                /
              </span>

              <div className="font-display text-[clamp(3.25rem,7.6vw,5.75rem)] font-semibold flex items-center">
                <OdometerReel
                  ref={romanRef}
                  chars={['I', 'V', 'VIII', 'IX', 'X']}
                  className="min-w-[1.35em]"
                  glyphClassName="gold-foil-text font-bold"
                />
              </div>
            </div>

            <p className="text-sm sm:text-[15px] text-[#BEB08F] max-w-[40ch] leading-relaxed">
              Ten editions of NIT Agartala&apos;s annual cultural flagship.
            </p>
          </div>

          {/* Right: Mechanical Date Odometer — Unboxed Inline Typography */}
          <div className="lg:col-span-6 pt-8 lg:pt-0 border-t lg:border-t-0 border-[#80643B]/28 lg:pl-8 flex flex-col gap-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 type-meta">
              <span className="text-[#9A8C70]">
                {isConfirmed ? 'Official Festival Dates' : 'Festival Schedule'}
              </span>
              <span className="text-[#B68D45] font-semibold">
                {isConfirmed ? 'Confirmed' : 'To Be Announced'}
              </span>
            </div>

            <div className="flex flex-wrap items-baseline gap-3 sm:gap-4 font-mono-meta font-semibold text-[clamp(1.6rem,3.6vw,2.6rem)] tracking-[-0.02em] pt-1">
              <span className="text-[#E4CC96]">
                <OdometerReel
                  ref={dayRef}
                  chars={['00', '••', dayDisplay]}
                  className="min-w-[2.1em]"
                />
              </span>

              <span className="text-[#80643B]/60 select-none" aria-hidden="true">
                /
              </span>

              <span className="text-[#BEB08F]">
                <OdometerReel
                  ref={monthRef}
                  chars={['---', 'MON', isConfirmed ? monthDisplay : 'TBA']}
                  className="min-w-[2.2em]"
                />
              </span>

              <span className="text-[#80643B]/60 select-none" aria-hidden="true">
                /
              </span>

              <span className="text-[#E4CC96] inline-flex items-center">
                <OdometerReel
                  chars={['2', yearChars[0]]}
                  initialProgress={1}
                  className="min-w-[0.72em]"
                />
                <OdometerReel
                  chars={['0', yearChars[1]]}
                  initialProgress={1}
                  className="min-w-[0.72em]"
                />
                <OdometerReel
                  ref={y2Ref}
                  chars={['1', '2', yearChars[2]]}
                  className="min-w-[0.72em]"
                />
                <OdometerReel
                  ref={y3Ref}
                  chars={['4', '5', yearChars[3]]}
                  className="min-w-[0.72em]"
                  glyphClassName="text-[#B68D45]"
                />
              </span>
            </div>

            <p className="text-sm text-[#9A8C70] leading-relaxed max-w-[44ch]">
              {isConfirmed
                ? 'NIT Agartala Campus · Jirania, Tripura.'
                : 'Published soon by Gymkhana & Board of Cultural Committee, NIT Agartala.'}
            </p>
          </div>
        </div>
      </div>
    )
  }
)
