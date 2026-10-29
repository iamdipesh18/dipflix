import { useState, type ReactNode } from 'react'
import { isPlayable } from '@/data/playback/types'
import { Link } from 'react-router-dom'
import {
  Clapperboard,
  ExternalLink,
  Loader2,
  Play,
  PlayCircle,
  RotateCcw,
  Scale,
} from 'lucide-react'
import { TmdbImage } from '@/components/TmdbImage'
import { TrailerDialog } from '@/components/TrailerDialog'
import { ListButton, RatingButtons, ShareButton } from '@/components/TitleActions'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Chip'
import { Skeleton } from '@/components/ui/misc'
import { tmdbImage } from '@/data/tmdb/images'
import type { LibraryEntry, PlaybackSource } from '@/data/playback/types'
import type { Provider, ProviderRegion, Video } from '@/data/tmdb/schemas'
import type { TitleDetail } from '@/data/tmdb/types'
import { formatClock, formatRating, formatRuntime } from '@/lib/format'
import { strings } from '@/lib/strings'
import { cn } from '@/lib/utils'

/* ---------- header ---------- */

export function DetailHeader({
  d,
  actions,
  meta,
}: {
  d: TitleDetail
  actions: ReactNode
  meta?: ReactNode
}) {
  const makers = d.makers.slice(0, 2)
  return (
    <header className="relative">
      <div className="relative h-[42vh] min-h-56 w-full overflow-hidden sm:h-[52vh] lg:h-[58vh]">
        <TmdbImage
          path={d.backdropPath}
          kind="backdrop"
          alt=""
          label=""
          seed={d.id}
          width={1280}
          height={720}
          eager
          className="size-full"
          imgClassName="object-[50%_25%]"
        />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-bg via-bg/50 to-bg/10" />
        <div
          aria-hidden
          className="absolute inset-0 hidden bg-[image:var(--hero-fade)] opacity-70 md:block"
        />
      </div>

      <div className="relative z-10 -mt-40 grid gap-6 px-4 sm:-mt-48 sm:grid-cols-[200px_1fr] sm:px-6 md:grid-cols-[240px_1fr] lg:-mt-64 lg:gap-10 lg:px-10 xl:grid-cols-[280px_1fr]">
        <TmdbImage
          path={d.posterPath}
          kind="poster"
          size="w500"
          sizes="(min-width: 1280px) 280px, (min-width: 768px) 240px, (min-width: 640px) 200px, 160px"
          alt={`${d.title}${d.year ? ` (${d.year})` : ''} poster`}
          label={d.title}
          seed={d.id}
          width={500}
          height={667}
          eager
          mediaType={d.mediaType}
          className="mx-auto aspect-[3/4] w-40 rounded-[var(--radius-card)] shadow-[var(--shadow)] ring-1 ring-white/10 sm:mx-0 sm:w-full"
        />
        <div className="flex min-w-0 flex-col gap-4 sm:pt-16 lg:pt-28">
          <div>
            {d.isOriginal && (
              <Badge tone="accent" className="mb-2">
                Dipflix Original
              </Badge>
            )}
            <h1 className="font-display text-[clamp(2rem,5vw,3.5rem)] font-extrabold leading-[1.02] text-balance">
              {d.title}
            </h1>
            {d.tagline && (
              <p className="mt-2 font-display text-lg italic text-muted">“{d.tagline}”</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted">
            {d.year && <span>{d.year}</span>}
            {d.runtime ? (
              <span>
                {formatRuntime(d.runtime)}
                {d.mediaType === 'tv' ? ' / ep' : ''}
              </span>
            ) : null}
            {meta}
            {formatRating(d.rating) && (
              <span className="inline-flex items-center gap-1">
                <span className="font-semibold text-text">★ {formatRating(d.rating)}</span>
                <span className="text-xs">({d.voteCount.toLocaleString()})</span>
              </span>
            )}
            {d.certification && <Badge tone="outline">{d.certification}</Badge>}
          </div>
          {d.genres.length > 0 && (
            <ul className="flex flex-wrap gap-2" aria-label="Genres">
              {d.genres.map((g) => (
                <li key={g.id}>
                  <Link
                    to={`/${d.mediaType === 'movie' ? 'movies' : 'series'}?genre=${g.id}`}
                    className="inline-flex rounded-full border border-border bg-surface/70 px-3 py-1 text-xs font-medium backdrop-blur hover:border-muted"
                  >
                    {g.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap items-center gap-3">
            {actions}
            <ListButton id={d.id} mediaType={d.mediaType} title={d.title} />
            <RatingButtons id={d.id} mediaType={d.mediaType} />
            <ShareButton title={d.title} text={d.overview.slice(0, 120)} />
          </div>
          {d.overview && <p className="max-w-3xl text-[17px] leading-relaxed">{d.overview}</p>}
          {makers.length > 0 && (
            <p className="text-sm">
              <span className="text-muted">
                {d.mediaType === 'movie' ? strings.detail.crew : strings.detail.creators}:{' '}
              </span>
              {makers.map((m, i) => (
                <span key={m.id}>
                  {i > 0 && ', '}
                  <span className="font-semibold">{m.name}</span>
                </span>
              ))}
            </p>
          )}
        </div>
      </div>
    </header>
  )
}

export function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label={strings.app.loading}>
      <Skeleton className="h-[42vh] min-h-56 w-full rounded-none sm:h-[52vh]" />
      <div className="relative -mt-40 grid gap-6 px-4 sm:-mt-48 sm:grid-cols-[200px_1fr] sm:px-6 md:grid-cols-[240px_1fr] lg:px-10">
        <Skeleton className="mx-auto aspect-[3/4] w-40 sm:w-full" />
        <div className="flex flex-col gap-4 sm:pt-16">
          <Skeleton className="h-12 w-2/3 rounded-lg" />
          <Skeleton className="h-4 w-1/3 rounded-md" />
          <div className="flex gap-3">
            <Skeleton className="h-11 w-28 rounded-full" />
            <Skeleton className="h-11 w-32 rounded-full" />
          </div>
          <Skeleton className="h-24 w-full max-w-3xl rounded-lg" />
        </div>
      </div>
    </div>
  )
}

/* ---------- play / trailer actions ---------- */

export function PlayActions({
  source,
  playHref,
  resumeAt,
  title,
  trailer,
}: {
  source: PlaybackSource
  playHref?: string
  resumeAt?: number
  title: string
  trailer: Video | null
}) {
  const [open, setOpen] = useState(false)
  const playable = isPlayable(source)
  return (
    <>
      {playable && playHref && (
        <ButtonLink
          to={playHref}
          size="lg"
          icon={
            resumeAt ? (
              <RotateCcw className="size-5" aria-hidden />
            ) : (
              <Play className="size-5 fill-current" aria-hidden />
            )
          }
        >
          {resumeAt ? `${strings.common.resume} ${formatClock(resumeAt)}` : strings.common.play}
        </ButtonLink>
      )}
      {source.kind === 'external' && (
        // A button, not a #hash link: the router's scroll restoration would snap a hash change back to the top.
        <Button
          size="lg"
          variant={trailer ? 'secondary' : 'primary'}
          icon={<PlayCircle className="size-5" aria-hidden />}
          onClick={() => {
            const heading = document.getElementById('wtw-heading')
            heading?.closest('section')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            heading?.focus({ preventScroll: true })
          }}
        >
          {strings.common.watchNow}
        </Button>
      )}
      {trailer && (
        <Button
          size="lg"
          variant={playable || source.kind === 'external' ? 'secondary' : 'primary'}
          onClick={() => setOpen(true)}
          icon={<Clapperboard className="size-5" aria-hidden />}
        >
          {strings.common.trailer}
        </Button>
      )}
      <TrailerDialog video={trailer} title={title} open={open} onOpenChange={setOpen} />
    </>
  )
}

export function SourceNote({ source, checking }: { source: PlaybackSource; checking?: boolean }) {
  if (isPlayable(source)) return <LicenseNote entry={source.entry} />
  if (checking) {
    return (
      <p
        role="status"
        className="flex items-center gap-2 rounded-2xl border border-border bg-surface p-4 text-sm text-muted"
      >
        <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden />
        {strings.detail.checkingArchive}
      </p>
    )
  }
  return (
    <p className="flex items-start gap-2 rounded-2xl border border-border bg-surface p-4 text-sm text-muted">
      <PlayCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
      {strings.detail.noSourceNote}
    </p>
  )
}

export function LicenseNote({ entry }: { entry: LibraryEntry }) {
  // Third-party streams play without a notice, like any other title.
  if (entry.thirdParty) return null
  const own = !entry.licenseUrl
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-accent/40 bg-accent/10 p-4 text-sm">
      <Scale className="mt-0.5 size-4 shrink-0 text-accent-text" aria-hidden />
      <div className="min-w-0">
        <p className="font-semibold">
          {own
            ? strings.detail.ownSourceNote(entry.sourceName)
            : entry.auto
              ? strings.detail.archiveSourceNote
              : strings.detail.librarySourceNote}
        </p>
        <p className="truncate text-muted">
          {own ? (
            entry.credit
          ) : (
            <>
              {strings.detail.license}:{' '}
              <a
                href={entry.licenseUrl}
                target="_blank"
                rel="noreferrer"
                className="font-medium text-link hover:underline"
              >
                {entry.license}
              </a>{' '}
              · {strings.detail.credit}: {entry.credit}
            </>
          )}
        </p>
      </div>
    </div>
  )
}

/* ---------- cast ---------- */

export function CastRow({ d, linkable = true }: { d: TitleDetail; linkable?: boolean }) {
  if (!d.cast.length) return null
  return (
    <section aria-labelledby="cast-heading">
      <h2
        id="cast-heading"
        className="mb-3 px-4 font-display text-xl font-semibold sm:px-6 lg:px-10"
      >
        {strings.detail.cast}
      </h2>
      <ul className="scrollbar-none relative flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:px-6 lg:px-10">
        {d.cast.map((c) => {
          const inner = (
            <>
              <TmdbImage
                path={c.profile_path}
                kind="profile"
                alt=""
                seed={c.id}
                width={185}
                height={185}
                mediaType="person"
                sizes="(min-width: 640px) 112px, 96px"
                className="size-24 rounded-full ring-1 ring-border sm:size-28"
              />
              <span className="mt-2 line-clamp-2 text-sm font-semibold leading-tight">
                {c.name}
              </span>
              {c.character && (
                <span className="line-clamp-2 text-xs text-muted">{c.character}</span>
              )}
            </>
          )
          return (
            <li
              key={`${c.id}-${c.character}`}
              className="w-24 shrink-0 snap-start text-center sm:w-28"
            >
              {linkable ? (
                <Link
                  to={`/person/${c.id}`}
                  className="flex flex-col items-center rounded-xl transition-opacity hover:opacity-85"
                >
                  {inner}
                </Link>
              ) : (
                <div className="flex flex-col items-center">{inner}</div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/* ---------- videos ---------- */

export function VideosRow({ d }: { d: TitleDetail }) {
  const [active, setActive] = useState<Video | null>(null)
  const videos = d.videos.filter((v) => v.site === 'YouTube').slice(0, 12)
  if (!videos.length) return null
  return (
    <section aria-labelledby="videos-heading">
      <h2
        id="videos-heading"
        className="mb-3 px-4 font-display text-xl font-semibold sm:px-6 lg:px-10"
      >
        {strings.detail.trailers}
      </h2>
      <ul className="scrollbar-none relative flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:px-6 lg:px-10">
        {videos.map((v) => (
          <li key={v.id} className="w-64 shrink-0 snap-start sm:w-72">
            <button onClick={() => setActive(v)} className="group w-full text-left">
              <span className="sr-only">{strings.common.play}: </span>
              <div className="relative aspect-video overflow-hidden rounded-xl bg-surface-2">
                <img
                  src={`https://i.ytimg.com/vi/${encodeURIComponent(v.key)}/hqdefault.jpg`}
                  alt=""
                  width={480}
                  height={360}
                  loading="lazy"
                  className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <span className="absolute inset-0 flex items-center justify-center bg-black/25 transition-colors group-hover:bg-black/10">
                  <span className="flex size-12 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur">
                    <Play className="ml-0.5 size-5 fill-current" aria-hidden />
                  </span>
                </span>
              </div>
              <p className="mt-2 line-clamp-1 text-sm font-semibold">{v.name}</p>
              <p className="text-xs text-muted">{v.type}</p>
            </button>
          </li>
        ))}
      </ul>
      <TrailerDialog
        video={active}
        title={d.title}
        open={active != null}
        onOpenChange={(o) => !o && setActive(null)}
      />
    </section>
  )
}

/* ---------- where to watch ---------- */

export function WhereToWatch({ providers }: { providers: ProviderRegion | null }) {
  const groups: [string, Provider[] | undefined][] = [
    [strings.detail.stream, providers?.flatrate],
    [strings.detail.free, providers?.free],
    [strings.detail.ads, providers?.ads],
    [strings.detail.rent, providers?.rent],
    [strings.detail.buy, providers?.buy],
  ]
  const any = groups.some(([, list]) => list?.length)
  return (
    <section
      id="where-to-watch"
      aria-labelledby="wtw-heading"
      className="scroll-mt-20 px-4 sm:px-6 lg:px-10"
    >
      <h2
        id="wtw-heading"
        tabIndex={-1}
        className="mb-1 font-display text-xl font-semibold outline-none"
      >
        {strings.detail.whereToWatch}
      </h2>
      <p className="mb-4 text-sm text-muted">
        {strings.detail.whereToWatchBody('the United States')}
      </p>
      {!any ? (
        <p className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted">
          {strings.detail.noProviders}
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {groups.map(([label, list]) =>
            list?.length ? (
              <div key={label}>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
                  {label}
                </h3>
                <ul className="flex flex-wrap gap-2">
                  {list.map((p) => (
                    <li key={p.provider_id}>
                      <a
                        href={providers!.link || '#'}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface py-1.5 pl-1.5 pr-3 text-sm font-medium transition-colors hover:border-muted"
                      >
                        {p.logo_path ? (
                          <img
                            src={tmdbImage(p.logo_path, 'w92')!}
                            alt=""
                            width={28}
                            height={28}
                            loading="lazy"
                            className="size-7 rounded-lg"
                          />
                        ) : (
                          <span
                            aria-hidden
                            className="flex size-7 items-center justify-center rounded-lg bg-surface-2 text-xs font-bold"
                          >
                            {p.provider_name[0]}
                          </span>
                        )}
                        {p.provider_name}
                        <ExternalLink className="size-3.5 text-muted" aria-hidden />
                        <span className="sr-only">(opens in a new tab)</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null,
          )}
        </div>
      )}
    </section>
  )
}

/* ---------- facts ---------- */

export function Facts({ items }: { items: [string, ReactNode][] }) {
  const shown = items.filter(([, v]) => v !== '' && v != null && v !== 0)
  if (!shown.length) return null
  return (
    <section aria-labelledby="facts-heading" className="px-4 sm:px-6 lg:px-10">
      <h2 id="facts-heading" className="mb-3 font-display text-xl font-semibold">
        {strings.detail.details}
      </h2>
      <dl className="grid gap-x-8 gap-y-3 rounded-2xl border border-border bg-surface p-5 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs font-semibold uppercase tracking-wider text-muted">{k}</dt>
            <dd className={cn('mt-0.5 font-medium')}>{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export const languageName = (code: string) => {
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) ?? code
  } catch {
    return code
  }
}

export const money = (n: number) => (n > 0 ? `$${Math.round(n).toLocaleString('en-US')}` : '')
