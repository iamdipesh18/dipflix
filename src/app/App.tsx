import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { RouterProvider } from 'react-router-dom'
import { config } from '@/config'
import { shouldRetry } from '@/data/tmdb/client'
import { useSettings, useStorageSync } from '@/data/user/hooks'
import { useMediaQuery } from '@/lib/hooks'
import { LazyToaster } from '@/lib/toast'
import { createRouter } from './router'

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: config.staleTime.list,
        gcTime: config.gcTime,
        retry: shouldRetry,
        refetchOnWindowFocus: false,
        // Offline: keep showing cached data instead of erroring.
        networkMode: 'offlineFirst',
      },
    },
  })
}

/** Applies the theme preference to <html data-theme>. */
function ThemeSync() {
  const { theme } = useSettings()
  const prefersLight = useMediaQuery('(prefers-color-scheme: light)')
  const resolved = theme === 'system' ? (prefersLight ? 'light' : 'dark') : theme
  useEffect(() => {
    document.documentElement.dataset.theme = resolved
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', resolved === 'light' ? '#F7F4EE' : '#0B1020')
  }, [resolved])
  return (
    <LazyToaster
      theme={resolved}
      position="bottom-center"
      richColors
      closeButton
      toastOptions={{ className: 'font-sans' }}
      offset={88}
      // Below 600px sonner uses mobileOffset; keep toasts above the bottom tab bar there too.
      mobileOffset={{ bottom: 88 }}
    />
  )
}

function StorageSync() {
  useStorageSync()
  return null
}

export function App() {
  const [queryClient] = useState(createQueryClient)
  const router = useMemo(() => createRouter(), [])
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeSync />
      <StorageSync />
      <RouterProvider router={router} future={{ v7_startTransition: true }} />
    </QueryClientProvider>
  )
}
