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
        el.style.opacity = (0.22 + illumination * 0.78).toFixed(3)
        if (isGold) {
          el.style.color = `rgba(182, 141, 69, ${(0.52 + illumination * 0.48).toFixed(3)})`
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

        {/* Scroll-Illuminated Editorial Manifesto */}
        <div id="manifesto-trigger" className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="lg:col-span-3 lg:sticky lg:top-28" data-reveal="up">
            <div className="inline-flex items-center gap-3 type-meta text-[#BEB08F] mb-3">
              <span className="text-[#B68D45] font-semibold">02</span>
              <span>Manifesto</span>
            </div>
            <p className="text-sm text-[#9A8C70] leading-relaxed max-w-[22ch]">
              The Tenth Edition · NIT Agartala
            </p>
          </div>

          <div className="lg:col-span-9 space-y-7 sm:space-y-10">
            {TOKENIZED_MANIFESTO.paragraphs.map((tokens, pIdx) => (
              <p
                key={pIdx}
                className="font-display text-[clamp(1.75rem,3.4vw,3rem)] font-medium leading-[1.24] tracking-[-0.008em] text-balance"
              >
                {tokens.map(({ word, isGold, idx }) => (
                  <span
                    key={idx}
                    ref={(node) => {
                      wordRefs.current[idx] = node
                    }}
                    data-gold={isGold ? '1' : '0'}
                    className={`inline-block mr-[0.26em] ${isGold ? 'italic font-semibold' : ''}`}
                    style={{
                      opacity: 0.24,
                      color: isGold ? 'rgba(182, 141, 69, 0.52)' : '#E4CC96',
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
        <div className="border-y border-[#80643B]/32 py-10 sm:py-12" data-reveal="up">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-baseline">
            <div className="lg:col-span-3 space-y-1">
              <p className="type-meta text-[#B68D45]">Organised By</p>
              <p className="type-meta text-[#9A8C70]">Board of Cultural Committee</p>
            </div>

            <div className="lg:col-span-9 space-y-3">
              <h3 className="font-display text-[clamp(1.55rem,2.7vw,2.35rem)] font-semibold tracking-[-0.008em] leading-snug text-[#E4CC96]">
                Gymkhana · National Institute of Technology Agartala
              </h3>
              <p className="type-body text-[#BEB08F] max-w-[58ch]">
                Ten years of student-led music, theatre, dance, and visual arts across Tripura and
                Northeast India.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
})
