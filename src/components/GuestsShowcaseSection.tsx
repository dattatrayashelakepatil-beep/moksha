import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, X } from 'lucide-react'
import {
  buildLegacyArchiveEntries,
  computeArchiveSlotTransform,
  DEFAULT_FEATURED_GUEST_ID,
  filterArchiveEntries,
  LEGACY_EDITION_FILTERS,
  resolveSelectedIndex,
  stepArchiveIndex,
  type LegacyArchiveEntry,
  type LegacyEditionFilter,
} from '../config/legacyArchiveLogic'
import { MokshaButton } from './ui/MokshaButton'

interface GuestsShowcaseSectionProps {
  onModalOpenChange?: (open: boolean) => void
  onScrollToY?: (targetY: number) => void
}

interface ArchivalPlateMediaProps {
  entry: LegacyArchiveEntry
  featured: boolean
  imageFailed: boolean
  onImageError: (id: string) => void
  monograph?: boolean
}

function ArchivalPlateMedia({
  entry,
  featured,
  imageFailed,
  onImageError,
  monograph = false,
}: ArchivalPlateMediaProps) {
  const showPhoto = entry.hasAuthenticPhoto && Boolean(entry.profile.imageUrl) && !imageFailed

  if (showPhoto && entry.profile.imageUrl) {
    return (
      <div
        className="legacy-print-mat relative w-full"
        style={{ aspectRatio: monograph ? entry.aspectRatioCss : '4 / 5' }}
      >
        <img
          src={entry.profile.imageUrl}
          alt={`${entry.profile.name} — ${entry.editionTitle}`}
          loading={featured || monograph ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => onImageError(entry.profile.id)}
          className="h-full w-full object-cover transition-transform duration-700 ease-out"
          style={{
            objectPosition: entry.focalPoint,
            filter: entry.imageFilter,
            transform: featured ? 'scale(1.015)' : 'scale(1)',
          }}
        />

        {/* Warm archival tungsten glaze harmonizing diverse press/stage photographs into obsidian */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: `linear-gradient(180deg, rgba(18, 12, 8, ${
              entry.warmGlazeOpacity * 0.45
            }) 0%, rgba(169, 67, 18, ${entry.warmGlazeOpacity * 0.28}) 52%, rgba(8, 6, 4, ${
              0.42 + entry.warmGlazeOpacity * 0.4
            }) 100%)`,
          }}
        />

        {/* Subtle museum dark-room edge vignette */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 84% 78% at 50% 42%, transparent 48%, rgba(8, 6, 4, 0.54) 100%)',
          }}
        />
      </div>
    )
  }

  // Honest museum typographic archival plate for performers without a verified local photograph
  return (
    <div
      className="legacy-print-mat relative flex w-full flex-col justify-between p-5 sm:p-6"
      style={{
        aspectRatio: monograph ? '4 / 5' : '4 / 5',
        background:
          'radial-gradient(circle at 50% 24%, rgba(217, 92, 24, 0.14) 0%, rgba(21, 16, 12, 0.96) 58%, #0c0907 100%)',
      }}
    >
      <div className="flex items-center justify-between text-[10px] font-medium tracking-[0.18em] text-[#B9A482] uppercase">
        <span>{entry.catalogCode}</span>
        <span>{entry.yearDisplay}</span>
      </div>

      <div className="my-auto flex flex-col items-center text-center py-4">
        <span className="font-display text-5xl sm:text-6xl font-medium tracking-[0.16em] text-[#E8C98D]/85 select-none">
          {entry.profile.monogram}
        </span>
        <div className="my-4 h-px w-12 bg-gradient-to-r from-transparent via-[#F2A33A]/55 to-transparent" />
        <p className="font-display text-lg sm:text-xl font-medium text-[#FFF0D6] leading-snug">
          {entry.profile.name}
        </p>
        <p className="mt-1.5 text-[11px] text-[#C8B698] leading-snug max-w-[20ch]">
          {entry.categoryLabel}
        </p>
      </div>

      <div className="flex items-center justify-between pt-3 border-t border-[#FFF0D6]/[0.07] text-[10px] tracking-[0.14em] text-[#9E8B6E] uppercase">
        <span>{entry.editionTitle}</span>
        <span>Archive Plate</span>
      </div>
    </div>
  )
}

