import type Lenis from 'lenis'

/**
 * Single shared handle to the app's Lenis instance.
 *
 * App.tsx owns the instance. Deep sections (for example the Legacy timeline)
 * sometimes need a programmatic scroll and cannot receive the ref as a prop.
 * Calling window.scrollTo directly would fight Lenis, so this tiny module keeps
 * both in sync instead of reaching for global hacks.
 */
let instance: Lenis | null = null

export function setLenis(next: Lenis | null) {
  instance = next
}

export function getLenis(): Lenis | null {
  return instance
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export function scrollToY(y: number, duration = 0.9): void {
  if (instance) {
    instance.scrollTo(y, { duration, force: true })
    return
  }
  window.scrollTo({
    top: y,
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
  })
}
