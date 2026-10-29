import * as RD from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { strings } from '@/lib/strings'
import { cn } from '@/lib/utils'
import { Button } from './Button'

/**
 * Accessible dialog on Radix: focus is trapped, Escape closes it, and focus
 * returns to the opener.
 */
export interface DialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: ReactNode
  children?: ReactNode
  /** Hide the visible title (it is still announced to screen readers). */
  hideTitle?: boolean
  size?: 'sm' | 'md' | 'lg' | 'xl'
  className?: string
  bare?: boolean
}

const sizes = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-5xl' }

export function Dialog({ open, onOpenChange, title, description, children, hideTitle, size = 'md', className, bare }: DialogProps) {
  return (
    <RD.Root open={open} onOpenChange={onOpenChange}>
      <RD.Portal>
        <RD.Overlay className="fixed inset-0 z-50 bg-scrim backdrop-blur-sm animate-fade-in" />
        <RD.Content
          className={cn(
            'fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 animate-fade-in',
            sizes[size],
            !bare && 'rounded-2xl border border-border bg-surface p-6 shadow-[var(--shadow)]',
            className,
          )}
        >
          <div className={cn(hideTitle && 'sr-only', 'mb-2 pr-10')}>
            <RD.Title className="font-display text-xl font-semibold">{title}</RD.Title>
          </div>
          {description ? (
            <RD.Description className="mb-4 text-sm text-muted">{description}</RD.Description>
          ) : (
            <RD.Description className="sr-only">{title}</RD.Description>
          )}
          {children}
          <RD.Close asChild>
            <button
              aria-label={strings.common.close}
              className={cn(
                'absolute right-3 top-3 inline-flex size-9 items-center justify-center rounded-full transition-colors',
                bare ? 'bg-black/60 text-white hover:bg-black/80' : 'text-muted hover:bg-surface-2 hover:text-text',
              )}
            >
              <X className="size-5" aria-hidden />
            </button>
          </RD.Close>
        </RD.Content>
      </RD.Portal>
    </RD.Root>
  )
}

export interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  body: ReactNode
  confirmLabel: string
  onConfirm: () => void
  danger?: boolean
  loading?: boolean
}

/** Every destructive action goes through this confirmation. */
export function ConfirmDialog({ open, onOpenChange, title, body, confirmLabel, onConfirm, danger = true, loading }: ConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title} description={body} size="sm">
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="ghost" onClick={() => onOpenChange(false)}>
          {strings.common.cancel}
        </Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  )
}
