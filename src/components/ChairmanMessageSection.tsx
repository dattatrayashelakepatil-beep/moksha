import { useState } from 'react'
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
      className="relative section-shell scroll-mt-20"
    >
      <div className="container-editorial max-w-6xl">
        <ChapterHeader
          index="08"
          kicker="Leadership"
          title={
            <>
              From the <span className="text-gold">Chairman.</span>
            </>
          }
          align="left"
          className="mb-10 sm:mb-12"
        />

        {/* Open Editorial Spread — Left-Anchored Letter without Empty Portrait Placeholder */}
        <div className="pt-8 sm:pt-12 border-t border-[#A98743]/22" data-reveal="up">
          <div className="relative">
            {/* Feather-edged scrim: keeps the letter legible over the live
                phoenix canvas without cutting a hard band across the sky. */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-x-6 -inset-y-10"
              style={{
                background:
                  'radial-gradient(85% 95% at 52% 44%, rgba(8, 6, 4, 0.93) 0%, rgba(8, 6, 4, 0.78) 58%, rgba(8, 6, 4, 0) 100%)',
              }}
            />

            <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
              {showImage ? (
                <div className="lg:col-span-4">
                  <div className="relative w-full max-w-[290px] aspect-[3/4] overflow-hidden rounded-[4px] bg-[#15100C]">
                    <img
                      src={chairman.photoUrl}
                      alt={chairman.name}
                      onError={() => setPhotoFailed(true)}
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                </div>
              ) : (
                <div className="lg:col-span-4 space-y-2 lg:sticky lg:top-28">
                  <p className="font-display text-2xl text-[#E8C98D]">
                    NIT Agartala
                  </p>
                  <p className="type-meta text-[#D8C5A5]/80">
                    Board of Cultural Committee
                  </p>
                </div>
              )}

              {/* Institutional Editorial Letter */}
              <div className="lg:col-span-8 space-y-6">
                <div className="type-body space-y-5 text-[#FFF0D6]/90 max-w-[56ch]">
                  {chairman.draftMessage.map((para, idx) => (
                    <p
                      key={idx}
                      className={
                        idx === 0
                          ? 'text-lg sm:text-xl leading-[1.6] text-[#FFF0D6]'
                          : 'text-[#D8C5A5]'
                      }
                    >
                      {para}
                    </p>
                  ))}
                </div>

                {/* Clean Institutional Attribution */}
                <div className="pt-6 space-y-1">
                  <p className="type-subheading text-[#FFF0D6]">
                    {chairman.name}
                  </p>
                  <p className="type-meta text-[#E8C98D]">
                    {chairman.designation}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
