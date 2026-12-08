/**
 * Lightweight WebGL capability probe shared by eligibility checks and the
 * engine. Deliberately free of `three` imports so boot-time capability checks
 * do not pull the 3D bundle onto the critical path.
 */
export function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    )
  } catch {
    return false
  }
}
