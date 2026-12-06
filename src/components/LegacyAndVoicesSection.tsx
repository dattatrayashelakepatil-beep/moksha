import { useState } from 'react'
import { TESTIMONIAL_PLACEHOLDERS, type TestimonialItem } from '../config/festivalData'

type VoiceFilter = 'ALL' | TestimonialItem['category']

const CATEGORIES: { key: VoiceFilter; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'STUDENT VOICES', label: 'Students' },
  { key: 'ARTIST VOICES', label: 'Artists' },
  { key: 'ALUMNI VOICES', label: 'Alumni' },
]

export function LegacyAndVoicesSection() {
  const [filter, setFilter] = useState<VoiceFilter>('ALL')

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
        {/* Asymmetric Header + Inline Editorial Filter Bar */}
        <header
          className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#A98743]/32 mb-12 sm:mb-16"
          data-reveal="up"
        >
          <div>
            <div className="inline-flex items-center gap-3 type-meta text-[#D8C5A5] mb-3.5">
              <span className="text-[#E8C98D] font-semibold">06</span>
              <span>Voices</span>
            </div>
            <h2 className="type-section text-[#FFF0D6] text-balance">
              Voices of <span className="text-gold">a decade.</span>
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Filter community voices"
            className="flex flex-wrap items-center gap-x-6 sm:gap-x-8 gap-y-2"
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
                  className={`relative pb-2 pt-2 font-body font-semibold text-xs sm:text-[13px] tracking-[0.06em] uppercase transition-colors duration-150 min-h-[44px] cursor-pointer whitespace-nowrap ${
                    active ? 'text-[#E8C98D]' : 'text-[#D8C5A5]/75 hover:text-[#FFF0D6]'
                  }`}
                >
                  {cat.label}
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-0 bottom-0 h-px bg-[#E8C98D] transition-opacity duration-150 ${
                      active ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                </button>
              )
            })}
          </div>
        </header>

        {/* Open Magazine Editorial Grid — Zero Repetitive Card Boxes */}
        <div
          className="grid grid-cols-1 md:grid-cols-2 gap-x-12 lg:gap-x-16 gap-y-12 sm:gap-y-16"
          data-reveal="up"
        >
          {visibleTestimonials.map((item, idx) => (
            <article
              key={item.id}
              className="border-t border-[#A98743]/32 pt-7 flex flex-col justify-between gap-7"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="type-meta text-[#E8C98D]">
                    {item.category}
                  </span>
                  <span className="type-meta text-[#D8C5A5] tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                </div>

                <blockquote className="font-body font-normal text-[clamp(1.05rem,1.4vw,1.25rem)] leading-[1.68] text-[#FFF0D6] max-w-[46ch]">
                  &ldquo;{item.quote}&rdquo;
                </blockquote>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5 pt-2">
                <div>
                  <p className="font-body text-sm font-semibold text-[#FFF0D6]">{item.author}</p>
                  <p className="font-body text-xs text-[#D8C5A5] mt-0.5">{item.role}</p>
                </div>
                <span className="type-meta text-[#D8C5A5]">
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
