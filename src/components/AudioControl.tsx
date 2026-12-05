import { useEffect, useState } from 'react'
import { soundEngine } from '../engine/SoundEngine'

/**
 * Unobtrusive floating cinematic audio control (bottom-left, safe-area aware).
 * Respects autoplay rules (silent until explicitly enabled by visitor) and includes
 * smooth mute/unmute toggle + expandable volume slider.
 */
export function AudioControl() {
  const [enabled, setEnabled] = useState(() => soundEngine.isEnabled())
  const [volume, setVolume] = useState(() => soundEngine.getVolume())
  const [sliderOpen, setSliderOpen] = useState(false)

  useEffect(() => {
    return soundEngine.subscribe(() => {
      setEnabled(soundEngine.isEnabled())
      setVolume(soundEngine.getVolume())
    })
  }, [])

  const handleToggle = () => {
    void soundEngine.toggle()
  }

  return (
    <div
      className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-[max(1rem,env(safe-area-inset-left))] z-40 flex items-center gap-2 rounded-full border border-[rgba(255,184,74,0.28)] bg-[rgba(7,9,18,0.88)] px-3.5 py-1 shadow-[0_12px_32px_rgba(0,0,0,0.56),0_0_20px_rgba(166,41,53,0.14)] transition-all duration-200 hover:border-[rgba(255,184,74,0.68)] hover:shadow-[0_12px_32px_rgba(255,96,41,0.22)] active:scale-[0.98]"
      onMouseEnter={() => setSliderOpen(true)}
      onMouseLeave={() => setSliderOpen(false)}
    >
      <button
        type="button"
        onClick={handleToggle}
        aria-pressed={enabled}
        aria-label={enabled ? 'Mute festival soundscape' : 'Enable festival soundscape'}
        className="inline-flex min-h-[40px] items-center gap-2.5 text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[#F5EBDD] transition-colors hover:text-[#FFB84A] active:text-[#FFB84A] whitespace-nowrap shrink-0 cursor-pointer"
      >
        <span className="flex h-3.5 w-4 items-end justify-center gap-[2px]" aria-hidden="true">
          <span
            className={`w-[2px] rounded-full transition-all duration-300 ${
              enabled ? 'audio-bar-1 bg-[#FFB84A] h-full' : 'bg-[#A9784C]/65 h-[4px]'
            }`}
          />
          <span
            className={`w-[2px] rounded-full transition-all duration-300 ${
              enabled ? 'audio-bar-2 bg-[#FF6029] h-full' : 'bg-[#A9784C]/65 h-[6px]'
            }`}
          />
          <span
            className={`w-[2px] rounded-full transition-all duration-300 ${
              enabled ? 'audio-bar-3 bg-[#FFB84A] h-full' : 'bg-[#A9784C]/65 h-[4px]'
            }`}
          />
        </span>
        <span>{enabled ? 'Sound On' : 'Sound Off'}</span>
      </button>

      {enabled && (
        <div
          className={`flex items-center overflow-hidden transition-all duration-300 ${
            sliderOpen ? 'w-20 opacity-100 ml-1' : 'w-0 sm:w-16 opacity-0 sm:opacity-85 sm:ml-1'
          }`}
        >
          <input
            type="range"
            min={0.05}
            max={1}
            step={0.05}
            value={volume}
            onChange={(e) => soundEngine.setVolume(Number(e.target.value))}
            aria-label="Soundscape volume"
            className="h-1 w-full cursor-pointer appearance-none rounded-full bg-[rgba(245,235,221,0.18)] accent-[#FFB84A]"
          />
        </div>
      )}
    </div>
  )
}
