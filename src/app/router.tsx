import { createBrowserRouter, type RouteObject } from 'react-router-dom'
import { NotFound } from '@/components/NotFound'
import { RequireProfile } from './RequireProfile'
import { RouteError } from './RouteError'
import { PageFallback } from './PageFallback'
import { Shell } from './Shell'

/** Every page is a lazy route with its own chunk; errors land on RouteError. */
const page = (load: () => Promise<{ default: React.ComponentType }>) => async () => ({
  Component: (await load()).default,
})

export const routes: RouteObject[] = [
  {
    errorElement: <RouteError />,
    HydrateFallback: PageFallback,
    children: [
      { path: '/profiles', lazy: page(() => import('@/features/profiles/ProfilesPage')) },
      {
        element: <RequireProfile />,
        children: [
          { path: '/watch/:type/:id', lazy: page(() => import('@/features/player/PlayerPage')) },
          {
            element: <Shell />,
            errorElement: <RouteError />,
            children: [
              {
                errorElement: <RouteError />,
                children: [
                  { index: true, lazy: page(() => import('@/features/home/HomePage')) },
                  { path: '/movies', lazy: page(() => import('@/features/browse/MoviesPage')) },
                  { path: '/series', lazy: page(() => import('@/features/browse/SeriesPage')) },
                  { path: '/search', lazy: page(() => import('@/features/search/SearchPage')) },
                  { path: '/movie/:id', lazy: page(() => import('@/features/detail/MovieDetailPage')) },
                  { path: '/tv/:id', lazy: page(() => import('@/features/detail/TvDetailPage')) },
                  { path: '/person/:id', lazy: page(() => import('@/features/detail/PersonPage')) },
                  { path: '/collections', lazy: page(() => import('@/features/library/CollectionsPage')) },
                  { path: '/collections/:slug', lazy: page(() => import('@/features/library/CollectionPage')) },
                  { path: '/list', lazy: page(() => import('@/features/library/MyListPage')) },
                  { path: '/settings', lazy: page(() => import('@/features/settings/SettingsPage')) },
                  { path: '/styleguide', lazy: page(() => import('@/features/about/StyleguidePage')) },
                  { path: '/about', lazy: page(() => import('@/features/about/AboutPage')) },
                  // Already in the main bundle (RouteError uses it), so not lazy.
                  { path: '*', element: <NotFound /> },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
]

export function createRouter() {
  return createBrowserRouter(routes, {
    future: {
      v7_relativeSplatPath: true,
      v7_fetcherPersist: true,
      v7_normalizeFormMethod: true,
      v7_partialHydration: true,
      v7_skipActionErrorRevalidation: true,
    },
  })
}
