import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Clapperboard, Loader2 } from 'lucide-react'
import { toast } from '@/lib/toast'
import { DeviceFileButton } from '@/components/DeviceFileButton'
import { NotFound } from '@/components/NotFound'
import { TrailerDialog } from '@/components/TrailerDialog'
import { ErrorState } from '@/components/states'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Drawer } from '@/components/ui/Drawer'
import { ProgressBar } from '@/components/ui/misc'
import { config } from '@/config'
import { usePlayableEpisodes, useSources, type ProviderStatus } from '@/data/playback/hooks'
import { addDeviceFile, titleKey } from '@/data/playback/localProviders'
import { pickTrailer } from '@/data/playback/resolve'
import { isTmdbError } from '@/data/tmdb/client'
import { useDetail, useSeason } from '@/data/tmdb/hooks'
import type { MediaType } from '@/data/tmdb/types'
import { isFinished, useActiveProfile, useProfileMutations, useProgressWriter, useSettings, useTitleProgress } from '@/data/user/hooks'
import { episodeLabel } from '@/lib/format'
import { usePageMeta } from '@/lib/hooks'
import { titleHref, watchHref } from '@/lib/links'
import { strings } from '@/lib/strings'
import { cn } from '@/lib/utils'
import { EmbedPlayer } from './EmbedPlayer'
import { VideoPlayer, type NextUp } from './VideoPlayer'

