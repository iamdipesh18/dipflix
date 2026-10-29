import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Accessible name; required because the button has no visible text. */
  label: string
  icon: ReactNode
  variant?: 'ghost' | 'solid' | 'glass' | 'accent'
  size?: 'sm' | 'md' | 'lg'
}

const variants = {
  ghost: 'text-text hover:bg-surface-2',
  solid: 'bg-surface-2 text-text hover:bg-border',
  glass: 'bg-black/45 text-white backdrop-blur-md hover:bg-black/65 border border-white/15',
  accent: 'bg-accent text-accent-ink hover:bg-accent-hover',
}

const sizes = { sm: 'size-8 [&_svg]:size-4', md: 'size-10 [&_svg]:size-5', lg: 'size-12 [&_svg]:size-6' }

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, icon, variant = 'ghost', size = 'md', className, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full transition-colors duration-200 disabled:opacity-40',
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {icon}
    </button>
  )
})
