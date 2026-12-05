import { ArrowUp } from 'lucide-react'
import type { FestivalConfigData } from '../config/festivalData'
import { CHAPTER_INDEX_ITEMS } from '../config/chapters'

interface FooterSectionProps {
  festival: FestivalConfigData
  onNavigate: (id: string) => void
}

const FOOTER_EMBERS = [
  { left: '12%', bottom: '18%', size: 3, dur: '9s', delay: '0s' },
  { left: '28%', bottom: '12%', size: 2.5, dur: '11s', delay: '1.8s' },
  { left: '46%', bottom: '20%', size: 3.5, dur: '10s', delay: '3.2s' },
  { left: '64%', bottom: '14%', size: 2.5, dur: '8.5s', delay: '0.9s' },
  { left: '78%', bottom: '22%', size: 3, dur: '12s', delay: '2.4s' },
  { left: '90%', bottom: '16%', size: 2, dur: '9.5s', delay: '4.1s' },
] as const

export function FooterSection({ festival, onNavigate }: FooterSectionProps) {
  return (
    <footer
      id="footer"
      data-scene="footer"
      className="relative overflow-hidden pt-16 sm:pt-20 pb-16 sm:pb-10 px-5 sm:px-8 lg:px-14 bg-[#070912]/96 safe-bottom"
    >
      <div className="hairline-gold absolute top-0 inset-x-0" aria-hidden="true" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-56 opacity-45"
        style={{
          background:
            'radial-gradient(ellipse at 50% 0%, rgba(166,41,53,0.22), rgba(66,20,33,0.14) 42%, transparent 74%)',
        }}
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {FOOTER_EMBERS.map((em, idx) => (
          <span
            key={idx}
            className="footer-ember absolute rounded-full"
            style={
              {
                left: em.left,
                bottom: em.bottom,
                width: `${em.size}px`,
                height: `${em.size}px`,
                background: 'radial-gradient(circle, #FFB84A 0%, #FF6029 65%, transparent 100%)',
                '--ember-dur': em.dur,
                '--ember-delay': em.delay,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      <div className="container-editorial relative z-10">
        {/* Top Wordmark + Return-to-Top Control */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-10 border-b border-white/10">
          <div>
            <p className="text-[10px] tracking-[0.34em] uppercase text-[#FFB84A]/85 mb-2">
              {festival.edition.subtitle} · NIT Agartala
            </p>
            <h2 className="font-display text-3xl sm:text-5xl tracking-[0.08em] text-[#f5efe6] leading-none">
              MOKSHA <span className="gold-text-gradient">{festival.edition.roman}</span>
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('hero')}
            className="btn-secondary-editorial self-start sm:self-auto rounded-full px-5 py-2.5 text-[10px] sm:text-[11px] tracking-[0.24em] uppercase min-h-[44px] cursor-pointer whitespace-nowrap"
          >
            <span>Return to Top</span>
            <ArrowUp className="w-3.5 h-3.5 text-amber-300" />
          </button>
        </div>

        {/* Structured Institutional Colophon Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 py-12 border-b border-white/10">
          {/* Identity & Stewardship */}
          <div className="sm:col-span-2 lg:col-span-4 space-y-3">
            <p className="text-[10px] tracking-[0.28em] uppercase text-amber-300/80">
              Festival Identity
            </p>
            <p className="font-serif-body italic text-lg text-[#f5efe6]/90">
              {festival.edition.tagline}
            </p>
            <p className="text-xs sm:text-sm text-[#8b91a6] leading-[1.7] max-w-sm">
              Organised by Gymkhana, National Institute of Technology Agartala · Board of Cultural
              Committee.
            </p>
          </div>

          {/* Programme Chapters */}
          <div className="lg:col-span-4 space-y-3">
            <p className="text-[10px] tracking-[0.28em] uppercase text-amber-300/80">
              Programme Chapters
            </p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs sm:text-sm text-[#c9c5bc]">
              {CHAPTER_INDEX_ITEMS.slice(0, 8).map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    className="hover:text-[#fff3cf] transition-colors cursor-pointer py-1 text-left inline-flex items-baseline gap-2"
                  >
                    <span className="font-editorial text-[10px] text-amber-300/65 w-5">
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
            <p className="text-[10px] tracking-[0.28em] uppercase text-amber-300/80">
              Campus &amp; Official Contact
            </p>
            <p className="text-xs sm:text-sm text-[#c9c5bc]">
              <a
                href={`mailto:${festival.links.contactEmail}`}
                className="text-[#fff3cf] hover:underline break-all"
              >
                {festival.links.contactEmail}
              </a>
            </p>
            <p className="text-xs sm:text-sm text-[#8b91a6] leading-relaxed">
              National Institute of Technology Agartala
              <br />
              Jirania, Agartala, Tripura — 799046, India
            </p>
            <div className="flex flex-wrap gap-x-5 gap-y-2 pt-2 text-[10px] sm:text-[11px] tracking-[0.22em] uppercase text-[#c9c5bc]">
              <a
                href={festival.links.instagram}
                target="_blank"
                rel="noreferrer"
                className="hover:text-[#fff3cf] transition-colors py-1"
              >
                Instagram
              </a>
              <a
                href={festival.links.youtube}
                target="_blank"
                rel="noreferrer"
                className="hover:text-[#fff3cf] transition-colors py-1"
              >
                YouTube
              </a>
              <a
                href={festival.links.facebook}
                target="_blank"
                rel="noreferrer"
                className="hover:text-[#fff3cf] transition-colors py-1"
              >
                Facebook
              </a>
              <a
                href={festival.links.officialWebsite}
                target="_blank"
                rel="noreferrer"
                className="hover:text-[#fff3cf] transition-colors py-1"
              >
                nita.ac.in
              </a>
            </div>
          </div>
        </div>

        {/* Legal & Creator Signature */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <p className="text-[10px] sm:text-[11px] tracking-[0.18em] uppercase text-[#5c6278]">
            &copy; {festival.dates.yearTarget} MOKSHA X · GYMKHANA, NIT AGARTALA. ALL RIGHTS
            RESERVED.
          </p>

          <p className="text-[11px] tracking-[0.3em] uppercase font-medium shimmer-credit">
            CREATED BY SHIVRAJ &amp; SWARAJ
          </p>
        </div>
      </div>
    </footer>
  )
}
