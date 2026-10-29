import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, vi } from 'vitest'
import { server } from './mocks/server'

/** Most tests run in jsdom; server-side tests opt into the node environment. */
const isDom = typeof window !== 'undefined'

// jsdom's AbortSignal is not accepted by Node's Request/fetch (React Router and
// TanStack Query both pass one). Drop it in tests; cancellation is not under test.
const NodeRequest = globalThis.Request
globalThis.Request = class extends NodeRequest {
  constructor(input: RequestInfo | URL, init?: RequestInit) {
    super(input, init ? { ...init, signal: undefined } : init)
  }
} as typeof Request

beforeAll(() => {
  server.listen({
    // Unknown external requests fail the test; local servers started by tests pass through.
    onUnhandledRequest: (req, print) => {
      if (!/^(localhost|127\.0\.0\.1)$/.test(new URL(req.url).hostname)) print.error()
    },
  })
  const mswFetch = globalThis.fetch
  globalThis.fetch = (input, init) => mswFetch(input, init ? { ...init, signal: undefined } : init)
})
afterEach(() => {
  server.resetHandlers()
  if (isDom) {
    cleanup()
    localStorage.clear()
  }
})
afterAll(() => server.close())

if (isDom) {
  // jsdom gaps
  if (!window.matchMedia) {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: (query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }),
    })
  }

  class MockObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return []
    }
  }
  globalThis.IntersectionObserver ??= MockObserver as unknown as typeof IntersectionObserver
  globalThis.ResizeObserver ??= MockObserver as unknown as typeof ResizeObserver
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo
  Element.prototype.scrollIntoView ??= vi.fn()
  Element.prototype.scrollBy ??= vi.fn()
  HTMLMediaElement.prototype.load = vi.fn()
  HTMLMediaElement.prototype.pause = vi.fn()
  HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve())
}