export default function PlayerPage() {
  const params = useParams()
  const [search, setSearch] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const type = params.type as MediaType
  const id = Number(params.id)
  const valid = (type === 'movie' || type === 'tv') && Number.isFinite(id) && id > 0

  const detail = useDetail(valid ? type : 'movie', valid ? id : 0)
  const d = detail.data
  const progress = useTitleProgress(id, type === 'tv' ? 'tv' : 'movie')
  const writeProgress = useProgressWriter()
  const settings = useSettings()
  const profile = useActiveProfile()
  const profileM = useProfileMutations()
  const [trailerOpen, setTrailerOpen] = useState(false)

  // Series: the requested episode, else the first playable one from any provider.
  const playable = usePlayableEpisodes(type === 'tv' ? d : undefined, id)
  const reqS = parseIndex(search.get('s'))
  const reqE = parseIndex(search.get('e'))
  const first = playable.list[0]
  const season = type === 'tv' ? reqS ?? first?.season : undefined
  const episode = type === 'tv' ? reqE ?? first?.episode : undefined
  const seasonData = useSeason(type === 'tv' ? id : 0, season ?? null)
  const episodeName = seasonData.data?.episodes.find((x) => x.episode_number === episode)?.name

  const { sources, statuses, checking } = useSources(d, valid ? type : 'movie', id, season, episode)

  // Source selection: ?src= picks one; failed sources are skipped automatically.
  const [failed, setFailed] = useState<Set<string>>(() => new Set())
  const wanted = search.get('src')
  const usable = sources.filter((x) => !failed.has(x.id))
  const active = usable.find((x) => x.id === wanted) ?? usable[0]
  // Tagged with the episode so a time from the previous episode is never carried over.
  const lastTime = useRef({ key: '', sec: 0 })
  const [startAt, setStartAt] = useState<number | undefined>(undefined)

  // Next/previous episode replaces the URL without remounting this page, so per-episode
  // state is reset here (React's "adjust state when a prop changes" pattern).
  const episodeKey = `${id}-${season}-${episode}`
  const [prevEpisodeKey, setPrevEpisodeKey] = useState(episodeKey)
  if (prevEpisodeKey !== episodeKey) {
    setPrevEpisodeKey(episodeKey)
    setFailed(new Set())
    setStartAt(undefined)
  }

  const subtitleLine =
    type === 'tv' && season != null && episode != null ? `${episodeLabel(season, episode)}${episodeName ? ` · ${episodeName}` : ''}` : undefined
  usePageMeta(d ? `${strings.player.play}: ${d.title}${subtitleLine ? ` (${subtitleLine})` : ''}` : undefined)

  const saved = progress.find((p) => type === 'movie' || (p.season === season && p.episode === episode))
  const resumeAt =
    saved && !isFinished(saved) && saved.positionSec >= config.limits.resumeMinSec && saved.positionSec < saved.durationSec - config.limits.resumeEndBufferSec
      ? saved.positionSec
      : undefined

  const back = useCallback(() => {
    if (location.key !== 'default' && window.history.length > 1) navigate(-1)
    else navigate(titleHref({ id, mediaType: type }), { replace: true })
  }, [navigate, location.key, id, type])

  const onProgress = useCallback(
    (positionSec: number, durationSec: number) => {
      lastTime.current = { key: episodeKey, sec: positionSec }
      void writeProgress({ tmdbId: id, mediaType: type, season, episode, positionSec: Math.round(positionSec), durationSec: Math.round(durationSec) })
    },
    [writeProgress, id, type, season, episode, episodeKey],
  )

  const selectSource = (sourceId: string, keepTime = true) => {
    const last = lastTime.current
    if (keepTime && last.key === episodeKey && last.sec > 5) setStartAt(last.sec)
    setSearch(
      (prev) => {
        const p = new URLSearchParams(prev)
        p.set('src', sourceId)
        return p
      },
      { replace: true },
    )
  }

  /** Called by the player when a source (and its own fallback) fails. Returns true when another source takes over. */
  const onSourceFailed = () => {
    if (!active) return false
    const nextFailed = new Set(failed).add(active.id)
    const nextSource = sources.find((x) => !nextFailed.has(x.id))
    setFailed(nextFailed)
    if (!nextSource) return false
    toast(`${active.providerLabel} did not play`, { description: `Switched to ${nextSource.providerLabel}` })
    selectSource(nextSource.id)
    return true
  }

  const idx = playable.list.findIndex((x) => x.season === season && x.episode === episode)
  const next = idx >= 0 ? playable.list[idx + 1] : undefined
  const nextUp: NextUp | null = next
    ? {
        label: episodeLabel(next.season, next.episode),
        title: `${d?.title ?? ''} ${episodeLabel(next.season, next.episode)}`,
        onPlay: () => navigate(watchHref('tv', id, next.season, next.episode), { replace: true }),
      }
    : null
  const prev = idx > 0 ? playable.list[idx - 1] : undefined
  const prevUp: NextUp | null = prev
    ? {
        label: episodeLabel(prev.season, prev.episode),
        title: `${d?.title ?? ''} ${episodeLabel(prev.season, prev.episode)}`,
        onPlay: () => navigate(watchHref('tv', id, prev.season, prev.episode), { replace: true }),
      }
    : null

  if (!valid) return <NotFound />

  if (detail.isLoading || (checking && !active)) {
    return <LoadingScreen label={checking ? strings.player.findingSources : strings.player.loading} onBack={back} />
  }
  if (detail.isError && isTmdbError(detail.error) && detail.error.isNotFound) return <NotFound />
  // Also covers a query paused while offline (pending, but neither loading nor errored).
  if (detail.isError || !d) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-bg">
        <button onClick={back} className="absolute left-4 top-4 inline-flex size-11 items-center justify-center rounded-full bg-surface-2 hover:bg-border" aria-label={strings.player.back}>
          <ArrowLeft className="size-6" aria-hidden />
        </button>
        <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />
      </div>
    )
  }

  if (!active) {
    const trailer = pickTrailer(d.videos)
    const allFailed = sources.length > 0
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 overflow-y-auto bg-bg px-6 py-16 text-center">
        <button onClick={back} className="absolute left-4 top-4 inline-flex size-11 items-center justify-center rounded-full bg-surface-2 hover:bg-border" aria-label={strings.player.back}>
          <ArrowLeft className="size-6" aria-hidden />
        </button>
        <Clapperboard className="size-12 text-muted" aria-hidden />
        <h1 className="font-display text-2xl font-bold">{allFailed ? strings.player.allSourcesFailed : strings.player.noSourceTitle}</h1>
        <p className="max-w-md text-muted">
          {d.title}
          {subtitleLine ? ` · ${subtitleLine}` : ''}
        </p>
        <SourceStatusList statuses={statuses} />
        <div className="mt-2 flex flex-wrap justify-center gap-3">
          <DeviceFileButton
            onFile={(file) => {
              addDeviceFile(titleKey(type, id, season, episode), file)
              setFailed(new Set())
              setSearch((p) => (p.delete('src'), p), { replace: true })
            }}
          />
          {allFailed && (
            <Button variant="secondary" onClick={() => setFailed(new Set())}>
              {strings.common.retry}
            </Button>
          )}
          {trailer && (
            <Button variant="secondary" onClick={() => setTrailerOpen(true)} icon={<Clapperboard className="size-5" aria-hidden />}>
              {strings.common.trailer}
            </Button>
          )}
          <ButtonLink to={titleHref({ id, mediaType: type })} variant="ghost">
            {strings.player.backToDetail}
          </ButtonLink>
        </div>
        <p className="max-w-md text-xs text-muted">{strings.player.ownMediaHint}</p>
        <TrailerDialog video={trailer} title={d.title} open={trailerOpen} onOpenChange={setTrailerOpen} />
      </div>
    )
  }

  const sourceOptions = sources
    .filter((x) => !failed.has(x.id) || x.id === active.id)
    .map((x) => ({ id: x.id, label: x.providerLabel, detail: x.label }))
  const episodesSlot =
    type === 'tv'
      ? (open: boolean, setOpen: (o: boolean) => void, container: HTMLElement | null) => (
          <EpisodeDrawer
            open={open}
            onOpenChange={setOpen}
            container={container}
            id={id}
            episodes={playable.list}
            current={{ season, episode }}
            progress={progress}
          />
        )
      : undefined

  if (active.kind === 'embed') {
    return (
      <EmbedPlayer
        key={`${id}-${season ?? 0}-${episode ?? 0}-${active.id}`}
        url={active.url}
        platform={active.embed?.platform ?? active.providerLabel}
        title={d.title}
        subtitle={subtitleLine}
        onBack={back}
        sources={sourceOptions}
        activeSourceId={active.id}
        onSelectSource={(sid) => selectSource(sid, false)}
        nextUp={nextUp}
        prevUp={prevUp}
        episodesSlot={episodesSlot}
      />
    )
  }

  return (
    <VideoPlayer
      key={`${id}-${season ?? 0}-${episode ?? 0}-${active.id}`}
      src={active.url}
      fallbackUrl={active.fallbackUrl}
      kind={active.kind}
      title={d.title}
      subtitle={subtitleLine}
      subtitles={active.subtitles}
      preferredSubtitle={profile?.subtitleLang ?? null}
      onSubtitleChange={(lang) => {
        if (profile && lang && lang !== profile.subtitleLang) profileM.update.mutate({ id: profile.id, patch: { subtitleLang: lang } })
      }}
      resumeAt={startAt == null ? resumeAt : undefined}
      startAt={startAt}
      knownDuration={active.entry.durationSec || undefined}
      onProgress={onProgress}
      onBack={back}
      nextUp={nextUp}
      prevUp={prevUp}
      autoplayNext={settings.autoplayNext}
      sources={sourceOptions}
      activeSourceId={active.id}
      onSelectSource={(sid) => selectSource(sid)}
      onSourceFailed={onSourceFailed}
      episodesSlot={episodesSlot}
    />
  )
}

