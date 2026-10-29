import { create } from 'zustand'
import type { TitleSummary } from '@/data/tmdb/types'

/**
 * UI state for the side preview panel that opens from a card (plan section 4:
 * hover or focus opens a side detail panel instead of a pop-out card).
 *
 * Behaviour:
 *  - "hover" mode: opened by resting on a card. Closes shortly after the
 *    pointer leaves the card, unless it moves onto the panel first.
 *  - "pinned" mode: opened from the info button / keyboard, or a hover panel
 *    the user clicked into. Stays until Escape, the close button, or a click
 *    outside the panel.
 */
export const HOVER_CLOSE_DELAY_MS = 300

type Mode = 'hover' | 'pinned'

interface PreviewState {
  item: TitleSummary | null
  mode: Mode
  /** True when opened from the keyboard, so focus should move into the panel. */
  focusOnOpen: boolean
  opener: HTMLElement | null
  open: (item: TitleSummary, opts?: { focus?: boolean; opener?: HTMLElement | null; mode?: Mode }) => void
  close: () => void
  pin: () => void
  /** Start the grace timer for a hover panel; no-op for pinned panels. */
  scheduleClose: () => void
  cancelClose: () => void
}

let closeTimer: ReturnType<typeof setTimeout> | undefined

export const usePreview = create<PreviewState>((set, get) => ({
  item: null,
  mode: 'hover',
  focusOnOpen: false,
  opener: null,
  open: (item, opts) => {
    clearTimeout(closeTimer)
    const mode = opts?.mode ?? (opts?.focus ? 'pinned' : 'hover')
    // A hover over another card must not downgrade a panel the user pinned.
    if (mode === 'hover' && get().mode === 'pinned' && get().item) return
    set({ item, mode, focusOnOpen: Boolean(opts?.focus), opener: opts?.opener ?? null })
  },
  close: () => {
    clearTimeout(closeTimer)
    set({ item: null, focusOnOpen: false, mode: 'hover' })
  },
  pin: () => {
    clearTimeout(closeTimer)
    if (get().item) set({ mode: 'pinned' })
  },
  scheduleClose: () => {
    clearTimeout(closeTimer)
    if (!get().item || get().mode === 'pinned') return
    closeTimer = setTimeout(() => {
      if (get().mode === 'hover') get().close()
    }, HOVER_CLOSE_DELAY_MS)
  },
  cancelClose: () => clearTimeout(closeTimer),
}))
