import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Camera, ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react'
import {
  GALLERY_CATEGORIES,
  GALLERY_PHOTOS,
  type GalleryCategory,
  type GalleryPhotoItem,
} from '../config/galleryData'
import { SectionHeading } from './ui/SectionPrimitives'
import { getLenis } from '../utils/smoothScroll'

export function GallerySection() {
  const [selectedCategory, setSelectedCategory] = useState<GalleryCategory>('All')
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)
  const restoreFocusRef = useRef<HTMLElement | null>(null)
  const closeBtnRef = useRef<HTMLButtonElement | null>(null)
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const touchStartX = useRef<number | null>(null)

  const filteredPhotos = useMemo(() => {
    if (selectedCategory === 'All') return GALLERY_PHOTOS
    return GALLERY_PHOTOS.filter((item) => item.category === selectedCategory)
  }, [selectedCategory])

  const openLightbox = (index: number) => {
    restoreFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    setLightboxIndex(index)
  }

  const closeLightbox = useCallback(() => {
    setLightboxIndex(null)
    window.requestAnimationFrame(() => {
      restoreFocusRef.current?.focus?.()
    })
  }, [])

  const stepLightbox = useCallback(
    (delta: number) => {
      setLightboxIndex((prev) => {
        if (prev === null || filteredPhotos.length === 0) return null
        return (prev + delta + filteredPhotos.length) % filteredPhotos.length
      })
    },
    [filteredPhotos.length]
  )

  useEffect(() => {
    if (lightboxIndex === null) return undefined

    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    getLenis()?.stop()
    window.requestAnimationFrame(() => closeBtnRef.current?.focus())

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        closeLightbox()
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        stepLightbox(1)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        stepLightbox(-1)
      } else if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
          )
        )
        if (focusables.length === 0) return
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      getLenis()?.start()
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [lightboxIndex, closeLightbox, stepLightbox])

  const activePhoto: GalleryPhotoItem | null =
    lightboxIndex !== null ? (filteredPhotos[lightboxIndex] ?? null) : null

  return (
    <section
      id="gallery"
      data-scene="chairman"
      aria-labelledby="gallery-heading"
      className="relative py-20 sm:py-28 px-5 sm:px-8 lg:px-14 xl:px-24 border-t border-[#A98743]/16"
    >
      <div className="container-editorial">
        <div className="mb-10">
          <SectionHeading
            id="gallery-heading"
            kicker="06 · Gallery"
            title={
              <>
                Memories From the <span className="text-gold">Grounds</span>
              </>
            }
          />
        </div>

        {/* Category Filters */}
        <div
          role="tablist"
          aria-label="Gallery categories"
          className="flex flex-wrap gap-2 mb-10"
        >
          {GALLERY_CATEGORIES.map((category) => {
            const active = selectedCategory === category
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSelectedCategory(category)
                  setLightboxIndex(null)
                }}
                className={`px-4 py-2 rounded-[5px] type-meta transition-all cursor-pointer min-h-[42px] border ${
                  active
                    ? 'bg-[#D95C18]/85 text-[#FFF0D6] border-[#F07822] shadow-[0_4px_14px_rgba(217,92,24,0.28)]'
                    : 'moksha-glass-subtle text-[#D8C5A5] hover:border-[#E8C98D]/55 hover:text-[#FFF0D6]'
                }`}
              >
                {category}
              </button>
            )
          })}
        </div>

        {/* Asymmetric Editorial Gallery Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-5 sm:gap-6">
          {filteredPhotos.map((photo, index) => {
            const colSpan =
              photo.featured || photo.aspect === 'wide'
                ? 'lg:col-span-7'
                : photo.aspect === 'tall'
                  ? 'lg:col-span-5'
                  : 'lg:col-span-4'
            const heightClass =
              photo.aspect === 'tall'
                ? 'min-h-[300px] sm:min-h-[340px]'
                : photo.aspect === 'wide'
                  ? 'min-h-[260px] sm:min-h-[320px]'
                  : 'min-h-[240px]'

            return (
              <button
                key={photo.id}
                type="button"
                onClick={() => openLightbox(index)}
                className={`${colSpan} ${heightClass} group relative text-left overflow-hidden rounded-md editorial-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC15A] cursor-pointer`}
              >
                {photo.imageUrl && !photo.isPlaceholder ? (
                  <img
                    src={photo.imageUrl}
                    alt={photo.title}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#18110C]/40 via-[#0E0A07]/30 to-[#1A120B]/40">
                    <Camera className="w-6 h-6 text-[#E8C98D]/55 mb-2" aria-hidden="true" />
                    <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#D8C5A5]/65">
                      Photo Pending
                    </span>
                  </div>
                )}

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080604]/90 via-transparent to-transparent"
                />

                <div className="absolute inset-x-0 bottom-0 p-5 flex items-end justify-between gap-3">
                  <div>
                    <span className="type-meta text-[#E8C98D]">{photo.category}</span>
                    <h3 className="mt-1 font-display text-lg text-[#FFF0D6] leading-snug">
                      {photo.title}
                    </h3>
                  </div>
                  <span className="w-9 h-9 rounded-sm border border-[#A98743]/40 bg-[#080604]/80 flex items-center justify-center text-[#FFC15A] shrink-0 group-hover:border-[#FFC15A]">
                    <Maximize2 className="w-4 h-4" aria-hidden="true" />
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Full-Screen Accessible Lightbox */}
      {activePhoto && lightboxIndex !== null && (
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.title}
          className="fixed inset-0 z-[140] bg-[#080604]/82 backdrop-blur-lg flex flex-col justify-between p-4 sm:p-8"
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return
            const endX = e.changedTouches[0]?.clientX ?? touchStartX.current
            const delta = touchStartX.current - endX
            touchStartX.current = null
            if (Math.abs(delta) > 40) {
              stepLightbox(delta > 0 ? 1 : -1)
            }
          }}
        >
          <div className="flex items-center justify-between gap-4">
            <span className="type-meta text-[#E8C98D]">
              {activePhoto.category} · {lightboxIndex + 1} / {filteredPhotos.length}
            </span>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={closeLightbox}
              aria-label="Close gallery lightbox"
              className="moksha-btn-icon w-11 h-11 min-w-[44px] min-h-[44px] rounded-sm"
            >
              <X className="w-5 h-5 text-[#FFF0D6]" aria-hidden="true" />
            </button>
          </div>

          <div className="my-auto flex items-center justify-center gap-4 max-w-5xl mx-auto w-full">
            <button
              type="button"
              onClick={() => stepLightbox(-1)}
              aria-label="Previous image"
              className="hidden sm:inline-flex moksha-btn-icon w-12 h-12 rounded-sm shrink-0"
            >
              <ChevronLeft className="w-5 h-5 text-[#E8C98D]" aria-hidden="true" />
            </button>

            <div className="w-full max-h-[68vh] rounded-md moksha-glass-panel overflow-hidden flex flex-col items-center justify-center">
              {activePhoto.imageUrl && !activePhoto.isPlaceholder ? (
                <img
                  src={activePhoto.imageUrl}
                  alt={activePhoto.title}
                  className="max-h-[64vh] w-auto object-contain"
                />
              ) : (
                <div className="py-20 px-8 text-center">
                  <Camera className="w-10 h-10 text-[#E8C98D]/70 mx-auto mb-3" aria-hidden="true" />
                  <p className="type-meta text-[#FFC15A] tracking-[0.18em]">
                    {activePhoto.edition}
                  </p>
                  <p className="mt-2 font-body text-sm text-[#D8C5A5]/80 max-w-md mx-auto">
                    {activePhoto.caption}
                  </p>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => stepLightbox(1)}
              aria-label="Next image"
              className="hidden sm:inline-flex moksha-btn-icon w-12 h-12 rounded-sm shrink-0"
            >
              <ChevronRight className="w-5 h-5 text-[#E8C98D]" aria-hidden="true" />
            </button>
          </div>

          <div className="max-w-3xl mx-auto w-full text-center space-y-1">
            <h3 className="font-display text-xl text-[#FFF0D6]">{activePhoto.title}</h3>
            <p className="font-body text-xs sm:text-sm text-[#D8C5A5]/80">{activePhoto.caption}</p>
          </div>
        </div>
      )}
    </section>
  )
}