/** `?s=0` (specials) is valid, so 0 must survive; anything non-numeric means "not given". */
function parseIndex(value: string | null): number | undefined {
  if (value == null || value.trim() === '') return undefined
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : undefined
}

/** Full-screen spinner; source lookups can take a while, so it must be possible to leave. */
function LoadingScreen({ label, onBack }: { label: string; onBack: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onBack()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onBack])
  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center gap-3 bg-black text-white">
      <button
        onClick={onBack}
        className="absolute left-3 top-2 inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 sm:left-5"
        aria-label={strings.player.back}
      >
        <ArrowLeft className="size-5" aria-hidden />
      </button>
      <div role="status" className="flex flex-col items-center gap-3">
        <Loader2 className="size-12 animate-spin" aria-hidden />
        <p className="text-sm text-white/70">{label}</p>
      </div>
    </div>
  )
}

function SourceStatusList({ statuses }: { statuses: ProviderStatus[] }) {
  const text: Record<ProviderStatus['state'], string> = {
    checking: 'Checking…',
    found: 'Available',
    none: 'Nothing found',
    off: 'Not set up',
    na: 'Not applicable',
  }
  return (
    <ul className="w-full max-w-sm divide-y divide-border rounded-2xl border border-border bg-surface text-left text-sm" aria-label={strings.player.sources}>
      {statuses.map((s) => (
        <li key={s.id} className="flex items-center justify-between gap-4 px-4 py-2.5">
          <span>{s.label}</span>
          <span className={cn('text-xs font-medium', s.state === 'found' ? 'text-link' : 'text-muted')}>{text[s.state]}</span>
        </li>
      ))}
    </ul>
  )
}

