import { useEffect, useState, type ComponentProps } from 'react'
import type { ExternalToast } from 'sonner'

/**
 * Toasts without sonner in the first-load bundle: the library loads on the
 * first toast, or once the browser is idle, whichever comes first. sonner
 * replays toasts created before its Toaster subscribes, so nothing is lost.
 */

type Sonner = typeof import('sonner')
type Message = Parameters<Sonner['toast']>[0]

let loading: Promise<Sonner> | null = null
let onLoad: ((m: Sonner) => void) | null = null
const loadSonner = () => (loading ??= import('sonner').then((m) => (onLoad?.(m), m)))

const show =
  (kind: 'message' | 'success' | 'error') => (message: Message, options?: ExternalToast) => {
    void loadSonner().then(({ toast: t }) =>
      kind === 'message' ? t(message, options) : t[kind](message, options),
    )
  }

export const toast = Object.assign(show('message'), {
  success: show('success'),
  error: show('error'),
})

type ToasterProps = ComponentProps<Sonner['Toaster']>

export function LazyToaster(props: ToasterProps) {
  const [Toaster, setToaster] = useState<Sonner['Toaster'] | null>(null)
  useEffect(() => {
    // Mount as soon as a toast asks for sonner, otherwise when the browser is idle.
    onLoad = (m) => setToaster(() => m.Toaster)
    void loading?.then(onLoad)
    const start = () => void loadSonner()
    const idle = window.requestIdleCallback
      ? window.requestIdleCallback(start, { timeout: 4000 })
      : window.setTimeout(start, 2000)
    return () => {
      onLoad = null
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle)
      else window.clearTimeout(idle)
    }
  }, [])
  return Toaster ? <Toaster {...props} /> : null
}
