import { useEffect, useRef, useState } from 'react'

interface AnimatedCounterProps {
  /** Target number to count up to. When null, renders `fallback` (e.g. "TBA"). */
  target: number | null
  fallback?: string
  durationMs?: number
  className?: string
}

/**
 * Reusable viewport-triggered numerical counter.
 * Counts from 0 to `target` with cubic ease-out, runs once per mount,
 * and respects `prefers-reduced-motion: reduce`.
 */
export function AnimatedCounter({
  target,
  fallback = 'TBA',
  durationMs = 1500,
  className = '',
}: AnimatedCounterProps) {
  const containerRef = useRef<HTMLSpanElement | null>(null)
  const hasAnimatedRef = useRef(false)
  const [displayValue, setDisplayValue] = useState<number>(() => {
    if (target === null) return 0
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return target
    }
    return 0
  })

  useEffect(() => {
    if (target === null || hasAnimatedRef.current) return undefined

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (prefersReduced) {
      hasAnimatedRef.current = true
      return undefined
    }

    const el = containerRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      hasAnimatedRef.current = true
      return undefined
    }

    let rafId = 0

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (!entry?.isIntersecting || hasAnimatedRef.current) return
        hasAnimatedRef.current = true
        observer.disconnect()

        const start = performance.now()
        const tick = (now: number) => {
          const elapsed = now - start
          const progress = Math.min(1, elapsed / durationMs)
          // Cubic ease-out for smooth editorial deceleration
          const eased = 1 - Math.pow(1 - progress, 3)
          setDisplayValue(Math.round(target * eased))
          if (progress < 1) {
            rafId = window.requestAnimationFrame(tick)
          } else {
            setDisplayValue(target)
          }
        }

        rafId = window.requestAnimationFrame(tick)
      },
      { threshold: 0.25 }
    )

    observer.observe(el)

    return () => {
      observer.disconnect()
      if (rafId) window.cancelAnimationFrame(rafId)
    }
  }, [target, durationMs])

  if (target === null) {
    return (
      <span ref={containerRef} className={`tabular-nums ${className}`}>
        {fallback}
      </span>
    )
  }

  return (
    <span ref={containerRef} className={`tabular-nums ${className}`}>
      {displayValue.toLocaleString('en-IN')}
    </span>
  )
}