function EpisodeDrawer({
  open,
  onOpenChange,
  container,
  id,
  episodes,
  current,
  progress,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  container: HTMLElement | null
  id: number
  episodes: { season: number; episode: number }[]
  current: { season?: number; episode?: number }
  progress: { season?: number; episode?: number; positionSec: number; durationSec: number }[]
}) {
  const seasons = [...new Set(episodes.map((e) => e.season))]
  return (
    <Drawer open={open} onOpenChange={onOpenChange} title={strings.player.episodes} dark container={container}>
      {seasons.map((s) => (
        <SeasonGroup key={s} id={id} season={s} episodes={episodes.filter((e) => e.season === s)} current={current} progress={progress} onPick={() => onOpenChange(false)} />
      ))}
    </Drawer>
  )
}

function SeasonGroup({
  id,
  season,
  episodes,
  current,
  progress,
  onPick,
}: {
  id: number
  season: number
  episodes: { season: number; episode: number }[]
  current: { season?: number; episode?: number }
  progress: { season?: number; episode?: number; positionSec: number; durationSec: number }[]
  onPick: () => void
}) {
  const names = useSeason(id, season)
  return (
    <section className="mb-6">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/60">{strings.detail.season(season)}</h3>
      <ol className="flex flex-col gap-2">
        {episodes.map((e) => {
          const p = progress.find((x) => x.season === e.season && x.episode === e.episode)
          const isCurrent = e.season === current.season && e.episode === current.episode
          const watched = p ? isFinished(p) : false
          const name = names.data?.episodes.find((x) => x.episode_number === e.episode)?.name
          return (
            <li key={`${e.season}-${e.episode}`}>
              <Link
                to={watchHref('tv', id, e.season, e.episode)}
                replace
                onClick={onPick}
                aria-current={isCurrent ? 'true' : undefined}
                className={cn('flex flex-col gap-2 rounded-xl border p-3 transition-colors', isCurrent ? 'border-accent bg-accent/15' : 'border-white/10 hover:bg-white/10')}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="font-semibold">
                    {e.episode}. {name ?? episodeLabel(e.season, e.episode)}
                  </span>
                  {watched && (
                    <span className="inline-flex items-center gap-1 text-xs text-[#5eead4]">
                      <CheckCircle2 className="size-3.5" aria-hidden /> {strings.detail.watched}
                    </span>
                  )}
                </span>
                {p && !watched && <ProgressBar value={p.durationSec ? p.positionSec / p.durationSec : 0} />}
              </Link>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
