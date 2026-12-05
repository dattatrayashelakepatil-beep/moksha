import { useState } from 'react'
import { TESTIMONIAL_PLACEHOLDERS, type TestimonialItem } from '../config/festivalData'
import { ChapterHeader } from './ui/SectionPrimitives'
import { useTiltSheen } from '../hooks/useInteractiveMotion'

type VoiceFilter = 'ALL' | TestimonialItem['category']

const CATEGORIES: { key: VoiceFilter; label: string }[] = [
  { key: 'ALL', label: 'All Voices' },
  { key: 'STUDENT VOICES', label: 'Students' },
  { key: 'ARTIST VOICES', label: 'Artists' },
  { key: 'ALUMNI VOICES', label: 'Alumni' },
]

export function LegacyAndVoicesSection() {
  const [filter, setFilter] = useState<VoiceFilter>('ALL')
  const cardTilt = useTiltSheen(3.2)

  const visibleTestimonials =
    filter === 'ALL'
      ? TESTIMONIAL_PLACEHOLDERS
      : TESTIMONIAL_PLACEHOLDERS.filter((t) => t.category === filter)

  return (
    <section
      id="legacy"
      data-scene="legacy"
      className="relative section-shell"
    >
      <div className="container-editorial">
        <ChapterHeader
          index="06"
          kicker="The Spirit of Moksha"
          title={
            <>
              VOICES FROM ACROSS <span className="gold-text-gradient">A DECADE.</span>
            </>
          }
          subtitle="Not just the performances. The people. The memories. The magic."
          align="center"
          className="mb-10 sm:mb-12"
        />

        {/* Minimalist Underlined Editorial Tab Bar */}
        <div
          role="tablist"
          aria-label="Filter community voices"
          className="flex flex-wrap items-center justify-center gap-x-6 sm:gap-x-10 gap-y-2 border-b border-white/10 mb-12 sm:mb-14"
          data-reveal="up"
        >
          {CATEGORIES.map((cat) => {
            const active = filter === cat.key
            return (
              <button
                key={cat.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(cat.key)}
                className={`relative pb-3.5 pt-2 text-[11px] sm:text-xs tracking-[0.24em] uppercase transition-colors min-h-[44px] cursor-pointer whitespace-nowrap ${
                  active ? 'text-[#fff3cf]' : 'text-[#8b91a6] hover:text-[#f5efe6]'
                }`}
              >
                {cat.label}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 -bottom-px h-[1.5px] bg-gradient-to-r from-amber-400 via-[#fff3cf] to-orange-500 transition-transform duration-300 origin-center ${
                    active ? 'scale-x-100' : 'scale-x-0'
                  }`}
                />
              </button>
            )
          })}
        </div>

        {/* Magazine Editorial Anthology Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8" data-reveal="up">
          {visibleTestimonials.map((item, idx) => (
            <article
              key={item.id}
              onMouseMove={cardTilt.onMouseMove}
              onMouseLeave={cardTilt.onMouseLeave}
              className="group relative editorial-surface tilt-sheen rounded-2xl p-6 sm:p-8 lg:p-10 transition-all duration-300 hover:border-[#FFB84A]/50 flex flex-col justify-between gap-7"
            >
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[10px] tracking-[0.28em] uppercase text-[#FFB84A]/88">
                    {item.category}
                  </span>
                  <span className="font-editorial text-xs tracking-[0.22em] text-[#A9784C] tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                </div>

                <blockquote className="font-serif-body italic text-[clamp(1.28rem,2.2vw,1.68rem)] leading-[1.48] text-[#F5EBDD]/95">
                  &ldquo;{item.quote}&rdquo;
                </blockquote>
              </div>

              <div className="pt-5 border-t border-white/10 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <p className="text-sm font-medium text-[#fff3cf]">{item.author}</p>
                  <p className="text-xs text-[#8b91a6] mt-0.5">{item.role}</p>
                </div>
                <span className="text-[10px] tracking-[0.2em] uppercase text-[#8b91a6]/80">
                  {item.editionTag}
                </span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
