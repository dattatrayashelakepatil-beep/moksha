import type { PhoenixAssetConfig } from '../engine/types'

export const DEFAULT_PHOENIX_CONFIG: PhoenixAssetConfig = {
  mode: 'gltf',
  fallbackImageUrl: '/assets/phoenix/phoenix-fallback.jpg',
  gltf: {
    url: '/assets/phoenix/phoenix_v2.glb',
    fallbackUrl: '/assets/phoenix/phoenix-moksha-x.glb',
    dracoDecoderPath: '/draco/',
    useAnimationClip: true,
    clipIndex: 0,
    scale: 0.92,
    offset: [0, 0, 0],
    rotation: [0, 0, 0],
  },
  video: {
    url: '/assets/phoenix/phoenix.mp4',
    mobileUrl: '/assets/phoenix/phoenix-mobile.mp4',
    lumaKeyThreshold: 0.08,
    lumaKeySoftness: 0.14,
    scale: 1.0,
  },
  sequence: {
    framePattern: '/assets/phoenix/frames/frame_{index}.webp',
    frameCount: 120,
    startIndex: 1,
    padLength: 4,
    lumaKeyThreshold: 0.06,
    scale: 1.0,
  },
}

export async function loadPhoenixAssetConfig(): Promise<PhoenixAssetConfig> {
  try {
    const res = await fetch('/assets/phoenix/config.json', { cache: 'no-store' })
    if (!res.ok) return DEFAULT_PHOENIX_CONFIG
    const json = (await res.json()) as Partial<PhoenixAssetConfig>
    const merged: PhoenixAssetConfig = {
      ...DEFAULT_PHOENIX_CONFIG,
      ...json,
      gltf: { ...DEFAULT_PHOENIX_CONFIG.gltf, ...(json.gltf || {}) },
      video: { ...DEFAULT_PHOENIX_CONFIG.video, ...(json.video || {}) },
      sequence: { ...DEFAULT_PHOENIX_CONFIG.sequence, ...(json.sequence || {}) },
    }
    if (JSON.stringify(merged) === JSON.stringify(DEFAULT_PHOENIX_CONFIG)) {
      return DEFAULT_PHOENIX_CONFIG
    }
    return merged
  } catch {
    return DEFAULT_PHOENIX_CONFIG
  }
}
