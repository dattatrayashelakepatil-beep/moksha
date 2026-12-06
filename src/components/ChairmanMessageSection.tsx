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
      className="relative section-shell"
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

        {/* Open Editorial Spread — Unboxed Asymmetric Composition */}
        <div className="border-t border-[#A98743]/35 pt-10 sm:pt-14" data-reveal="up">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
            {/* Clean Rectangular Architectural Portrait Plate */}
            <div className="lg:col-span-4">
              <div className="relative w-full max-w-[290px] aspect-[3/4] overflow-hidden border border-[#A98743]/42 bg-[#15100C]">
                {showImage ? (
                  <img
                    src={chairman.photoUrl}
                    alt={chairman.name}
                    onError={() => setPhotoFailed(true)}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col justify-between p-6">
                    <span className="type-meta text-[#E8C98D]">
                      NIT Agartala
                    </span>
                    <div className="space-y-1.5">
                      <p className="type-subheading text-[#FFF0D6]">
                        BCC Chairman
                      </p>
                      <p className="type-meta text-[#D8C5A5]">
                        Portrait Pending
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Institutional Editorial Letter */}
            <div className="lg:col-span-8 space-y-6">
              <div className="type-body space-y-5 text-[#FFF0D6]/90 max-w-[56ch]">
                {chairman.draftMessage.map((para, idx) => (
                  <p
                    key={idx}
                    className={
                      idx === 0
                        ? 'first-letter:font-display first-letter:font-medium first-letter:text-5xl first-letter:text-[#E8C98D] first-letter:float-left first-letter:mr-3 first-letter:leading-[0.88]'
                        : idx === chairman.draftMessage.length - 1
                          ? 'text-[#D8C5A5]/80 text-xs sm:text-sm pt-2'
                          : 'text-[#D8C5A5]'
                    }
                  >
                    {para}
                  </p>
                ))}
              </div>

              {/* Clean Institutional Attribution */}
              <div className="pt-6 border-t border-[#A98743]/32 space-y-1">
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
    </section>
  )
}
