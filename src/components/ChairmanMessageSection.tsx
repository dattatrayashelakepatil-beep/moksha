import { useState } from 'react'
import { Award } from 'lucide-react'
import type { FestivalConfigData } from '../config/festivalData'
import { ChapterHeader } from './ui/SectionPrimitives'

interface ChairmanMessageSectionProps {
  festival: FestivalConfigData
}

export function ChairmanMessageSection({ festival }: ChairmanMessageSectionProps) {
  const [photoFailed, setPhotoFailed] = useState(false)
  const { chairman } = festival
  const showImage =
    Boolean(chairman.hasLocalPhoto || chairman.photoUrl.startsWith('http')) && !photoFailed

  return (
    <section
      id="chairman"
      data-scene="chairman"
      className="relative section-shell"
    >
      <div className="container-editorial max-w-6xl">
        <ChapterHeader
          index="08"
          kicker="Leadership Address"
          title="A MESSAGE FROM THE CHAIRMAN."
          subtitle="Board of Cultural Committee · National Institute of Technology Agartala"
          align="left"
          className="mb-10 sm:mb-12"
        />

        <div className="editorial-surface corner-frame rounded-2xl p-6 sm:p-10 lg:p-14 relative overflow-hidden" data-reveal="up">
          {/* Subtle institutional seal watermark in lower corner */}
          <svg
            viewBox="0 0 120 120"
            className="pointer-events-none select-none absolute -bottom-10 -right-10 w-44 h-44 text-amber-300/[0.045]"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="60" cy="60" r="52" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 4" />
            <circle cx="60" cy="60" r="40" stroke="currentColor" strokeWidth="1.5" />
            <path d="M60 22 L69 49 L96 60 L69 71 L60 98 L51 71 L24 60 L51 49 Z" stroke="currentColor" strokeWidth="1.5" />
          </svg>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-9 lg:gap-14 items-center relative z-10">
            {/* Arched Gold-Filigree Portrait Frame */}
            <div className="lg:col-span-5 flex justify-center">
              <div className="relative w-56 sm:w-72 lg:w-80 aspect-[3/4] rounded-t-full rounded-b-2xl p-[1.5px] bg-gradient-to-b from-amber-300/75 via-amber-500/30 to-indigo-400/20 shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
                <div className="w-full h-full rounded-t-full rounded-b-2xl overflow-hidden bg-[#050816] flex flex-col items-center justify-center relative">
                  {showImage ? (
                    <img
                      src={chairman.photoUrl}
                      alt={chairman.name}
                      onError={() => setPhotoFailed(true)}
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center p-6 text-center relative">
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 opacity-28"
                        style={{
                          backgroundImage:
                            'radial-gradient(circle at 50% 38%, rgba(223,178,91,0.32), transparent 64%)',
                        }}
                      />
                      <div className="relative z-10 w-20 h-20 sm:w-24 sm:h-24 rounded-full border border-amber-300/40 bg-amber-500/10 flex items-center justify-center mb-5">
                        <Award className="w-9 h-9 sm:w-10 sm:h-10 text-amber-300/85" />
                      </div>
                      <span className="relative z-10 font-editorial text-xs sm:text-sm tracking-[0.22em] uppercase text-[#fff3cf]">
                        BCC Chairman
                      </span>
                      <span className="relative z-10 mt-2 text-[10px] tracking-[0.24em] uppercase text-[#8b91a6]">
                        NIT Agartala
                      </span>
                      <span className="relative z-10 mt-3 text-[10px] tracking-[0.18em] uppercase text-[#5c6278]">
                        Official Portrait Pending
                      </span>
                    </div>
                  )}

                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-20 pointer-events-none"
                    style={{
                      background: 'linear-gradient(to top, rgba(2,3,11,0.92), transparent)',
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Institutional Editorial Letter */}
            <div className="lg:col-span-7 space-y-6">
              {chairman.isPlaceholder && (
                <p className="text-[10px] sm:text-[11px] tracking-[0.26em] uppercase text-amber-300/80 border-b border-white/10 pb-3">
                  Draft Editorial Copy · Pending Official Approval
                </p>
              )}

              <div className="space-y-4 text-sm sm:text-base lg:text-[16.5px] leading-[1.76] text-[#f5efe6]/90 max-w-[58ch]">
                {chairman.draftMessage.map((para, idx) => (
                  <p
                    key={idx}
                    className={
                      idx === 0
                        ? 'first-letter:font-display first-letter:text-4xl first-letter:text-[#fff3cf] first-letter:float-left first-letter:mr-2.5 first-letter:leading-[0.95]'
                        : idx === chairman.draftMessage.length - 1
                          ? 'text-[#8b91a6] italic text-xs sm:text-sm pt-2'
                          : ''
                    }
                  >
                    {para}
                  </p>
                ))}
              </div>

              {/* Calligraphic Signature & Designation */}
              <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <p className="font-script text-3xl sm:text-4xl text-[#fff3cf]/90 leading-none mb-2">
                    {chairman.signatureText}
                  </p>
                  <p className="font-editorial text-base sm:text-lg text-[#f5efe6]">
                    {chairman.name}
                  </p>
                  <p className="text-[11px] tracking-[0.2em] uppercase text-amber-300/75 mt-1">
                    {chairman.designation}
                  </p>
                </div>

                <svg
                  viewBox="0 0 140 36"
                  className="w-28 sm:w-32 h-8 text-amber-300/55 shrink-0"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M4 26 C26 8, 44 30, 68 16 C88 4, 108 28, 136 12"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
