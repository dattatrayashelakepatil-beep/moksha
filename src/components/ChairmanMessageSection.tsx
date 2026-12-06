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
          kicker="Leadership Address"
          title={
            <>
              From the <span className="italic font-medium gold-foil-text">Chairman.</span>
            </>
          }
          subtitle="Board of Cultural Committee · National Institute of Technology Agartala"
          align="left"
          className="mb-10 sm:mb-12"
        />

        {/* Open Editorial Spread — Unboxed Asymmetric Composition */}
        <div className="border-t border-[#80643B]/35 pt-10 sm:pt-14" data-reveal="up">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
            {/* Clean Rectangular Architectural Portrait Plate */}
            <div className="lg:col-span-4">
              <div className="relative w-full max-w-[290px] aspect-[3/4] overflow-hidden border border-[#80643B]/42 bg-[#15120D]">
                {showImage ? (
                  <img
                    src={chairman.photoUrl}
                    alt={chairman.name}
                    onError={() => setPhotoFailed(true)}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col justify-between p-6">
                    <span className="font-mono-meta text-[10px] tracking-[0.18em] uppercase text-[#B68D45]">
                      NIT Agartala
                    </span>
                    <div className="space-y-1.5">
                      <p className="font-display font-semibold text-2xl tracking-[0.01em] text-[#E4CC96]">
                        BCC Chairman
                      </p>
                      <p className="font-mono-meta text-[10px] tracking-[0.16em] uppercase text-[#9A8C70]">
                        Official Portrait Pending
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Institutional Editorial Letter */}
            <div className="lg:col-span-8 space-y-6">
              {chairman.isPlaceholder && (
                <p className="font-mono-meta text-[11px] tracking-[0.16em] uppercase text-[#B68D45]">
                  Draft Editorial Copy · Pending Official Approval
                </p>
              )}

              <div className="font-body space-y-5 text-[16px] sm:text-[17px] leading-[1.82] text-[#E4CC96]/90 max-w-[56ch]">
                {chairman.draftMessage.map((para, idx) => (
                  <p
                    key={idx}
                    className={
                      idx === 0
                        ? 'first-letter:font-display first-letter:font-semibold first-letter:text-5xl first-letter:text-[#B68D45] first-letter:float-left first-letter:mr-3 first-letter:leading-[0.88]'
                        : idx === chairman.draftMessage.length - 1
                          ? 'text-[#9A8C70] text-xs sm:text-sm pt-2'
                          : 'text-[#BEB08F]'
                    }
                  >
                    {para}
                  </p>
                ))}
              </div>

              {/* Clean Institutional Attribution */}
              <div className="pt-6 border-t border-[#80643B]/32 space-y-1">
                <p className="font-display font-semibold text-2xl sm:text-[1.75rem] tracking-[-0.005em] text-[#E4CC96]">
                  {chairman.name}
                </p>
                <p className="font-mono-meta text-[11px] tracking-[0.16em] uppercase text-[#B68D45]">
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
