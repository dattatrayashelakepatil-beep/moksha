import { memo, useEffect, useRef, useState } from 'react'
import { PhoenixEngine } from '../engine/PhoenixEngine'
import { soundEngine } from '../engine/SoundEngine'
import type { ProjectedSpatialCard } from '../engine/CinematicFlightTimeline'
import type {
  EngineLoadState,
  PhoenixAssetConfig,
  PhoenixEngineDiagnostics,
  SceneId,
} from '../engine/types'

interface CosmosStageProps {
  assetConfig: PhoenixAssetConfig
  activeScene: SceneId
  universeMode?: boolean
  calmMode?: boolean
  engineRef: React.MutableRefObject<PhoenixEngine | null>
  reloadNonce?: number
  onDiagnostics?: (diag: PhoenixEngineDiagnostics) => void
  onLoadProgress?: (state: EngineLoadState) => void
  onFallbackChange?: (fallbackActive: boolean) => void
  onSpatialCardsUpdate?: (
    cards: readonly ProjectedSpatialCard[],
    journeyProgress: number,
    inJourneyZone: boolean
  ) => void
}

export const CosmosStage = memo(function CosmosStage({
  assetConfig,
  activeScene,
  universeMode = false,
  calmMode = false,
  engineRef,
  reloadNonce = 0,
  onDiagnostics,
  onLoadProgress,
  onFallbackChange,
  onSpatialCardsUpdate,
}: CosmosStageProps) {
  const canvasHostRef = useRef<HTMLDivElement | null>(null)
  const onDiagnosticsRef = useRef(onDiagnostics)
  const onLoadProgressRef = useRef(onLoadProgress)
  const onFallbackChangeRef = useRef(onFallbackChange)
  const onSpatialCardsUpdateRef = useRef(onSpatialCardsUpdate)
  const [useStaticFallback, setUseStaticFallback] = useState(false)

  useEffect(() => {
    onDiagnosticsRef.current = onDiagnostics
  }, [onDiagnostics])

  useEffect(() => {
    onLoadProgressRef.current = onLoadProgress
  }, [onLoadProgress])

  useEffect(() => {
    onFallbackChangeRef.current = onFallbackChange
  }, [onFallbackChange])

  useEffect(() => {
    onSpatialCardsUpdateRef.current = onSpatialCardsUpdate
  }, [onSpatialCardsUpdate])

  useEffect(() => {
    onFallbackChangeRef.current?.(useStaticFallback)
  }, [useStaticFallback])

  // Initialize PhoenixEngine once per stable asset key so runtime JSON hydration never double-loads the GLB
  const assetKey = `${assetConfig.mode}|${assetConfig.gltf.url}|${assetConfig.video.url}|${assetConfig.sequence.framePattern}`

  useEffect(() => {
    setUseStaticFallback(false)
    const host = canvasHostRef.current
    if (!host) return

    const canvas = document.createElement('canvas')
    canvas.className = 'block w-full h-full pointer-events-auto'
    canvas.dataset.engine = 'three.js'
    host.replaceChildren(canvas)

    let engine: PhoenixEngine | null = null
    try {
      engine = new PhoenixEngine(
        canvas,
        assetConfig,
        () => setUseStaticFallback(true),
        (diag) => onDiagnosticsRef.current?.(diag),
        (telemetry) => soundEngine.syncTelemetry(telemetry),
        (loadState) => onLoadProgressRef.current?.(loadState),
        (cards, progress, inJourney) =>
          onSpatialCardsUpdateRef.current?.(cards, progress, inJourney)
      )
      engineRef.current = engine
      engine.setUniverseMode(universeMode, calmMode)
    } catch (err) {
      console.warn('[CosmosStage] Engine mount failed, showing static fallback:', err)
      setUseStaticFallback(true)
      onLoadProgressRef.current?.({
        progress: 100,
        stage: 'Entering ambient universe',
        ready: true,
        error: null,
        usedFallback: true,
      })
    }

    return () => {
      engine?.dispose()
      engineRef.current = null
      if (canvas.parentNode === host) {
        host.removeChild(canvas)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assetKey, reloadNonce, engineRef])

  useEffect(() => {
    engineRef.current?.setScene(activeScene)
  }, [activeScene, engineRef])

  useEffect(() => {
    engineRef.current?.setUniverseMode(universeMode, calmMode)
  }, [universeMode, calmMode, engineRef])

  const showFallbackPhoenix =
    useStaticFallback &&
    (activeScene === 'hero' || activeScene === 'rebirth' || activeScene === 'excited')

  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#080604]"
      aria-hidden="true"
    >
      {/* Persistent WebGL Canvas Mount */}
      <div
        ref={canvasHostRef}
        className={useStaticFallback ? 'hidden' : 'w-full h-full pointer-events-auto'}
      />

      {/* Clean Static Fallback Universe (activates only if WebGL is unavailable) */}
      {useStaticFallback && (
        <div className="absolute inset-0">
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 34%, rgba(217, 92, 24, 0.16), rgba(21, 16, 12, 0.8) 46%, #080604 78%)',
            }}
          />
          <div
            className="absolute left-1/2 -translate-x-1/2 bottom-[-55vw] w-[140vw] h-[140vw] rounded-full border border-[#80643B]/35"
            style={{
              boxShadow: '0 0 80px rgba(232, 201, 141, 0.12), inset 0 0 80px rgba(8, 6, 4, 0.96)',
              background: 'radial-gradient(circle at 50% 10%, rgba(29, 24, 17, 0.55), #080604 62%)',
            }}
          />
          <div
            className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[280px] h-[280px] sm:w-[420px] sm:h-[420px] rounded-full transition-all duration-1000 ${
              showFallbackPhoenix ? 'opacity-72 scale-100' : 'opacity-0 scale-95'
            }`}
            style={{
              background:
                'radial-gradient(circle, rgba(255,161,107,0.34) 0%, rgba(243,107,43,0.18) 38%, rgba(182,141,69,0.08) 58%, transparent 74%)',
            }}
          />
        </div>
      )}

      {/* Subtle top atmospheric legibility gradient */}
      <div
        className="absolute inset-x-0 top-0 h-28"
        style={{
          background: 'linear-gradient(to bottom, rgba(8,6,4,0.86), transparent)',
        }}
      />
    </div>
  )
})
