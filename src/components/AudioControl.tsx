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
      className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-[max(1rem,env(safe-area-inset-left))] z-[110] flex items-center gap-2 rounded-[3px] border border-[#80643B]/45 bg-[#15120D]/92 px-3.5 py-0.5 transition-colors duration-150 hover:border-[#B68D45]"
      onMouseEnter={() => setSliderOpen(true)}
      onMouseLeave={() => setSliderOpen(false)}
    >
      <button
        type="button"
        onClick={handleToggle}
        aria-pressed={enabled}
        aria-label={enabled ? 'Mute festival soundscape' : 'Enable festival soundscape'}
        className="inline-flex min-h-[40px] items-center gap-2.5 font-mono-meta text-[11px] font-medium uppercase tracking-[0.14em] text-[#E4CC96] transition-colors hover:text-[#CFA85F] active:text-[#B68D45] whitespace-nowrap shrink-0 cursor-pointer"
      >
        <span className="flex h-3.5 w-4 items-end justify-center gap-[2px]" aria-hidden="true">
          <span
            className={`w-[2px] rounded-full transition-all duration-300 ${
              enabled ? 'audio-bar-1 bg-[#B68D45] h-full' : 'bg-[#BEB08F]/55 h-[4px]'
            }`}
          />
          <span
            className={`w-[2px] rounded-full transition-all duration-300 ${
              enabled ? 'audio-bar-2 bg-[#E4CC96] h-full' : 'bg-[#BEB08F]/55 h-[6px]'
            }`}
          />
          <span
            className={`w-[2px] rounded-full transition-all duration-300 ${
              enabled ? 'audio-bar-3 bg-[#B68D45] h-full' : 'bg-[#BEB08F]/55 h-[4px]'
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
            className="h-1 w-full cursor-pointer appearance-none rounded-full bg-[#80643B]/35 accent-[#B68D45]"
          />
        </div>
      )}
    </div>
  )
}
