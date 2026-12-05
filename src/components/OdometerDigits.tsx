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
        className={`relative inline-block overflow-hidden align-top leading-none select-none tabular-nums ${className}`}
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
      <div className="relative py-8 sm:py-10 lg:py-12 border-y border-amber-300/22 bg-[#040614]/65 px-5 sm:px-8 lg:px-10 rounded-2xl">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left: Scroll-Controlled Edition Counter -> X */}
          <div className="lg:col-span-6 flex flex-col gap-3">
            <div className="flex items-center gap-3 text-[10px] sm:text-[11px] tracking-[0.32em] uppercase text-amber-200/80">
              <span className="font-editorial text-amber-300">02</span>
              <span className="w-6 h-px bg-amber-300/40" aria-hidden="true" />
              <span>Edition Counter · I to X</span>
            </div>

            <div className="flex items-baseline gap-3 sm:gap-5 flex-wrap pt-1">
              <div className="font-editorial text-[clamp(2.6rem,6.8vw,4.85rem)] font-semibold tracking-wider text-[#f5efe6] flex items-center">
                <OdometerReel
                  ref={d0Ref}
                  chars={['0', '0', '0', '1']}
                  className="min-w-[0.72em]"
                />
                <OdometerReel
                  ref={d1Ref}
                  chars={['1', '5', '8', '9', '0']}
                  className="min-w-[0.72em]"
                  glyphClassName="text-[#fff3cf]"
                />
              </div>

              <span className="text-white/25 font-serif-body italic text-3xl sm:text-5xl select-none">
                /
              </span>

              <div className="font-display text-[clamp(2.6rem,6.8vw,4.85rem)] font-bold flex items-center">
                <OdometerReel
                  ref={romanRef}
                  chars={['I', 'V', 'VIII', 'IX', 'X']}
                  className="min-w-[1.35em]"
                  glyphClassName="gold-text-gradient"
                />
              </div>
            </div>

            <p className="text-xs sm:text-sm text-[#c9c5bc]/80 max-w-md leading-relaxed">
              Ten editions of NIT Agartala&apos;s annual socio-cultural flagship culminating in{' '}
              <span className="text-[#fff3cf] font-medium">MOKSHA X</span>.
            </p>
          </div>

          {/* Right: Mechanical Date Odometer */}
          <div className="lg:col-span-6 pt-6 lg:pt-0 border-t lg:border-t-0 lg:border-l border-white/10 lg:pl-10 flex flex-col gap-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] sm:text-[11px] tracking-[0.28em] uppercase">
              <span className="text-indigo-200/80">
                Festival Calendar · {isConfirmed ? 'Official Dates' : 'Schedule'}
              </span>
              <span className="text-amber-300/90">
                {isConfirmed ? 'Confirmed' : 'To Be Announced'}
              </span>
            </div>

            <div className="flex flex-wrap items-baseline gap-2.5 sm:gap-3.5 font-editorial">
              <div className="rounded-lg bg-[#02030b]/80 border border-white/12 px-3.5 py-2 text-[clamp(1.2rem,3.2vw,2rem)] text-amber-100">
                <OdometerReel
                  ref={dayRef}
                  chars={['00', '••', dayDisplay]}
                  className="min-w-[2.1em]"
                />
              </div>

              <div className="rounded-lg bg-[#02030b]/80 border border-white/12 px-3.5 py-2 text-[clamp(1.2rem,3.2vw,2rem)] text-amber-200">
                <OdometerReel
                  ref={monthRef}
                  chars={['---', 'MON', isConfirmed ? monthDisplay : 'TBA']}
                  className="min-w-[2.3em]"
                />
              </div>

              <div className="rounded-lg bg-[#02030b]/80 border border-amber-300/35 px-3.5 py-2 text-[clamp(1.2rem,3.2vw,2rem)] text-[#fff3cf] flex items-center">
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
                  glyphClassName="text-amber-300"
                />
              </div>
            </div>

            <p className="text-xs text-[#8b91a6] leading-relaxed">
              {isConfirmed
                ? 'Official festival calendar confirmed for the NIT Agartala campus.'
                : 'Official festival dates will be published upon announcement by Gymkhana & BCC, NIT Agartala.'}
            </p>
          </div>
        </div>
      </div>
    )
  }
)
