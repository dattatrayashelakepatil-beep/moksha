import { forwardRef, useImperativeHandle, useRef } from 'react'
import type { FestivalConfigData } from '../config/festivalData'
import { EditionDateOdometer, type EditionDateOdometerHandle } from './OdometerDigits'

export interface UniverseManifestoHandle {
  setOdometerProgress: (progress: number) => void
  setManifestoProgress: (progress: number) => void
}

interface UniverseManifestoSectionProps {
  festival: FestivalConfigData
}

const MANIFESTO_PARAGRAPHS = [
  {
    text: 'Ten editions ago, a spark rose above the foothills of Tripura — transforming an engineering campus into a sanctuary of rhythm, verse, stagecraft, and fearless creative expression.',
    goldWords: new Set(['ten', 'editions', 'spark', 'tripura', 'sanctuary', 'rhythm,', 'expression.']),
  },
  {
    text: 'As the phoenix dissolves into golden embers, the universe opens onto Moksha X — honouring every artist, student creator, and night under the NIT Agartala sky that built this decade.',
    goldWords: new Set(['phoenix', 'golden', 'embers,', 'moksha', 'x', 'nit', 'agartala', 'decade.']),
  },
]

const TOKENIZED_MANIFESTO = (() => {
  const paragraphs = MANIFESTO_PARAGRAPHS.map((para, pIndex) => {
    const priorWords = MANIFESTO_PARAGRAPHS.slice(0, pIndex).reduce(
      (sum, prev) => sum + prev.text.split(' ').length,
      0
    )
    return para.text.split(' ').map((word, wIndex) => {
      const clean = word.toLowerCase().replace(/[^a-z0-9.,]/g, '')
      const isGold = para.goldWords.has(word.toLowerCase()) || para.goldWords.has(clean)
      return { word, isGold, idx: priorWords + wIndex }
    })
  })
  const totalWords = paragraphs.reduce((sum, p) => sum + p.length, 0)
  return { paragraphs, totalWords }
})()

export const UniverseManifestoSection = forwardRef<
  UniverseManifestoHandle,
  UniverseManifestoSectionProps
