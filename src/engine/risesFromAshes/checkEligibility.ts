import { isWebGLAvailable } from '../PhoenixEngine'
import {
  ASHES_SESSION_STORAGE_KEY,
  shouldEnableRisesFromAshesIntro,
} from './risesFromAshesLogic'

export function checkRisesFromAshesEligibility(): boolean {
  if (typeof window === 'undefined') return false
  const params = new URLSearchParams(window.location.search)
  const skipParam = params.get('skipJourney') === '1'
  const forceReplay = params.get('replayAshes') === '1'
  const sessionCompleted =
    !forceReplay && window.sessionStorage.getItem(ASHES_SESSION_STORAGE_KEY) === '1'
  return shouldEnableRisesFromAshesIntro({
    innerWidth: window.innerWidth,
    hasFinePointer: window.matchMedia('(pointer: fine)').matches,
    prefersReducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    skipQueryParam: skipParam,
    sessionAlreadyCompleted: sessionCompleted,
    webglAvailable: isWebGLAvailable(),
  })
}
