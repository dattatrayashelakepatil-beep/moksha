import { ArrowUpRight } from 'lucide-react'
import { SPONSOR_PLACEHOLDERS, type FestivalConfigData, type SponsorItem } from '../config/festivalData'
import { ChapterHeader } from './ui/SectionPrimitives'

interface PartnersTickerSectionProps {
  festival: FestivalConfigData
}

function PartnerWordmark({ item }: { item: SponsorItem }) {
  return (
    <div className="group inline-flex items-center gap-8 sm:gap-12 px-4 sm:px-6 py-5 shrink-0 cursor-default select-none">
      <div className="flex flex-col">
        {item.logoUrl ? (
          <img
            src={item.logoUrl}
            alt={item.name}
            loading="lazy"
            className="h-8 sm:h-10 w-auto object-contain"
          />
        ) : (
          <span className="font-display text-lg sm:text-xl font-semibold tracking-[0.06em] text-[#E4CC96]/90 group-hover:text-[#E4CC96] transition-colors duration-150 whitespace-nowrap">
            {item.name}
          </span>
        )}
        <span className="font-mono-meta text-[11px] tracking-[0.14em] uppercase text-[#9A8C70] group-hover:text-[#B68D45] transition-colors duration-150 whitespace-nowrap mt-1">
          {item.tier}
        </span>
      </div>

      {/* Minimal Muted Bronze vertical hairline separator */}
      <span aria-hidden="true" className="h-7 w-px bg-[#80643B]/38 shrink-0" />
    </div>
  )
}

export function PartnersTickerSection({ festival }: PartnersTickerSectionProps) {
  const rowA = [...SPONSOR_PLACEHOLDERS, ...SPONSOR_PLACEHOLDERS]

  return (
    <section
      id="partners"
      data-scene="partners"
      className="relative section-shell overflow-hidden"
    >
      <div className="container-editorial mb-10 sm:mb-12">
        <ChapterHeader
          index="05"
          kicker="Partnerships"
          title={
            <>
              Our <span className="italic font-medium gold-foil-text">partners.</span>
            </>
          }
          aside="Official partner marks are presented in their original colours as collaborations for the tenth edition are formalised."
        />
      </div>

      {/* Single Calm Hairline-Framed Partner Ribbon */}
      <div
        className="relative border-y border-[#80643B]/32 py-2 ticker-wrapper overflow-hidden"
        style={{
          maskImage: 'linear-gradient(to right, transparent, black 8%, black 92%, transparent)',
          WebkitMaskImage:
            'linear-gradient(to right, transparent, black 8%, black 92%, transparent)',
        }}
      >
        <div
          className="ticker-track-left"
          style={{ '--ticker-duration': '52s' } as React.CSSProperties}
        >
          {rowA.map((item, idx) => (
            <PartnerWordmark key={`a-${item.id}-${idx}`} item={item} />
          ))}
        </div>
      </div>

      {/* Sponsor Collaboration Enquiry Bar */}
      <div className="container-editorial mt-8 sm:mt-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4" data-reveal="up">
        <p className="text-sm sm:text-[15px] text-[#BEB08F]">
          Partner with the 10th Cultural Festival of NIT Agartala.
        </p>
        <a
          href={`mailto:${festival.links.contactEmail}?subject=MOKSHA%20X%20Partnership%20Enquiry`}
          className="link-editorial py-1.5 text-sm font-semibold text-[#E4CC96] whitespace-nowrap"
        >
          <span>Partnership Enquiries</span>
          <ArrowUpRight className="w-4 h-4 text-[#B68D45]" />
        </a>
      </div>
    </section>
  )
}
