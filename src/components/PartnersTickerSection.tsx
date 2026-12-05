import { ArrowUpRight } from 'lucide-react'
import { SPONSOR_PLACEHOLDERS, type FestivalConfigData, type SponsorItem } from '../config/festivalData'
import { ChapterHeader } from './ui/SectionPrimitives'

interface PartnersTickerSectionProps {
  festival: FestivalConfigData
}

function PartnerWordmark({ item }: { item: SponsorItem }) {
  return (
    <div
      className="group inline-flex items-center gap-6 sm:gap-9 px-4 sm:px-6 py-4 shrink-0 cursor-default select-none"
      style={
        {
          '--brand-accent': item.accentColor,
        } as React.CSSProperties
      }
    >
      <div className="flex flex-col">
        <span className="font-editorial text-sm sm:text-lg tracking-[0.22em] uppercase text-[#f5efe6]/75 group-hover:text-[#fff3cf] transition-colors duration-300 whitespace-nowrap">
          {item.name}
        </span>
        <span className="text-[9px] sm:text-[10px] tracking-[0.28em] uppercase text-[#8b91a6] group-hover:text-[var(--brand-accent)] transition-colors duration-300 whitespace-nowrap mt-1">
          {item.tier}
        </span>
      </div>

      {/* Architectural Gold Diamond Separator */}
      <span
        aria-hidden="true"
        className="w-2 h-2 rotate-45 border border-amber-300/40 group-hover:border-[var(--brand-accent)] group-hover:bg-[var(--brand-accent)]/30 transition-all duration-300 shrink-0"
      />
    </div>
  )
}

export function PartnersTickerSection({ festival }: PartnersTickerSectionProps) {
  const rowA = [...SPONSOR_PLACEHOLDERS, ...SPONSOR_PLACEHOLDERS]
  const rowB = [
    ...SPONSOR_PLACEHOLDERS.slice().reverse(),
    ...SPONSOR_PLACEHOLDERS.slice().reverse(),
  ]

  return (
    <section
      id="partners"
      data-scene="partners"
      className="relative section-shell overflow-hidden"
    >
      <div className="container-editorial mb-10 sm:mb-14">
        <ChapterHeader
          index="05"
          kicker="Festival Partnerships"
          title="OUR PARTNERS."
          subtitle="Powering the Tenth Edition at NIT Agartala."
          aside="Institutional partnership tiers for Moksha X. Official sponsor marks and brand identities will be unveiled as festival collaborations are formalised."
        />
      </div>

      {/* Architectural Hairline-Framed Dual Marquee (zero boxy card clutter, zero scrollbars) */}
      <div
        className="relative border-y border-amber-300/18 bg-[#040614]/55 py-4 sm:py-5 ticker-wrapper overflow-hidden"
        style={{
          maskImage: 'linear-gradient(to right, transparent, black 8%, black 92%, transparent)',
          WebkitMaskImage:
            'linear-gradient(to right, transparent, black 8%, black 92%, transparent)',
        }}
      >
        <div className="overflow-hidden border-b border-white/[0.06] pb-3 sm:pb-4">
          <div
            className="ticker-track-left"
            style={{ '--ticker-duration': '46s' } as React.CSSProperties}
          >
            {rowA.map((item, idx) => (
              <PartnerWordmark key={`a-${item.id}-${idx}`} item={item} />
            ))}
          </div>
        </div>

        <div className="overflow-hidden pt-3 sm:pt-4">
          <div
            className="ticker-track-right"
            style={{ '--ticker-duration': '60s' } as React.CSSProperties}
          >
            {rowB.map((item, idx) => (
              <PartnerWordmark key={`b-${item.id}-${idx}`} item={item} />
            ))}
          </div>
        </div>
      </div>

      {/* Sponsor Collaboration Enquiry Bar */}
      <div className="container-editorial mt-8 sm:mt-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4" data-reveal="up">
        <p className="text-xs sm:text-sm text-[#8b91a6]">
          Interested in partnering with the 10th Cultural Fest of NIT Agartala?
        </p>
        <a
          href={`mailto:${festival.links.contactEmail}?subject=MOKSHA%20X%20Partnership%20Enquiry`}
          className="link-editorial py-1.5 text-[11px] tracking-[0.24em] uppercase text-amber-200 whitespace-nowrap"
        >
          <span>Partner With Moksha X</span>
          <ArrowUpRight className="w-3.5 h-3.5 text-amber-300" />
        </a>
      </div>
    </section>
  )
}
