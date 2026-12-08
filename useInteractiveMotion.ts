import { useCallback, type MouseEvent } from 'react'

function isPointerFineMotionAllowed(): boolean {
  if (typeof window === 'undefined') return false
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches
}

/**
 * Subtle magnetic pointer attraction for primary ceremonial CTAs (desktop pointer-fine only).
 * Uses compositor-only transform so it never triggers layout reflow.
 */
export function useMagneticMotion(strength = 6) {
  const onMouseMove = useCallback(
    (e: MouseEvent<HTMLElement>) => {
      if (!isPointerFineMotionAllowed()) return
      const el = e.currentTarget
      const rect = el.getBoundingClientRect()
      const dx = ((e.clientX - rect.left) / Math.max(rect.width, 1) - 0.5) * 2
      const dy = ((e.clientY - rect.top) / Math.max(rect.height, 1) - 0.5) * 2
      el.style.transform = `translate3d(${(dx * strength).toFixed(2)}px, ${(dy * strength - 1.5).toFixed(2)}px, 0)`
    },
    [strength]
  )

  const onMouseLeave = useCallback((e: MouseEvent<HTMLElement>) => {
    e.currentTarget.style.transform = ''
  }, [])

  return { onMouseMove, onMouseLeave }
}

/**
 * Controlled 3D perspective tilt + dynamic molten-gold specular light reflection on editorial cards.
 * Writes CSS custom properties (--mx, --my) and gentle perspective transform on desktop hover only.
 */
export function useTiltSheen(maxDeg = 4.2) {
  const onMouseMove = useCallback(
    (e: MouseEvent<HTMLElement>) => {
      if (!isPointerFineMotionAllowed()) return
      const el = e.currentTarget
      const rect = el.getBoundingClientRect()
      const px = (e.clientX - rect.left) / Math.max(rect.width, 1)
      const py = (e.clientY - rect.top) / Math.max(rect.height, 1)
      const rotY = (px - 0.5) * maxDeg * 2
      const rotX = (0.5 - py) * maxDeg * 2
      el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`)
      el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`)
      el.style.transform = `perspective(960px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translate3d(0, -2px, 0)`
    },
    [maxDeg]
  )

  const onMouseLeave = useCallback((e: MouseEvent<HTMLElement>) => {
    const el = e.currentTarget
    el.style.transform = ''
    el.style.removeProperty('--mx')
    el.style.removeProperty('--my')
  }, [])

  return { onMouseMove, onMouseLeave }
}
