import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, X } from 'lucide-react'
import {
  buildLegacyArchiveEntries,
  DEFAULT_FEATURED_GUEST_ID,
  resolveSelectedIndex,
  stepArchiveIndex,
  type LegacyArchiveEntry,
} from '../config/legacyArchiveLogic'
import { MokshaButton } from './ui/MokshaButton'

interface GuestsShowcaseSectionProps {
  onModalOpenChange?: (open: boolean) => void
  onScrollToY?: (targetY: number) => void
}

interface ArchivalPlateMediaProps {
  entry: LegacyArchiveEntry
  featured?: boolean
  monograph?: boolean
}

function ArchivalPlateMedia({ entry, featured = false, monograph = false }: ArchivalPlateMediaProps) {
  if (!entry.profile.imageUrl) return null

  return (
    <div
      className="legacy-print-mat relative w-full overflow-hidden rounded-[4px]"
      style={{ aspectRatio: monograph ? entry.aspectRatioCss : '4 / 5' }}
    >
      <img
        src={entry.profile.imageUrl}
        alt={`${entry.profile.name} — ${entry.editionTitle}`}
        loading={featured || monograph ? 'eager' : 'lazy'}
        decoding="async"
        className="h-full w-full object-cover transition-transform duration-500 ease-out"
        style={{
          objectPosition: entry.focalPoint,
          filter: entry.imageFilter,
        }}
      />

      {/* Restrained dark-room obsidian perimeter vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 84% 80% at 50% 42%, transparent 52%, rgba(8, 6, 4, 0.56) 100%)',
        }}
      />
    </div>
  )
}

export function GuestsShowcaseSection({ onModalOpenChange }: GuestsShowcaseSectionProps) {
  const authenticEntries = useMemo(
    () =>
      buildLegacyArchiveEntries().filter(
        (entry) => entry.hasAuthenticPhoto && Boolean(entry.profile.imageUrl)
      ),
    []
  )

  const [selectedId, setSelectedId] = useState<string>(DEFAULT_FEATURED_GUEST_ID)
  const [monographOpen, setMonographOpen] = useState(false)

  const activeIndex = useMemo(
    () => resolveSelectedIndex(authenticEntries, selectedId),
    [authenticEntries, selectedId]
  )

  const activeEntry = authenticEntries[activeIndex] ?? authenticEntries[0]

  const selectEntryByIndex = useCallback(
    (nextIndex: number) => {
      const target = authenticEntries[nextIndex]
      if (target) setSelectedId(target.profile.id)
    },
    [authenticEntries]
  )

  const handleStep = useCallback(
    (delta: -1 | 1) => {
      const nextIndex = stepArchiveIndex(activeIndex, authenticEntries.length, delta)
      selectEntryByIndex(nextIndex)
    },
    [activeIndex, authenticEntries.length, selectEntryByIndex]
  )

  useEffect(() => {
    onModalOpenChange?.(monographOpen)
    return () => {
      if (monographOpen) onModalOpenChange?.(false)
    }
  }, [monographOpen, onModalOpenChange])

  useEffect(() => {
    if (!monographOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMonographOpen(false)
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        handleStep(1)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        handleStep(-1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [monographOpen, handleStep])

  if (!activeEntry) return null

  return (
    <section
      id="guests"
      data-scene="guests"
      aria-labelledby="legacy-archive-heading"
      className="relative overflow-x-clip bg-[#080604] py-20 sm:py-24 lg:py-32 scroll-mt-20"
    >
      <div className="relative z-10 container-editorial xl:pr-14 px-5 sm:px-8 lg:px-14">
        {/* Curated Visual Exhibition Composition — Large Archival Portrait + Editorial Selection */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
          {/* Left: Selected Featured Archival Portrait Plate */}
          <div className="lg:col-span-5" data-reveal="up">
            <button
              type="button"
              onClick={() => setMonographOpen(true)}
              aria-label={`Inspect ${activeEntry.profile.name} monograph`}
              className="group block w-full max-w-[440px] mx-auto lg:mx-0 text-left cursor-pointer border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-[#E8C98D] focus-visible:outline-offset-4"
            >
              <div className="legacy-print-plate is-featured p-3 sm:p-4 rounded-[4px]">
                <ArchivalPlateMedia entry={activeEntry} featured />
                <div className="mt-3.5 flex items-baseline justify-between gap-4 px-1">
                  <span className="font-display text-lg font-medium text-[#FFF0D6]">
                    {activeEntry.profile.name}
                  </span>
                  <span className="type-meta text-[#E8C98D] shrink-0">
                    {activeEntry.yearDisplay}
                  </span>
                </div>
              </div>
            </button>
          </div>

          {/* Right: Curatorial Exhibition Notes & Asymmetric Portrait Selector */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-10" data-reveal="up">
            <div className="space-y-6">
              <div>
                <p className="type-meta text-[#E8C98D] mb-3">Legacy Exhibition</p>
                <h2
                  id="legacy-archive-heading"
                  className="type-section text-[#FFF0D6]"
                >
                  Artists &amp; Voices <span className="text-gold">Archive</span>
                </h2>
              </div>

              {/* Selected Performer Details */}
              <div className="pt-6 border-t border-[#A98743]/24 space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <span className="type-meta text-[#E8C98D]">
                    {activeEntry.editionTitle} · {activeEntry.yearDisplay}
                  </span>
                  <span className="type-meta text-[#D8C5A5]/80">
                    {activeEntry.profile.eventAssociation}
                  </span>
                </div>

                <h3 className="font-display text-3xl sm:text-4xl font-medium text-[#FFF0D6] leading-[1.1]">
                  {activeEntry.profile.name}
                </h3>

                <p className="font-body text-base text-[#E8C98D]">
                  {activeEntry.categoryLabel}
                </p>

                <p className="type-body text-[#D8C5A5] max-w-[50ch]">
                  {activeEntry.profile.description}
                </p>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <MokshaButton
                    variant="secondary"
                    size="sm"
                    onClick={() => handleStep(-1)}
                    aria-label="Previous archive portrait"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Previous</span>
                  </MokshaButton>
                  <MokshaButton
                    variant="secondary"
                    size="sm"
                    onClick={() => handleStep(1)}
                    aria-label="Next archive portrait"
                  >
                    <span>Next</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </MokshaButton>
                  <MokshaButton
                    variant="text"
                    size="sm"
                    onClick={() => setMonographOpen(true)}
                  >
                    Inspect Portrait
                  </MokshaButton>
                </div>
              </div>
            </div>

            {/* Staggered Authentic Portrait Contact Sheet (No Decorative Numbers, No Placeholders) */}
            <div className="pt-6 border-t border-[#A98743]/18">
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 sm:gap-4 items-end">
                {authenticEntries.map((entry, idx) => {
                  const isSelected = entry.profile.id === activeEntry.profile.id
                  const staggerOffset = idx % 2 === 1 ? 'sm:translate-y-2' : ''
                  return (
                    <button
                      key={entry.profile.id}
                      type="button"
                      onClick={() => setSelectedId(entry.profile.id)}
                      aria-current={isSelected ? 'true' : undefined}
                      aria-label={`Select ${entry.profile.name}`}
                      className={`group text-left cursor-pointer border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-[#E8C98D] focus-visible:outline-offset-2 ${staggerOffset}`}
                    >
                      <div
                        className={`relative overflow-hidden rounded-[3px] aspect-[4/5] bg-[#15100C] transition-opacity duration-200 ${
                          isSelected
                            ? 'ring-1 ring-[#E8C98D] opacity-100'
                            : 'opacity-55 group-hover:opacity-90'
                        }`}
                      >
                        <img
                          src={entry.profile.imageUrl}
                          alt={entry.profile.name}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                          style={{
                            objectPosition: entry.focalPoint,
                            filter: entry.imageFilter,
                          }}
                        />
                      </div>
                      <p
                        className={`mt-1.5 truncate font-body text-[11px] transition-colors ${
                          isSelected ? 'text-[#E8C98D] font-medium' : 'text-[#D8C5A5]/75'
                        }`}
                      >
                        {entry.profile.name}
                      </p>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Expanded Archival Monograph Modal */}
      {monographOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="monograph-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#080604]/92 p-4 sm:p-6 lg:p-10 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMonographOpen(false)
          }}
        >
          <div className="relative my-auto w-full max-w-4xl rounded-[4px] border border-[#A98743]/28 bg-[#15100C] p-5 sm:p-8 lg:p-10">
            <div className="flex items-center justify-between gap-4 pb-5 border-b border-[#FFF0D6]/[0.08]">
              <span className="type-meta text-[#E8C98D]">
                {activeEntry.editionTitle} · {activeEntry.yearDisplay}
              </span>

              <MokshaButton
                variant="icon"
                size="sm"
                aria-label="Close monograph"
                onClick={() => setMonographOpen(false)}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </MokshaButton>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-7 md:grid-cols-12 md:items-start">
              <div className="md:col-span-5">
                <div className="legacy-print-plate is-featured p-3 rounded-[4px]">
                  <ArchivalPlateMedia entry={activeEntry} featured monograph />
                </div>
              </div>

              <div className="md:col-span-7 flex flex-col justify-between">
                <div>
                  <h3
                    id="monograph-title"
                    className="font-display text-3xl sm:text-4xl font-medium text-[#FFF0D6] leading-[1.08]"
                  >
                    {activeEntry.profile.name}
                  </h3>

                  <p className="mt-2 font-body text-base text-[#E8C98D]">
                    {activeEntry.categoryLabel}
                  </p>

                  <p className="mt-5 type-body text-[#D8C5A5]">
                    {activeEntry.profile.description}
                  </p>

                  <dl className="mt-7 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-[#FFF0D6]/[0.08] pt-5">
                    <div>
                      <dt className="type-meta text-[#D8C5A5]/70">Edition</dt>
                      <dd className="mt-1 font-body text-sm font-medium text-[#FFF0D6]">
                        {activeEntry.editionTitle}
                      </dd>
                    </div>
                    <div>
                      <dt className="type-meta text-[#D8C5A5]/70">Year</dt>
                      <dd className="mt-1 font-body text-sm font-medium text-[#FFF0D6] tabular-nums">
                        {activeEntry.yearDisplay}
                      </dd>
                    </div>
                    <div>
                      <dt className="type-meta text-[#D8C5A5]/70">Association</dt>
                      <dd className="mt-1 font-body text-sm font-medium text-[#FFF0D6]">
                        {activeEntry.profile.eventAssociation}
                      </dd>
                    </div>
                    <div>
                      <dt className="type-meta text-[#D8C5A5]/70">Record</dt>
                      <dd className="mt-1 font-body text-sm font-semibold text-[#E8C98D]">
                        {activeEntry.statusLabel}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#FFF0D6]/[0.08] pt-5">
                  <span className="type-meta tabular-nums text-[#D8C5A5]/70">
                    {activeIndex + 1} / {authenticEntries.length}
                  </span>

                  <div className="flex items-center gap-2.5">
                    <MokshaButton
                      variant="secondary"
                      size="sm"
                      onClick={() => handleStep(-1)}
                      disabled={authenticEntries.length <= 1}
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Previous</span>
                    </MokshaButton>
                    <MokshaButton
                      variant="secondary"
                      size="sm"
                      onClick={() => handleStep(1)}
                      disabled={authenticEntries.length <= 1}
                    >
                      <span>Next</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </MokshaButton>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
