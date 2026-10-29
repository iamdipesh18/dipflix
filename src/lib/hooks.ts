import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { config } from '@/config'

export function useDebouncedValue<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), delay)
    return () => window.clearTimeout(id)
  }, [value, delay])
  return debounced
}

function subscribeOnline(cb: () => void) {
  window.addEventListener('online', cb)
  window.addEventListener('offline', cb)
  return () => {
    window.removeEventListener('online', cb)
    window.removeEventListener('offline', cb)
  }
}

export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  )
}

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mql = window.matchMedia(query)
      mql.addEventListener('change', cb)
      return () => mql.removeEventListener('change', cb)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

/** Sets document.title and basic Open Graph tags for the current page. */
export function usePageMeta(title?: string, description?: string, image?: string | null) {
  useEffect(() => {
    const full = title ? `${title} · ${config.appName}` : config.appName
    document.title = full
    setMeta('og:title', full)
    if (description) {
      setMeta('og:description', description.slice(0, 200))
      setMeta('description', description.slice(0, 200), 'name')
    }
    if (image) setMeta('og:image', image)
  }, [title, description, image])
}

function setMeta(key: string, value: string, attr: 'property' | 'name' = 'property') {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.content = value
}

/** Fires the callback whenever the element scrolls into view (infinite scroll loader). */
export function useInView<T extends Element>(onEnter: () => void, enabled = true, rootMargin = '600px') {
  const ref = useRef<T | null>(null)
  const cb = useRef(onEnter)
  useEffect(() => {
    cb.current = onEnter
  })
  useEffect(() => {
    const el = ref.current
    if (!el || !enabled || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) cb.current()
      },
      { rootMargin },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [enabled, rootMargin])
  return ref
}