export function GuestsShowcaseSection({ onModalOpenChange }: GuestsShowcaseSectionProps) {
  const allEntries = useMemo(() => buildLegacyArchiveEntries(), [])
  const [activeFilter, setActiveFilter] = useState<LegacyEditionFilter>('all')
  const [selectedId, setSelectedId] = useState<string>(DEFAULT_FEATURED_GUEST_ID)
  const [monographOpen, setMonographOpen] = useState(false)
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({})
  const [stageWidth, setStageWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? Math.min(1240, window.innerWidth) : 1200
  )

  const stageRef = useRef<HTMLDivElement | null>(null)
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null)

  const filteredEntries = useMemo(
    () => filterArchiveEntries(allEntries, activeFilter),
    [allEntries, activeFilter]
  )

  const activeIndex = useMemo(
    () => resolveSelectedIndex(filteredEntries, selectedId),
    [filteredEntries, selectedId]
  )

  const activeEntry = filteredEntries[activeIndex] ?? allEntries[0]

  const filterCounts = useMemo(() => {
    const counts: Record<LegacyEditionFilter, number> = {
      all: allEntries.length,
      verified: 0,
      'pre-2015': 0,
      honours: 0,
    }
    for (const item of allEntries) {
      counts[item.editionGroup] += 1
    }
    return counts
  }, [allEntries])

  const handleImageError = useCallback((id: string) => {
    setFailedImages((prev) => (prev[id] ? prev : { ...prev, [id]: true }))
  }, [])

  // Measure actual exhibition stage width for crisp desktop / tablet / mobile 3D geometry
  useEffect(() => {
    const el = stageRef.current
    if (!el) return

    const updateWidth = () => {
      const w = el.clientWidth
      if (w > 0) setStageWidth(w)
    }

    updateWidth()
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateWidth)
      ro.observe(el)
      return () => ro.disconnect()
    }
    window.addEventListener('resize', updateWidth)
    return () => window.removeEventListener('resize', updateWidth)
  }, [])

  const selectEntryByIndex = useCallback(
    (nextIndex: number) => {
      const target = filteredEntries[nextIndex]
      if (target) setSelectedId(target.profile.id)
    },
    [filteredEntries]
  )

  const handleStep = useCallback(
    (delta: -1 | 1) => {
      const nextIndex = stepArchiveIndex(activeIndex, filteredEntries.length, delta)
      selectEntryByIndex(nextIndex)
    },
    [activeIndex, filteredEntries.length, selectEntryByIndex]
  )

  const handleFilterChange = useCallback(
    (nextFilter: LegacyEditionFilter) => {
      setActiveFilter(nextFilter)
      const nextList = filterArchiveEntries(allEntries, nextFilter)
      const keepExisting = nextList.some((e) => e.profile.id === selectedId)
      if (!keepExisting && nextList.length > 0) {
        const preferred =
          nextList.find((e) => e.profile.id === DEFAULT_FEATURED_GUEST_ID) ?? nextList[0]
        setSelectedId(preferred.profile.id)
      }
    },
    [allEntries, selectedId]
  )

  // Sync scroll lock when Monograph opens or closes
  useEffect(() => {
    onModalOpenChange?.(monographOpen)
    return () => {
      if (monographOpen) onModalOpenChange?.(false)
    }
  }, [monographOpen, onModalOpenChange])

  // Keyboard navigation while Monograph modal is open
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

  const progressRatio =
    filteredEntries.length > 0 ? ((activeIndex + 1) / filteredEntries.length) * 100 : 100

  const handleStageKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      handleStep(1)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      handleStep(-1)
    }
  }

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0]
    if (!touch) return
    swipeStartRef.current = { x: touch.clientX, y: touch.clientY }
  }

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current
    swipeStartRef.current = null
    const touch = e.changedTouches[0]
    if (!start || !touch) return
    const dx = touch.clientX - start.x
    const dy = touch.clientY - start.y
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      handleStep(dx < 0 ? 1 : -1)
    }
  }

  return (
    <section
      id="guests"
      data-scene="guests"
      aria-labelledby="legacy-archive-heading"
      className="relative overflow-x-clip bg-[#080604] py-16 sm:py-24 lg:py-28"
    >
      {/* Subtle overhead museum spotlight illuminating the gallery wall */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[560px]"
        style={{
          background:
            'radial-gradient(ellipse 58% 46% at 50% 34%, rgba(217, 92, 24, 0.11) 0%, rgba(169, 67, 18, 0.04) 44%, transparent 78%)',
        }}
      />

      <div className="relative z-10 mx-auto max-w-[1380px] px-5 sm:px-8 lg:px-12">
        {/* Editorial Section Header */}
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2
              id="legacy-archive-heading"
              className="font-display text-3xl sm:text-5xl lg:text-[3.4rem] font-medium tracking-[0.06em] text-[#FFF0D6] leading-[1.06]"
            >
              THE LEGACY ARCHIVE
            </h2>
            <p className="mt-3 font-sans text-base sm:text-lg text-[#E8C98D] font-normal tracking-[0.01em]">
              Legends Who Have Graced Our Stage.
            </p>
          </div>

          <p className="max-w-md text-sm text-[#B8A68B] leading-relaxed lg:text-right">
            A curated exhibition of headline musicians, writers, poets, and distinguished guests
            from past editions of MOKSHA at NIT Agartala.
          </p>
        </div>

        {/* Truthful Edition Filter Strip */}
        <div
          role="tablist"
          aria-label="Filter archive by edition category"
          className="mt-8 sm:mt-10 flex flex-wrap items-center gap-2.5 sm:gap-3"
        >
          {LEGACY_EDITION_FILTERS.map((option) => {
            const isSelected = activeFilter === option.id
            return (
              <MokshaButton
                key={option.id}
                role="tab"
                aria-selected={isSelected}
                variant="secondary"
                size="sm"
                active={isSelected}
                onClick={() => handleFilterChange(option.id)}
              >
                <span>{option.label}</span>
                <span
                  className={`text-[11px] tabular-nums ${
                    isSelected ? 'text-[#FFC15A]' : 'text-[#9E8B6E]'
                  }`}
                >
                  {filterCounts[option.id]}
                </span>
              </MokshaButton>
            )
          })}
        </div>

        {/* 3D Museum Exhibition Wall */}
        <div
          ref={stageRef}
          tabIndex={0}
          role="region"
          aria-roledescription="exhibition gallery"
          aria-label="The Legacy Archive 3D Exhibition"
          onKeyDown={handleStageKeyDown}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="legacy-exhibition-stage relative mt-10 sm:mt-12 h-[420px] sm:h-[500px] lg:h-[560px] w-full select-none focus-visible:outline-2 focus-visible:outline-[#FFF0D6] focus-visible:outline-offset-4"
        >
          {/* Quiet architectural wall baseline behind prints */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-4 top-1/2 h-px -translate-y-1/2 bg-gradient-to-r from-transparent via-[#FFF0D6]/[0.07] to-transparent"
          />

          {/* Warm stage plinth glow directly beneath featured center print */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 left-1/2 h-16 w-[320px] sm:w-[460px] -translate-x-1/2 rounded-full"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(242, 163, 58, 0.14) 0%, rgba(169, 67, 18, 0.05) 45%, transparent 74%)',
            }}
          />

          {filteredEntries.map((entry, idx) => {
            const slot = computeArchiveSlotTransform(
              idx,
              activeIndex,
              filteredEntries.length,
              stageWidth
            )
            const isFeatured = slot.offset === 0

            return (
              <button
                key={entry.profile.id}
                type="button"
                aria-current={isFeatured ? 'true' : undefined}
                aria-label={
                  isFeatured
                    ? `${entry.profile.name}, featured portrait. Open monograph`
                    : `Focus ${entry.profile.name}, ${entry.editionTitle}`
                }
                tabIndex={slot.visible ? 0 : -1}
                onClick={() => {
                  if (isFeatured) {
                    setMonographOpen(true)
                  } else {
                    setSelectedId(entry.profile.id)
                  }
                }}
                className="group absolute left-1/2 top-1/2 w-[238px] sm:w-[292px] lg:w-[324px] cursor-pointer border-0 bg-transparent p-0 text-left focus-visible:outline-2 focus-visible:outline-[#FFF0D6] focus-visible:outline-offset-6"
                style={{
                  zIndex: slot.zIndex,
                  opacity: slot.opacity,
                  pointerEvents: slot.visible ? 'auto' : 'none',
                  transform: `translate3d(calc(-50% + ${slot.xPx}px), calc(-50% + ${slot.yPx}px), ${slot.zPx}px) rotateY(${slot.rotateYDeg}deg) rotateX(${slot.rotateXDeg}deg) scale(${slot.scale})`,
                  transition:
                    'transform 680ms cubic-bezier(0.22, 1, 0.36, 1), opacity 520ms cubic-bezier(0.22, 1, 0.36, 1), filter 520ms cubic-bezier(0.22, 1, 0.36, 1)',
                  filter: `brightness(${slot.brightness})`,
                  transformStyle: 'preserve-3d',
                }}
              >
                <div
                  className={`legacy-print-plate p-3 sm:p-3.5 ${
                    isFeatured
                      ? 'is-featured'
                      : 'group-hover:brightness-110 transition-all duration-300'
                  }`}
                >
                  {/* Mounted Archival Photograph or Typographic Plate */}
                  <ArchivalPlateMedia
                    entry={entry}
                    featured={isFeatured}
                    imageFailed={Boolean(failedImages[entry.profile.id])}
                    onImageError={handleImageError}
                  />

                  {/* Physical Museum Plate Engraving beneath the framed photograph */}
                  <div className="mt-3 flex items-baseline justify-between gap-3 px-0.5">
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm sm:text-[15px] font-medium text-[#FFF0D6] tracking-[0.03em]">
                        {entry.profile.name}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-[#B8A68B]">
                        {entry.editionTitle} · {entry.yearDisplay}
                      </p>
                    </div>
                    <span className="shrink-0 text-[10px] font-semibold tracking-[0.14em] text-[#E8C98D] uppercase">
                      {isFeatured ? 'Monograph' : entry.catalogCode}
                    </span>
                  </div>
                </div>
              </button>
            )
          })}
        </div>

        {/* Integrated Editorial Information Panel */}
        {activeEntry && (
          <div className="mt-8 sm:mt-10 border-t border-[#FFF0D6]/[0.09] pt-8 sm:pt-10">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-end">
              {/* Performer Record Copy */}
              <div className="lg:col-span-8">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium tracking-[0.12em] uppercase">
                  <span className="text-[#F2A33A]">{activeEntry.editionTitle}</span>
                  <span aria-hidden="true" className="text-[#6F5E48]">
                    ·
                  </span>
                  <span className="text-[#D8C6AA] tabular-nums">{activeEntry.yearDisplay}</span>
                  <span aria-hidden="true" className="text-[#6F5E48]">
                    ·
                  </span>
                  <span
                    className={
                      activeEntry.isVerified ? 'text-[#FFC15A]' : 'text-[#9E8B6E]'
                    }
                  >
                    {activeEntry.statusLabel}
                  </span>
                </div>

                <h3 className="mt-2.5 font-display text-2xl sm:text-3xl lg:text-[2.35rem] font-medium tracking-[0.03em] text-[#FFF0D6] leading-tight">
                  {activeEntry.profile.name}
                </h3>

                <p className="mt-1.5 text-sm sm:text-[15px] font-medium text-[#E8C98D]">
                  {activeEntry.categoryLabel}
                  {activeEntry.profile.eventAssociation
                    ? ` — ${activeEntry.profile.eventAssociation}`
                    : ''}
                </p>

                <p className="mt-4 max-w-2xl text-sm sm:text-[15px] leading-relaxed text-[#C8B698]">
                  {activeEntry.profile.description}
                </p>
              </div>

              {/* Navigation Controls & Progress Indicator */}
              <div className="flex flex-col gap-5 lg:col-span-4 lg:items-end">
                {/* Progress Indicator */}
                <div className="w-full max-w-xs">
                  <div className="flex items-center justify-between text-xs font-medium tabular-nums text-[#C8B698]">
                    <span className="tracking-[0.12em] uppercase text-[#9E8B6E]">
                      {activeEntry.catalogCode}
                    </span>
                    <span>
                      <strong className="text-[#FFF0D6] font-semibold">
                        {String(activeIndex + 1).padStart(2, '0')}
                      </strong>{' '}
                      / {String(filteredEntries.length).padStart(2, '0')}
                    </span>
                  </div>
                  <div className="mt-2 h-[2px] w-full bg-[#241C16] overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#D95C18] via-[#F2A33A] to-[#FFC15A] transition-all duration-500 ease-out"
                      style={{ width: `${progressRatio}%` }}
                    />
                  </div>
                </div>

                {/* Tactile 3D Navigation + Monograph Action */}
                <div className="flex flex-wrap items-center gap-3">
                  <MokshaButton
                    variant="icon"
                    size="md"
                    aria-label="Previous performer"
                    onClick={() => handleStep(-1)}
                    disabled={filteredEntries.length <= 1}
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  </MokshaButton>

                  <MokshaButton
                    variant="icon"
                    size="md"
                    aria-label="Next performer"
                    onClick={() => handleStep(1)}
                    disabled={filteredEntries.length <= 1}
                  >
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </MokshaButton>

                  <MokshaButton
                    variant="primary"
                    size="md"
                    onClick={() => setMonographOpen(true)}
                  >
                    <BookOpen className="h-4 w-4" aria-hidden="true" />
                    <span>Monograph</span>
                  </MokshaButton>
                </div>
              </div>
            </div>

            {/* Selectable Archive Entry Strip */}
            <div className="mt-8 sm:mt-10 pt-6 border-t border-[#FFF0D6]/[0.06]">
              <div
                aria-label="Archive entries"
                className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:flex lg:flex-wrap lg:gap-2.5"
              >
                {filteredEntries.map((entry, idx) => {
                  const isSelected = idx === activeIndex
                  return (
                    <button
                      key={entry.profile.id}
                      type="button"
                      onClick={() => setSelectedId(entry.profile.id)}
                      aria-pressed={isSelected}
                      className={`legacy-index-item min-h-[38px] px-2.5 py-1.5 text-left ${
                        isSelected ? 'is-selected' : ''
                      }`}
                    >
                      {entry.hasAuthenticPhoto &&
                      entry.profile.imageUrl &&
                      !failedImages[entry.profile.id] ? (
                        <img
                          src={entry.profile.imageUrl}
                          alt=""
                          aria-hidden="true"
                          className="h-7 w-7 shrink-0 rounded-[2px] object-cover"
                          style={{
                            objectPosition: entry.focalPoint,
                            filter: entry.imageFilter,
                          }}
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] bg-[#0B0806] font-display text-[10px] tracking-[0.08em] text-[#E8C98D]"
                        >
                          {entry.profile.monogram}
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold leading-tight">
                          {entry.profile.name}
                        </span>
                        <span className="block truncate text-[10px] text-[#9E8B6E] leading-tight mt-0.5">
                          {entry.yearDisplay}
                        </span>
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Expanded Editorial Monograph Modal */}
      {monographOpen && activeEntry && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="monograph-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#060403]/88 p-4 sm:p-6 lg:p-10 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMonographOpen(false)
          }}
        >
          <div
            className="relative my-auto w-full max-w-4xl rounded-[6px] bg-[#120D0A] p-5 sm:p-8 lg:p-10"
            style={{
              boxShadow:
                'inset 0 1px 0 rgba(255, 240, 214, 0.14), 0 36px 96px rgba(0, 0, 0, 0.9), 0 10px 30px rgba(0, 0, 0, 0.72)',
            }}
          >
            {/* Modal Top Bar */}
            <div className="flex items-center justify-between gap-4 pb-5 border-b border-[#FFF0D6]/[0.08]">
              <div className="flex items-center gap-3 text-xs tracking-[0.14em] uppercase">
                <span className="text-[#F2A33A] font-semibold">{activeEntry.catalogCode}</span>
                <span aria-hidden="true" className="text-[#6F5E48]">
                  ·
                </span>
                <span className="text-[#C8B698]">Legacy Monograph</span>
              </div>

              <MokshaButton
                variant="icon"
                size="sm"
                aria-label="Close monograph"
                onClick={() => setMonographOpen(false)}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </MokshaButton>
            </div>

            {/* Modal Content Grid */}
            <div className="mt-6 grid grid-cols-1 gap-7 md:grid-cols-12 md:items-start">
              {/* Large Framed Portrait */}
              <div className="md:col-span-5">
                <div className="legacy-print-plate is-featured p-3">
                  <ArchivalPlateMedia
                    entry={activeEntry}
                    featured
                    monograph
                    imageFailed={Boolean(failedImages[activeEntry.profile.id])}
                    onImageError={handleImageError}
                  />
                </div>
              </div>

              {/* Structured Curatorial Typography */}
              <div className="md:col-span-7 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#E8C98D]">
                    {activeEntry.editionTitle} · {activeEntry.yearDisplay}
                  </p>

                  <h3
                    id="monograph-title"
                    className="mt-2 font-display text-2xl sm:text-4xl font-medium tracking-[0.03em] text-[#FFF0D6] leading-tight"
                  >
                    {activeEntry.profile.name}
                  </h3>

                  <p className="mt-2 text-sm sm:text-base font-medium text-[#D8C6AA]">
                    {activeEntry.categoryLabel}
                  </p>

                  <p className="mt-5 text-sm sm:text-[15px] leading-relaxed text-[#C8B698]">
                    {activeEntry.profile.description}
                  </p>

                  {/* Structured Archival Record Sheet */}
                  <dl className="mt-7 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-[#FFF0D6]/[0.08] pt-5">
                    <div>
                      <dt className="text-[11px] font-medium tracking-[0.12em] uppercase text-[#9E8B6E]">
                        MOKSHA Edition
                      </dt>
                      <dd className="mt-1 text-sm font-medium text-[#FFF0D6]">
                        {activeEntry.editionTitle}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-medium tracking-[0.12em] uppercase text-[#9E8B6E]">
                        Performance Year
                      </dt>
                      <dd className="mt-1 text-sm font-medium text-[#FFF0D6] tabular-nums">
                        {activeEntry.yearDisplay}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-medium tracking-[0.12em] uppercase text-[#9E8B6E]">
                        Stage Association
                      </dt>
                      <dd className="mt-1 text-sm font-medium text-[#FFF0D6]">
                        {activeEntry.profile.eventAssociation}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-medium tracking-[0.12em] uppercase text-[#9E8B6E]">
                        Archive Status
                      </dt>
                      <dd
                        className={`mt-1 text-sm font-semibold ${
                          activeEntry.isVerified ? 'text-[#FFC15A]' : 'text-[#D8C6AA]'
                        }`}
                      >
                        {activeEntry.statusLabel}
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* Monograph Footer Navigation */}
                <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#FFF0D6]/[0.08] pt-5">
                  <span className="text-xs tabular-nums text-[#9E8B6E]">
                    Entry {String(activeIndex + 1).padStart(2, '0')} of{' '}
                    {String(filteredEntries.length).padStart(2, '0')}
                  </span>

                  <div className="flex items-center gap-2.5">
                    <MokshaButton
                      variant="secondary"
                      size="sm"
                      onClick={() => handleStep(-1)}
                      disabled={filteredEntries.length <= 1}
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Previous</span>
                    </MokshaButton>
                    <MokshaButton
                      variant="secondary"
                      size="sm"
                      onClick={() => handleStep(1)}
                      disabled={filteredEntries.length <= 1}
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
