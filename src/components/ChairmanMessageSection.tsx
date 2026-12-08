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

        {/* Open Editorial Spread — Unboxed Asymmetric Composition */}
        <div className="pt-8 sm:pt-12" data-reveal="up">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
            {/* Clean Rectangular Architectural Portrait Plate / Institutional Seal */}
            <div className="lg:col-span-4">
              <div className="relative w-full max-w-[290px] aspect-[4/3] lg:aspect-[3/4] overflow-hidden rounded-[6px] border border-[#FFF0D6]/[0.08] bg-[#15100C]">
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
                    <div className="my-auto flex flex-col items-start gap-2">
                      <span className="font-display italic text-5xl font-medium text-[#E8C98D]/85 leading-none select-none">
                        X
                      </span>
                      <span className="h-px w-10 bg-[#A98743]/45" aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                      <p className="type-subheading text-[#FFF0D6]">
                        BCC Chairman
                      </p>
                      <p className="type-meta text-[#D8C5A5]/75">
                        Board of Cultural Committee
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
    </section>
  )
}
