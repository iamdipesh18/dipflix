/** Formatting helpers. Pure functions, unit tested. */

export function formatRuntime(minutes: number | null | undefined): string {
  if (!minutes || minutes <= 0) return ''
  const h = Math.floor(minutes / 60)
  const m = Math.round(minutes % 60)
  if (h === 0) return `${m}m`
  return m === 0 ? `${h}h` : `${h}h ${m}m`
}

export function formatClock(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) totalSeconds = 0
  const s = Math.floor(totalSeconds % 60)
  const m = Math.floor((totalSeconds / 60) % 60)
  const h = Math.floor(totalSeconds / 3600)
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}

export function yearOf(date: string | null | undefined): string {
  if (!date) return ''
  const y = date.slice(0, 4)
  return /^\d{4}$/.test(y) ? y : ''
}

export function formatDate(date: string | null | undefined, locale = 'en-US'): string {
  if (!date) return ''
  const d = new Date(date)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' })
}

export function formatRating(vote: number | null | undefined): string {
  if (vote == null || vote <= 0) return ''
  return vote.toFixed(1)
}

export function formatRemaining(positionSec: number, durationSec: number): string {
  const left = Math.max(0, Math.round((durationSec - positionSec) / 60))
  if (left <= 0) return 'Almost done'
  return `${formatRuntime(left)} left`
}

export function formatRelative(ts: number, now = Date.now()): string {
  const diff = Math.round((now - ts) / 1000)
  if (diff < 60) return 'just now'
  const mins = Math.round(diff / 60)
  if (mins < 60) return `${mins}m ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (days < 30) return `${days}d ago`
  return new Date(ts).toLocaleDateString()
}

export function episodeLabel(season: number, episode: number): string {
  return `S${season} · E${episode}`
}

export function initials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || '?'
  )
}
