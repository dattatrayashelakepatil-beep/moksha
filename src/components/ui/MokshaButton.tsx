import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'

export type MokshaButtonVariant =
  | 'primary'
  | 'secondary'
  | 'icon'
  | 'text'
  | 'navigation'
  | 'special'
export type MokshaButtonSize = 'sm' | 'md' | 'lg'

const VARIANT_CLASS: Record<MokshaButtonVariant, string> = {
  primary: 'moksha-btn-primary',
  secondary: 'moksha-btn-secondary',
  icon: 'moksha-btn-icon',
  text: 'moksha-btn-text',
  navigation: 'moksha-btn-nav',
  special: 'moksha-btn-special',
}

const SIZE_CLASS: Record<MokshaButtonVariant, Record<MokshaButtonSize, string>> = {
  primary: {
    sm: 'min-h-[42px] px-4 text-xs tracking-[0.08em]',
    md: 'min-h-[46px] px-5 text-[13px] tracking-[0.08em]',
    lg: 'min-h-[50px] px-6 text-sm tracking-[0.08em]',
  },
  secondary: {
    sm: 'min-h-[42px] px-4 text-xs tracking-[0.08em]',
    md: 'min-h-[46px] px-5 text-[13px] tracking-[0.08em]',
    lg: 'min-h-[50px] px-6 text-sm tracking-[0.08em]',
  },
  special: {
    sm: 'min-h-[42px] px-4 text-xs tracking-[0.08em]',
    md: 'min-h-[46px] px-5 text-[13px] tracking-[0.08em]',
    lg: 'min-h-[50px] px-6 text-sm tracking-[0.08em]',
  },
  icon: {
    sm: 'h-11 w-11 min-h-[44px] min-w-[44px]',
    md: 'h-12 w-12 min-h-[48px] min-w-[48px]',
    lg: 'h-14 w-14 min-h-[52px] min-w-[52px]',
  },
  text: {
    sm: 'min-h-[40px] px-1.5 text-xs tracking-[0.06em]',
    md: 'min-h-[44px] px-2 text-[13px] tracking-[0.05em]',
    lg: 'min-h-[48px] px-2.5 text-sm tracking-[0.04em]',
  },
  navigation: {
    sm: 'min-h-[38px] px-1 text-xs tracking-[0.14em]',
    md: 'min-h-[42px] px-1.5 text-xs tracking-[0.14em]',
    lg: 'min-h-[46px] px-2 text-sm tracking-[0.14em]',
  },
}

function getMokshaButtonClassName(
  variant: MokshaButtonVariant,
  size: MokshaButtonSize = 'md',
  active = false,
  className = ''
): string {
  return [
    VARIANT_CLASS[variant],
    SIZE_CLASS[variant][size],
    active ? 'is-active' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')
}

function ButtonSpinner() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex items-center justify-center"
    >
      <svg
        className="h-4 w-4 animate-spin"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
      >
        <circle cx="12" cy="12" r="9" className="opacity-25" />
        <path d="M21 12a9 9 0 0 0-9-9" strokeLinecap="round" />
      </svg>
    </span>
  )
}

export interface MokshaButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: MokshaButtonVariant
  size?: MokshaButtonSize
  active?: boolean
  loading?: boolean
  children: ReactNode
}

/**
 * Reusable tactile 3D button for MOKSHA X:
 * solid face, 5px darker bottom edge, 6px radius, >=48px tap target,
 * 80ms press / 150ms release, hover-only lift on pointer devices,
 * and size-preserving loading state.
 */
export function MokshaButton({
  variant = 'secondary',
  size = 'md',
  active = false,
  loading = false,
  disabled = false,
  type = 'button',
  className = '',
  children,
  onClick,
  ...rest
}: MokshaButtonProps) {
  const isBlocked = disabled || loading
  return (
    <button
      type={type}
      disabled={isBlocked}
      aria-busy={loading || undefined}
      onClick={(e) => {
        if (isBlocked) {
          e.preventDefault()
          return
        }
        onClick?.(e)
      }}
      className={getMokshaButtonClassName(variant, size, active, className)}
      {...rest}
    >
      <span
        className={`inline-flex items-center justify-center gap-2 max-w-full min-w-0 ${
          loading ? 'opacity-0' : ''
        }`}
      >
        {children}
      </span>
      {loading && <ButtonSpinner />}
    </button>
  )
}

export interface MokshaLinkButtonProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  variant?: MokshaButtonVariant
  size?: MokshaButtonSize
  active?: boolean
  loading?: boolean
  children: ReactNode
}

export function MokshaLinkButton({
  variant = 'primary',
  size = 'md',
  active = false,
  loading = false,
  className = '',
  children,
  onClick,
  ...rest
}: MokshaLinkButtonProps) {
  return (
    <a
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      onClick={(e) => {
        if (loading) {
          e.preventDefault()
          return
        }
        onClick?.(e)
      }}
      className={getMokshaButtonClassName(variant, size, active, className)}
      {...rest}
    >
      <span
        className={`inline-flex items-center justify-center gap-2 max-w-full min-w-0 ${
          loading ? 'opacity-0' : ''
        }`}
      >
        {children}
      </span>
      {loading && <ButtonSpinner />}
    </a>
  )
}
