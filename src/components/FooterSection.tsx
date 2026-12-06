import { ArrowUp } from 'lucide-react'
import type { FestivalConfigData } from '../config/festivalData'
import { CHAPTER_INDEX_ITEMS } from '../config/chapters'

interface FooterSectionProps {
  festival: FestivalConfigData
  onNavigate: (id: string) => void
}

export function FooterSection({ festival, onNavigate }: FooterSectionProps) {
  return (
    <footer
      id="footer"
      data-scene="footer"
      className="relative pt-16 sm:pt-20 pb-16 sm:pb-12 px-5 sm:px-8 lg:px-14 xl:px-24 bg-[#080706] border-t border-[#80643B]/35 safe-bottom"
    >
      <div className="container-editorial">
        {/* Top Wordmark + Return-to-Top Control */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-10 border-b border-[#80643B]/28">
          <div>
            <p className="font-mono-meta text-[11px] tracking-[0.18em] uppercase text-[#9A8C70] mb-2">
              {festival.edition.subtitle} · NIT Agartala
            </p>
            <h2 className="font-display font-semibold text-4xl sm:text-6xl tracking-[0.06em] text-[#E4CC96] leading-none">
              MOKSHA <span className="gold-foil-text font-bold">{festival.edition.roman}</span>
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('hero')}
            className="btn-secondary-editorial self-start sm:self-auto rounded-[3px] px-4 py-2.5 text-xs font-semibold tracking-[0.06em] uppercase min-h-[44px] cursor-pointer whitespace-nowrap"
          >
            <span>Top</span>
            <ArrowUp className="w-3.5 h-3.5 text-[#B68D45]" />
          </button>
        </div>

        {/* Structured Institutional Colophon Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 py-12 border-b border-[#80643B]/28">
          {/* Identity & Stewardship */}
          <div className="sm:col-span-2 lg:col-span-4 space-y-3">
            <p className="font-mono-meta text-[11px] tracking-[0.18em] uppercase text-[#B68D45]">
              Stewardship
            </p>
            <p className="font-body text-sm text-[#BEB08F] leading-[1.7] max-w-[34ch]">
              Organised by Gymkhana &amp; Board of Cultural Committee, National Institute of
              Technology Agartala.
            </p>
          </div>

          {/* Programme Chapters */}
          <div className="lg:col-span-4 space-y-3">
            <p className="font-mono-meta text-[11px] tracking-[0.18em] uppercase text-[#B68D45]">
              Chapters
            </p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 font-body text-xs sm:text-sm text-[#BEB08F]">
              {CHAPTER_INDEX_ITEMS.slice(0, 8).map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    className="hover:text-[#E4CC96] transition-colors cursor-pointer py-1 text-left inline-flex items-baseline gap-2.5"
                  >
                    <span className="font-mono-meta text-[10px] text-[#9A8C70] w-5">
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
            <p className="font-mono-meta text-[11px] tracking-[0.18em] uppercase text-[#B68D45]">
              Contact
            </p>
            <p className="font-body text-xs sm:text-sm text-[#BEB08F]">
              <a
                href={`mailto:${festival.links.contactEmail}`}
                className="font-semibold text-[#E4CC96] hover:text-[#B68D45] hover:underline transition-colors break-all"
              >
                {festival.links.contactEmail}
              </a>
            </p>
            <p className="font-body text-xs sm:text-sm text-[#9A8C70] leading-relaxed">
              National Institute of Technology Agartala
              <br />
              Jirania, Agartala, Tripura — 799046, India
            </p>
            <div className="flex flex-wrap gap-x-5 gap-y-2 pt-2 font-mono-meta text-[11px] tracking-[0.14em] uppercase text-[#9A8C70]">
              <a
                href={festival.links.instagram}
                target="_blank"
                rel="noreferrer"
                className="hover:text-[#E4CC96] transition-colors py-1"
              >
                Instagram
              </a>
              <a
                href={festival.links.youtube}
                target="_blank"
                rel="noreferrer"
                className="hover:text-[#E4CC96] transition-colors py-1"
              >
                YouTube
              </a>
              <a
                href={festival.links.facebook}
                target="_blank"
                rel="noreferrer"
                className="hover:text-[#E4CC96] transition-colors py-1"
              >
                Facebook
              </a>
              <a
                href={festival.links.officialWebsite}
                target="_blank"
                rel="noreferrer"
                className="hover:text-[#E4CC96] transition-colors py-1"
              >
                nita.ac.in
              </a>
            </div>
          </div>
        </div>

        {/* Quiet Legal & Creator Colophon */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <p className="font-mono-meta text-[10px] sm:text-[11px] tracking-[0.14em] uppercase text-[#9A8C70]">
            &copy; {festival.dates.yearTarget} MOKSHA X · GYMKHANA, NIT AGARTALA.
          </p>

          <p className="font-mono-meta text-[11px] tracking-[0.18em] uppercase text-[#BEB08F]">
            Created by Shivraj &amp; Swaraj
          </p>
        </div>
      </div>
    </footer>
  )
}
