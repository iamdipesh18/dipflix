import * as RS from '@radix-ui/react-select'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface SelectOption {
  value: string
  label: string
}

export interface SelectProps {
  value: string
  onValueChange: (v: string) => void
  options: SelectOption[]
  label: string
  /** Show the label above the trigger instead of only to screen readers. */
  showLabel?: boolean
  className?: string
  id?: string
}

/** Radix Select needs non-empty values, so "" is mapped to a sentinel. */
const EMPTY = '__any__'

export function Select({ value, onValueChange, options, label, showLabel, className, id }: SelectProps) {
  const selectId = id ?? `select-${label.replace(/\W+/g, '-').toLowerCase()}`
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={selectId} className={cn('text-xs font-medium text-muted', !showLabel && 'sr-only')}>
        {label}
      </label>
      <RS.Root value={value || EMPTY} onValueChange={(v) => onValueChange(v === EMPTY ? '' : v)}>
        <RS.Trigger
          id={selectId}
          aria-label={label}
          className="inline-flex h-10 min-w-36 items-center justify-between gap-2 rounded-full border border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:border-muted data-[placeholder]:text-muted"
        >
          <RS.Value />
          <RS.Icon>
            <ChevronDown className="size-4 text-muted" aria-hidden />
          </RS.Icon>
        </RS.Trigger>
        <RS.Portal>
          <RS.Content
            position="popper"
            sideOffset={6}
            className="z-[60] max-h-[min(22rem,var(--radix-select-content-available-height))] min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-xl border border-border bg-surface shadow-[var(--shadow)] animate-fade-in"
          >
            <RS.Viewport className="p-1">
              {options.map((o) => (
                <RS.Item
                  key={o.value || EMPTY}
                  value={o.value || EMPTY}
                  className="relative flex cursor-pointer select-none items-center rounded-lg py-2 pl-8 pr-3 text-sm text-text outline-none data-[highlighted]:bg-surface-2 data-[state=checked]:font-semibold"
                >
                  <RS.ItemIndicator className="absolute left-2 inline-flex">
                    <Check className="size-4 text-accent-text" aria-hidden />
                  </RS.ItemIndicator>
                  <RS.ItemText>{o.label}</RS.ItemText>
                </RS.Item>
              ))}
            </RS.Viewport>
          </RS.Content>
        </RS.Portal>
      </RS.Root>
    </div>
  )
}
