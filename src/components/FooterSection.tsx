import { ArrowUp } from 'lucide-react'
import type { FestivalConfigData } from '../config/festivalData'
import { CHAPTER_INDEX_ITEMS } from '../config/chapters'
import { MokshaButton, MokshaLinkButton } from './ui/MokshaButton'

interface FooterSectionProps {
  festival: FestivalConfigData
  onNavigate: (id: string) => void
}

export function FooterSection({ festival, onNavigate }: FooterSectionProps) {
  return (
    <footer
      id="footer"
      data-scene="footer"
      className="relative pt-16 sm:pt-20 pb-16 sm:pb-12 px-5 sm:px-8 lg:px-14 xl:px-24 bg-[#080604] border-t border-[#A98743]/35 safe-bottom"
    >
      <div className="container-editorial">
        {/* Top Wordmark + Return-to-Top Control */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-10 border-b border-[#A98743]/28">
          <h2 className="type-section tracking-[0.06em] text-[#FFF0D6] leading-none">
            MOKSHA <span className="text-gold">{festival.edition.roman}</span>
          </h2>

          <MokshaButton
            variant="secondary"
            size="sm"
            onClick={() => onNavigate('hero')}
            className="self-start sm:self-auto uppercase whitespace-nowrap"
          >
            <span>Top</span>
            <ArrowUp className="w-3.5 h-3.5 text-[#FFC15A]" />
          </MokshaButton>
        </div>

        {/* Structured Institutional Colophon Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 py-12 border-b border-[#A98743]/28">
          {/* Identity & Stewardship */}
          <div className="sm:col-span-2 lg:col-span-4 space-y-3">
            <p className="type-meta text-[#E8C98D]">
              Stewardship
            </p>
            <p className="type-body text-[#D8C5A5] max-w-[32ch]">
              Gymkhana &amp; Board of Cultural Committee, NIT Agartala.
            </p>
          </div>

          {/* Programme Chapters */}
          <div className="lg:col-span-4 space-y-3">
            <p className="type-meta text-[#E8C98D]">
              Chapters
            </p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 font-body text-xs sm:text-sm text-[#D8C5A5]">
              {CHAPTER_INDEX_ITEMS.slice(0, 8).map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    className="hover:text-[#FFF0D6] transition-colors cursor-pointer py-1 text-left inline-flex items-baseline gap-2.5"
                  >
                    <span className="type-meta text-[#E8C98D]/75 w-5">
                      {item.roman}
                    </span>
                    <span>{item.shortLabel}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Venue, Contact & Official Links */}
          <div className="lg:col-span-4 space-y-3">
            <p className="type-meta text-[#E8C98D]">
              Contact
            </p>
            <p className="font-body text-xs sm:text-sm text-[#D8C5A5]">
              <a
                href={`mailto:${festival.links.contactEmail}`}
                className="font-semibold text-[#FFF0D6] hover:text-[#E8C98D] hover:underline transition-colors break-all"
              >
                {festival.links.contactEmail}
              </a>
            </p>
            <p className="font-body text-xs sm:text-sm text-[#D8C5A5]/85 leading-relaxed">
              National Institute of Technology Agartala
              <br />
              Jirania, Agartala, Tripura — 799046, India
            </p>
            <div className="flex flex-wrap gap-x-5 gap-y-1 pt-2 type-meta">
              <MokshaLinkButton
                href={festival.links.instagram}
                target="_blank"
                rel="noreferrer"
                variant="text"
                size="sm"
              >
                Instagram
              </MokshaLinkButton>
              <MokshaLinkButton
                href={festival.links.youtube}
                target="_blank"
                rel="noreferrer"
                variant="text"
                size="sm"
              >
                YouTube
              </MokshaLinkButton>
              <MokshaLinkButton
                href={festival.links.facebook}
                target="_blank"
                rel="noreferrer"
                variant="text"
                size="sm"
              >
                Facebook
              </MokshaLinkButton>
              <MokshaLinkButton
                href={festival.links.officialWebsite}
                target="_blank"
                rel="noreferrer"
                variant="text"
                size="sm"
              >
                nita.ac.in
              </MokshaLinkButton>
            </div>
          </div>
        </div>

        {/* Quiet Legal & Creator Colophon */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <p className="type-meta text-[#D8C5A5]/80">
            &copy; {festival.dates.yearTarget} MOKSHA X · GYMKHANA, NIT AGARTALA.
          </p>

          <p className="type-meta text-[#D8C5A5]">
            Created by Shivraj &amp; Swaraj
          </p>
        </div>
      </div>
    </footer>
  )
}
