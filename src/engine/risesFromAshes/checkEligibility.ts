import { isWebGLAvailable } from '../PhoenixEngine'
import {
  ASHES_CHECKPOINT_STORAGE_KEY,
  ASHES_SESSION_STORAGE_KEY,
  shouldEnableRisesFromAshesIntro,
} from './risesFromAshesLogic'

interface NavigatorConnectionLike {
  saveData?: boolean
  effectiveType?: string
}

interface NavigatorWithDeviceHints extends Navigator {
  connection?: NavigatorConnectionLike
  deviceMemory?: number
}

export function isDataSaverEnabled(): boolean {
  if (typeof navigator === 'undefined') return false
  const nav = navigator as NavigatorWithDeviceHints
  return Boolean(nav.connection?.saveData)
}

export function isTouchPrimaryDevice(): boolean {
  if (typeof window === 'undefined') return false
  const params = new URLSearchParams(window.location.search)
  if (params.get('touch') === '1') return true
  if (params.get('touch') === '0') return false

  const coarsePointer = window.matchMedia('(pointer: coarse)').matches
  const noHover = window.matchMedia('(hover: none)').matches
  const hasTouchPoints = (navigator.maxTouchPoints ?? 0) > 0
  const narrowTouch = hasTouchPoints && window.innerWidth <= 1024

  return coarsePointer || (noHover && hasTouchPoints) || narrowTouch
}

export function isLowEndIntroDevice(): boolean {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') return false
  const nav = navigator as NavigatorWithDeviceHints
  const coarse = window.matchMedia('(pointer: coarse)').matches
  const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : 4
  const memoryGb = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : 4

  // Conservative guard: only bypass genuinely ultra-low-end mobile hardware
  if (coarse && cores <= 2 && memoryGb <= 2) {
    return true
  }
  if (memoryGb > 0 && memoryGb <= 1) {
    return true
  }
  return false
}

export function isRisesFromAshesCapable(): boolean {
  if (typeof window === 'undefined') return false
  const hasFinePointer = window.matchMedia('(pointer: fine)').matches
  const hasHover = window.matchMedia('(hover: hover)').matches
  return shouldEnableRisesFromAshesIntro({
    innerWidth: window.innerWidth,
    hasFinePointer,
    hasHover,
    hasTouch: isTouchPrimaryDevice(),
    prefersReducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    saveData: isDataSaverEnabled(),
    isLowEndDevice: isLowEndIntroDevice(),
    skipQueryParam: false,
    forceQueryParam: true,
    hasDirectHash: false,
    sessionAlreadyCompleted: false,
    webglAvailable: isWebGLAvailable(),
  })
}

/** Backwards-compatible alias kept for existing imports */
export function isRisesFromAshesDesktopCapable(): boolean {
  return isRisesFromAshesCapable()
}

export function checkRisesFromAshesEligibility(): boolean {
  if (typeof window === 'undefined') return false
  const params = new URLSearchParams(window.location.search)
  const introParam = params.get('intro')
  const skipParam = params.get('skipJourney') === '1' || introParam === '0'
  const forceReplay = params.get('replayAshes') === '1' || introParam === '1'
  const hasDirectHash = window.location.hash.length > 1
  const sessionCompleted =
    !forceReplay && window.sessionStorage.getItem(ASHES_SESSION_STORAGE_KEY) === '1'

  const hasFinePointer = window.matchMedia('(pointer: fine)').matches
  const hasHover = window.matchMedia('(hover: hover)').matches

  return shouldEnableRisesFromAshesIntro({
    innerWidth: window.innerWidth,
    hasFinePointer,
    hasHover,
    hasTouch: isTouchPrimaryDevice(),
    prefersReducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    saveData: isDataSaverEnabled(),
    isLowEndDevice: isLowEndIntroDevice(),
    skipQueryParam: skipParam,
    forceQueryParam: forceReplay,
    hasDirectHash,
    sessionAlreadyCompleted: sessionCompleted,
    webglAvailable: isWebGLAvailable(),
  })
}

export function hasSavedAshesCheckpoint(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const params = new URLSearchParams(window.location.search)
    if (params.get('replayAshes') === '1' || params.get('intro') === '1') {
      return false
    }
    return window.sessionStorage.getItem(ASHES_CHECKPOINT_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function isAshesDebugModeEnabled(): boolean {
  if (!import.meta.env.DEV || typeof window === 'undefined') return false
  return new URLSearchParams(window.location.search).get('debug') === '1'
}
