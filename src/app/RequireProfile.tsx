import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useProfilesState } from '@/data/user/hooks'

/** First visit (or no active profile) lands on the profile picker, then returns here. */
export function RequireProfile() {
  const { data, isLoading } = useProfilesState()
  const location = useLocation()
  if (isLoading || !data) return null
  const active = data.profiles.some((p) => p.id === data.activeProfileId)
  if (!active) {
    const next = location.pathname + location.search
    return <Navigate to={`/profiles${next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}`} replace />
  }
  return <Outlet />
}