>(function UniverseManifestoSection({ festival }, ref) {
  const odometerRef = useRef<EditionDateOdometerHandle | null>(null)
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([])

  useImperativeHandle(ref, () => ({
    setOdometerProgress(progress: number) {
      odometerRef.current?.setProgress(progress)
    },
    setManifestoProgress(progress: number) {
      const clamped = Math.max(0, Math.min(1, progress))
      const denom = Math.max(TOKENIZED_MANIFESTO.totalWords - 1, 1)
      for (let i = 0; i < TOKENIZED_MANIFESTO.totalWords; i++) {
        const el = wordRefs.current[i]
        if (!el) continue
        const isGold = el.dataset.gold === '1'
        const wordPosition = i / denom
        const illumination = Math.min(1, Math.max(0, (clamped - wordPosition * 0.78) / 0.22))
        el.style.opacity = (0.18 + illumination * 0.82).toFixed(3)
        if (isGold) {
          el.style.color = `rgba(255, 243, 207, ${(0.5 + illumination * 0.5).toFixed(3)})`
          el.style.textShadow =
            illumination > 0.45
              ? `0 0 ${(14 * illumination).toFixed(1)}px rgba(223, 178, 91, 0.36)`
              : 'none'
        }
      }
    },
  }))

  return (
    <section
      id="universe"
      data-scene="universe"
      className="relative section-shell"
    >
      <div className="container-editorial space-y-20 sm:space-y-28 lg:space-y-32">
        {/* Scroll-Driven Edition I -> X & Festival Calendar Odometer */}
        <div id="odometer-trigger" data-reveal="up">
          <EditionDateOdometer
            ref={odometerRef}
            dayDisplay={festival.dates.dayDisplay}
            monthDisplay={festival.dates.monthDisplay}
            yearTarget={festival.dates.yearTarget}
            isConfirmed={festival.dates.isConfirmed}
          />
        </div>

        {/* Scroll-Illuminated Literary Manifesto */}
        <div id="manifesto-trigger" className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="lg:col-span-3 lg:sticky lg:top-28" data-reveal="up">
            <div className="inline-flex items-center gap-3 text-[10px] sm:text-[11px] tracking-[0.34em] uppercase text-amber-200/80 mb-3">
              <span className="font-editorial text-amber-300">II</span>
              <span className="w-6 h-px bg-amber-300/40" aria-hidden="true" />
              <span>Manifesto</span>
            </div>
            <p className="text-xs text-[#8b91a6] leading-relaxed max-w-[26ch]">
              Ten chapters of student-led culture illuminated word by word as the cosmic horizon
              opens.
            </p>
          </div>

          <div className="lg:col-span-9 space-y-7 sm:space-y-10">
            {TOKENIZED_MANIFESTO.paragraphs.map((tokens, pIdx) => (
              <p
                key={pIdx}
                className="font-serif-body text-[clamp(1.6rem,3.4vw,2.95rem)] font-medium leading-[1.3] tracking-[0.005em] text-balance"
              >
                {tokens.map(({ word, isGold, idx }) => (
                  <span
                    key={idx}
                    ref={(node) => {
                      wordRefs.current[idx] = node
                    }}
                    data-gold={isGold ? '1' : '0'}
                    className={`inline-block mr-[0.26em] ${isGold ? 'italic' : ''}`}
                    style={{
                      opacity: 0.2,
                      color: isGold ? 'rgba(255, 243, 207, 0.52)' : '#f5efe6',
                    }}
                  >
                    {word}
                  </span>
                ))}
              </p>
            ))}
          </div>
        </div>

        {/* Institutional Stewardship Colophon */}
        <div className="relative py-10 sm:py-14" data-reveal="up">
          <div className="hairline-gold absolute top-0 inset-x-0" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-3 flex items-center justify-center lg:justify-start">
              <div className="relative w-24 h-24 sm:w-32 sm:h-32 rounded-full border border-amber-300/35 bg-[#050816]/85 flex items-center justify-center">
                <svg
                  viewBox="0 0 120 120"
                  className="w-20 h-20 sm:w-24 sm:h-24 text-amber-300"
                  fill="none"
                  aria-label="NIT Agartala Gymkhana Cultural Crest"
                >
                  <circle
                    cx="60"
                    cy="60"
                    r="52"
                    stroke="currentColor"
                    strokeOpacity="0.3"
                    strokeWidth="1.2"
                    strokeDasharray="4 4"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r="40"
                    stroke="currentColor"
                    strokeOpacity="0.68"
                    strokeWidth="1.4"
                  />
                  <path
                    d="M60 24 L68 48 L92 60 L68 72 L60 96 L52 72 L28 60 L52 48 Z"
                    stroke="currentColor"
                    strokeWidth="1.35"
                    fill="rgba(223,178,91,0.1)"
                  />
                  <text
                    x="60"
                    y="65"
                    textAnchor="middle"
                    fill="#fff3cf"
                    fontSize="16"
                    fontFamily="Cinzel Decorative, serif"
                    fontWeight="700"
                  >
                    NITA
                  </text>
                </svg>
              </div>
            </div>

            <div className="lg:col-span-9 text-center lg:text-left space-y-2.5">
              <p className="text-[10px] sm:text-[11px] tracking-[0.38em] uppercase text-amber-300/85">
                Organised By
              </p>
              <h3 className="font-editorial text-[clamp(1.45rem,3.1vw,2.65rem)] font-semibold leading-[1.16] tracking-[0.05em] text-[#f5efe6] text-balance">
                GYMKHANA{' '}
                <span className="text-amber-200/85 block sm:inline">
                  · NATIONAL INSTITUTE OF TECHNOLOGY AGARTALA
                </span>
              </h3>
              <p className="text-xs sm:text-sm tracking-[0.26em] uppercase text-indigo-200/85 pt-0.5">
                Board of Cultural Committee
              </p>
              <p className="text-sm text-[#c9c5bc]/80 max-w-2xl mx-auto lg:mx-0 pt-1.5 leading-[1.7]">
                Stewarding a decade of student-led artistry, dramatic arts, classical and
                contemporary music, dance, and cultural heritage across Tripura and Northeast India.
              </p>
            </div>
          </div>
          <div className="hairline-gold absolute bottom-0 inset-x-0" />
        </div>
      </div>
    </section>
  )
})
