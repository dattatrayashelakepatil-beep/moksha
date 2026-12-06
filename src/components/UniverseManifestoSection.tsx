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
    text: 'Ten editions above the foothills of Tripura — transforming NIT Agartala into a sanctuary of music, theatre, and midnight light. As the phoenix rises, Moksha X honours every artist and student who built this decade.',
    goldWords: new Set(['ten', 'editions', 'tripura', 'sanctuary', 'phoenix', 'moksha', 'x', 'decade.']),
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
        el.style.opacity = (0.22 + illumination * 0.78).toFixed(3)
        if (isGold) {
          el.style.color = `rgba(232, 201, 141, ${(0.55 + illumination * 0.45).toFixed(3)})`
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
      <div className="container-editorial space-y-24 sm:space-y-32">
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

        {/* Scroll-Illuminated Editorial Manifesto */}
        <div id="manifesto-trigger" className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="lg:col-span-3 lg:sticky lg:top-28" data-reveal="up">
            <div className="inline-flex items-center gap-3 type-meta text-[#D8C5A5]">
              <span className="text-[#E8C98D]">02</span>
              <span>Manifesto</span>
            </div>
          </div>

          <div className="lg:col-span-9">
            {TOKENIZED_MANIFESTO.paragraphs.map((tokens, pIdx) => (
              <p
                key={pIdx}
                className="font-body text-[clamp(1.25rem,2.1vw,1.625rem)] font-normal leading-[1.62] tracking-[0.005em] text-balance max-w-[44ch]"
              >
                {tokens.map(({ word, isGold, idx }) => (
                  <span
                    key={idx}
                    ref={(node) => {
                      wordRefs.current[idx] = node
                    }}
                    data-gold={isGold ? '1' : '0'}
                    className="inline-block mr-[0.28em]"
                    style={{
                      opacity: 0.24,
                      color: isGold ? 'rgba(232, 201, 141, 0.55)' : '#FFF0D6',
                    }}
                  >
                    {word}
                  </span>
                ))}
              </p>
            ))}
          </div>
        </div>

        {/* Restrained Institutional Stewardship Colophon */}
        <div className="border-y border-[#A98743]/32 py-10 sm:py-12" data-reveal="up">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-12 items-baseline">
            <div className="lg:col-span-3">
              <p className="type-meta text-[#E8C98D]">Organised By</p>
            </div>

            <div className="lg:col-span-9">
              <h3 className="type-subheading text-[#FFF0D6]">
                Gymkhana · Board of Cultural Committee, NIT Agartala
              </h3>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
})
