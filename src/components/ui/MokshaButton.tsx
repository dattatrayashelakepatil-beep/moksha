import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'

export type MokshaButtonVariant = 'primary' | 'secondary' | 'icon' | 'text'
export type MokshaButtonSize = 'sm' | 'md' | 'lg'

const VARIANT_CLASS: Record<MokshaButtonVariant, string> = {
  primary: 'moksha-btn-primary',
  secondary: 'moksha-btn-secondary',
  icon: 'moksha-btn-icon',
  text: 'moksha-btn-text',
}

const SIZE_CLASS: Record<MokshaButtonVariant, Record<MokshaButtonSize, string>> = {
  primary: {
    sm: 'h-8 px-3 text-[11px] tracking-[0.05em]',
    md: 'h-9 px-4 text-xs tracking-[0.05em]',
    lg: 'h-10 px-5 sm:px-6 text-xs sm:text-[13px] tracking-[0.05em]',
  },
  secondary: {
    sm: 'h-8 px-3 text-[11px] tracking-[0.05em]',
    md: 'h-9 px-4 text-xs tracking-[0.05em]',
    lg: 'h-10 px-5 text-xs sm:text-[13px] tracking-[0.05em]',
  },
  icon: {
    sm: 'h-8 w-8',
    md: 'h-9 w-9',
    lg: 'h-14 w-14',
  },
  text: {
    sm: 'py-1 text-xs tracking-[0.04em]',
    md: 'py-1.5 text-[13px] tracking-[0.02em]',
    lg: 'py-1.5 text-sm tracking-[0.02em]',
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

export interface MokshaButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: MokshaButtonVariant
  size?: MokshaButtonSize
  active?: boolean
  children: ReactNode
}

/**
 * Shared tactile 3D button primitive for MOKSHA X.
 * Uses layered machined surfaces, subtle top specular highlights, physical lower plinth depth,
 * smooth hover lift, and downward press travel — with zero repetitive golden outline borders.
 */
export function MokshaButton({
  variant = 'secondary',
  size = 'md',
  active = false,
  type = 'button',
  className = '',
  children,
  ...rest
}: MokshaButtonProps) {
  return (
    <button
      type={type}
      className={getMokshaButtonClassName(variant, size, active, className)}
      {...rest}
    >
      {children}
    </button>
  )
}

export interface MokshaLinkButtonProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  variant?: MokshaButtonVariant
  size?: MokshaButtonSize
  active?: boolean
  children: ReactNode
}

export function MokshaLinkButton({
  variant = 'primary',
  size = 'md',
  active = false,
  className = '',
  children,
  ...rest
}: MokshaLinkButtonProps) {
  return (
    <a
      className={getMokshaButtonClassName(variant, size, active, className)}
      {...rest}
    >
      {children}
    </a>
  )
}
