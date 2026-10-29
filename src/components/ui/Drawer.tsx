import * as RD from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { strings } from '@/lib/strings'
import { cn } from '@/lib/utils'

export interface DrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  children: ReactNode
  side?: 'right' | 'bottom'
  /** Non-modal drawers leave the page interactive (used by the card preview panel). */
  modal?: boolean
  className?: string
  dark?: boolean
  /** Portal target; the player passes its own element so the drawer works in full screen. */
  container?: HTMLElement | null
}

export function Drawer({ open, onOpenChange, title, children, side = 'right', modal = true, className, dark, container }: DrawerProps) {
  return (
    <RD.Root open={open} onOpenChange={onOpenChange} modal={modal}>
      <RD.Portal container={container ?? undefined}>
        {modal && <RD.Overlay className="fixed inset-0 z-50 bg-scrim animate-fade-in" />}
        <RD.Content
          onInteractOutside={modal ? undefined : (e) => e.preventDefault()}
          className={cn(
            'fixed z-50 flex flex-col overflow-hidden shadow-[var(--shadow)]',
            dark ? 'bg-[#0b1020]/95 text-white backdrop-blur-xl' : 'bg-bg-elevated text-text',
            side === 'right'
              ? 'inset-y-0 right-0 w-full max-w-md border-l border-border animate-slide-in-right'
              : 'inset-x-0 bottom-0 max-h-[85dvh] rounded-t-3xl border-t border-border animate-slide-up safe-bottom',
            className,
          )}
        >
          <div className="flex items-center justify-between gap-4 px-5 pb-2 pt-5">
            <RD.Title className="font-display text-lg font-semibold">{title}</RD.Title>
            <RD.Description className="sr-only">{title}</RD.Description>
            <RD.Close
              aria-label={strings.common.close}
              className="inline-flex size-9 items-center justify-center rounded-full opacity-80 transition hover:bg-white/10 hover:opacity-100"
            >
              <X className="size-5" aria-hidden />
            </RD.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6">{children}</div>
        </RD.Content>
      </RD.Portal>
    </RD.Root>
  )
}
