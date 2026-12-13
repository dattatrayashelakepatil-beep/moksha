import { ArrowRight } from 'lucide-react'
import { soundEngine } from '../engine/SoundEngine'

interface RevealGuestsSectionProps {
  /** True when the device can run the 3D ash world (WebGL, motion allowed, no data saver). */
  questAvailable: boolean
  onEnter: () => void
  onOpenArchive: () => void
}

/**
 * The side quest doorway.
 *
 * A deliberate quiet chamber in an otherwise cinematic page: a solid obsidian band with
 * one sigil, one line of display type and a hairline action. It must never look like a
 * second hero, so there is no card, no image, no competition with the Phoenix.
 */
export function RevealGuestsSection({
  questAvailable,
  onEnter,
  onOpenArchive,
}: RevealGuestsSectionProps) {
  const handleClick = () => {
    soundEngine.playUiCue('chapter')
    if (questAvailable) onEnter()
    else onOpenArchive()
  }

  return (
    <section
      id="reveal-guests"
      aria-labelledby="reveal-guests-title"
      className="relative overflow-hidden border-y border-[#A98743]/15 bg-[#080604] py-20 sm:py-24"
    >
      {/* Quiet light: one warm pool behind the seal, plus two still rings that frame it. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 46% 70% at 50% 50%, rgba(217, 92, 24, 0.10), rgba(8, 6, 4, 0) 72%)',
        }}
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 900 320"
        preserveAspectRatio="xMidYMid meet"
        className="pointer-events-none absolute inset-0 h-full w-full text-[#A98743]/12"
      >
        <circle cx="450" cy="160" r="150" fill="none" stroke="currentColor" strokeWidth="0.7" />
        <circle cx="450" cy="160" r="228" fill="none" stroke="currentColor" strokeWidth="0.5" strokeDasharray="1 9" />
      </svg>

      <div className="container-editorial relative z-10">
        <p className="flex items-center justify-center gap-3 type-meta text-[#B68D45]/90">
          <span aria-hidden="true" className="h-px w-7 bg-[#A98743]/40" />
          Side Quest
          <span aria-hidden="true" className="h-px w-7 bg-[#A98743]/40" />
        </p>

        <h2 id="reveal-guests-title" className="mt-8 w-full">
          <button
            type="button"
            onClick={handleClick}
            className="group mx-auto flex w-full max-w-2xl flex-col items-center justify-center gap-6 rounded-2xl px-4 py-3 outline-none focus-visible:ring-1 focus-visible:ring-[#E8C98D]/60 focus-visible:ring-offset-4 focus-visible:ring-offset-[#080604] sm:flex-row sm:gap-8"
            aria-describedby="reveal-guests-caption"
          >
            {/* The seal: two dashed rings turning in opposite directions around a phoenix mark. */}
            <span className="relative block h-[104px] w-[104px] shrink-0 sm:h-[116px] sm:w-[116px]">
              <svg
                viewBox="0 0 120 120"
                className="absolute inset-0 h-full w-full text-[#8A6B34]/55 transition-colors duration-500 group-hover:text-[#A98743]/80"
                aria-hidden="true"
              >
                <circle
                  cx="60"
                  cy="60"
                  r="56"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="0.7"
                  strokeDasharray="1 6"
                  className="moksha-sigil-spin"
                  style={{ transformOrigin: '60px 60px' }}
                />
                <circle
                  cx="60"
                  cy="60"
                  r="47"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="0.6"
                  strokeDasharray="16 132"
                  className="moksha-sigil-spin-reverse"
                  style={{ transformOrigin: '60px 60px' }}
                />
              </svg>

              <span
                aria-hidden="true"
                className="absolute inset-[16px] rounded-full border border-[#A98743]/30 transition-all duration-500 group-hover:inset-[12px] group-hover:border-[#E8C98D]/45"
              />
              <span
                aria-hidden="true"
                className="moksha-sigil-breathe absolute inset-[16px] rounded-full"
                style={{
                  background:
                    'radial-gradient(circle at 50% 46%, rgba(242, 163, 58, 0.20), rgba(217, 92, 24, 0.07) 58%, transparent 74%)',
                }}
              />

              <svg
                viewBox="0 0 48 48"
                className="absolute inset-0 m-auto h-9 w-9 text-[#E8C98D] transition-transform duration-500 group-hover:scale-105"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M24 33c-6-3-10-9-12-16 5 4 9 6 12 7 3-1 7-3 12-7-2 7-6 13-12 16Z"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
                <path d="M24 33V17" stroke="currentColor" strokeWidth="1.4" />
                <circle cx="24" cy="14.5" r="1.9" fill="currentColor" />
                <path
                  d="M20.5 35.5c-1.2 2.6-2.6 4.6-4.4 6.4M24 36.5v6M27.5 35.5c1.2 2.6 2.6 4.6 4.4 6.4"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
              </svg>
            </span>

            <span aria-hidden="true" className="hidden h-24 w-px bg-[#A98743]/20 sm:block" />

            <span className="flex flex-col items-center sm:items-start sm:text-left">
              <span className="block font-display text-xl tracking-[0.22em] text-[#FFF0D6] uppercase transition-[letter-spacing,color] duration-500 group-hover:tracking-[0.27em] group-hover:text-[#FFE9C6] sm:text-2xl">
                Reveal the Guests
              </span>

              <span
                id="reveal-guests-caption"
                className="mt-2.5 block max-w-sm font-body text-[13px] leading-relaxed text-[#D8C5A5]/65 sm:text-sm"
              >
                {questAvailable
                  ? 'Enter the ash world and wake the guests waiting inside it.'
                  : 'Step through the archive and meet the guests of the last nine editions.'}
              </span>

              <span className="mt-4 inline-flex items-center gap-2 font-body text-[10px] uppercase tracking-[0.2em] text-[#B68D45] transition-colors duration-300 group-hover:text-[#E8C98D]">
                <span>{questAvailable ? 'Enter the side quest' : 'Open the archive'}</span>
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </span>
            </span>
          </button>
        </h2>
      </div>
    </section>
  )
}
