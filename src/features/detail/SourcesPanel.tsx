import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CheckCircle2,
  ChevronDown,
  CircleDashed,
  Link2,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import { toast } from '@/lib/toast'
import { DeviceFileButton } from '@/components/DeviceFileButton'
import { Button, ButtonLink } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'
import { Input } from '@/components/ui/misc'
import { resolveEmbed, validateLink } from '@/data/playback/embeds'
import type { ProviderStatus } from '@/data/playback/hooks'
import {
  addDeviceFile,
  linkLabel,
  titleKey,
  useLinkMutations,
  useLinks,
  useMediaIndex,
  useRefreshMediaIndex,
} from '@/data/playback/localProviders'
import type { PlayableSource } from '@/data/playback/types'
import type { MediaType } from '@/data/tmdb/types'
import { strings } from '@/lib/strings'
import { cn } from '@/lib/utils'

const S = strings.sources

/**
 * Every source Dipflix found for a title (or an episode), what each provider
 * reported, and ways to add your own: a file from this device or a stream URL.
 */
export function SourcesPanel({
  mediaType,
  id,
  season,
  episode,
  sources,
  statuses,
  playHref,
}: {
  mediaType: MediaType
  id: number
  season?: number
  episode?: number
  sources: PlayableSource[]
  statuses: ProviderStatus[]
  playHref: (sourceId?: string) => string
}) {
  const navigate = useNavigate()
  const key = titleKey(mediaType, id, season, episode)
  const links = useLinks()
  const linkM = useLinkMutations()
  const index = useMediaIndex()
  const refresh = useRefreshMediaIndex()
  const [refreshing, setRefreshing] = useState(false)
  const [url, setUrl] = useState('')
  const [urlError, setUrlError] = useState<string | null>(null)
  // Follows whether anything plays (sources arrive asynchronously) until the user toggles it.
  const [addToggled, setAddToggled] = useState<boolean | null>(null)
  const addOpen = addToggled ?? sources.length === 0
  const saved = links.data?.[key] ?? []

  const addLink = (e: FormEvent) => {
    e.preventDefault()
    const v = validateLink(url)
    if (!v.ok) {
      setUrlError(v.reason === 'credentials' ? S.credentialsInUrl : S.badUrl)
      return
    }
    // Browsers block http:// media on an https:// page (mixed content), e.g. a NAS link on the deployed site.
    if (window.location.protocol === 'https:' && v.url.startsWith('http:')) {
      setUrlError(S.mixedContent)
      return
    }
    const embed = resolveEmbed(v.url)
    if (!linkM.add(key, v.url, linkLabel(v.url))) {
      // Keep the URL in the box so the user can retry once storage has room.
      toast.error(S.linkSaveFailed)
      return
    }
    setUrl('')
    setUrlError(null)
    // Saving a link is not proof that it plays; the player checks when you press Play.
    toast.success(embed ? S.embedAdded(embed.adapter.label) : S.linkAdded)
  }

  const statusIcon = (s: ProviderStatus) =>
    s.state === 'checking' ? (
      <Loader2 className="size-4 animate-spin text-muted" aria-hidden />
    ) : s.state === 'found' ? (
      <CheckCircle2 className="size-4 text-link" aria-hidden />
    ) : (
      <CircleDashed className="size-4 text-muted" aria-hidden />
    )

  const stateText = (s: ProviderStatus) =>
    s.state === 'checking'
      ? S.checking
      : s.state === 'found'
        ? S.found(s.count)
        : s.state === 'off'
          ? S.off
          : s.state === 'na'
            ? S.na
            : S.none

  return (
    <section aria-labelledby="sources-heading" className="px-4 sm:px-6 lg:px-10">
      <h2 id="sources-heading" className="mb-1 font-display text-xl font-semibold">
        {S.title}
      </h2>
      <p className="mb-4 text-sm text-muted">{S.intro}</p>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-surface">
          {sources.length > 0 ? (
            <ul className="divide-y divide-border" aria-label={S.available}>
              {sources.map((src, i) => (
                <li key={src.id} className="flex items-center gap-3 p-3">
                  <span
                    className={cn(
                      'flex size-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold',
                      i === 0 ? 'bg-accent text-accent-ink' : 'bg-surface-2',
                    )}
                  >
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{src.providerLabel}</span>
                    {src.label && (
                      <span className="block truncate text-xs text-muted">{src.label}</span>
                    )}
                  </span>
                  <ButtonLink
                    to={playHref(src.id)}
                    size="sm"
                    variant={i === 0 ? 'primary' : 'secondary'}
                    icon={<Play className="size-4 fill-current" aria-hidden />}
                  >
                    {strings.common.play}
                    <span className="sr-only"> from {src.providerLabel}</span>
                  </ButtonLink>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-4 text-sm text-muted">{S.nothing}</p>
          )}
          {/* Provider-by-provider detail is for the curious; collapsed so the list stays about what plays. */}
          <details className="group border-t border-border text-sm">
            <summary className="flex cursor-pointer list-none items-center gap-2 p-3 text-muted transition-colors hover:text-text [&::-webkit-details-marker]:hidden">
              <ChevronDown
                className="size-4 transition-transform group-open:rotate-180"
                aria-hidden
              />
              {S.providers}
            </summary>
            <ul className="px-3 pb-3" aria-label={S.providers}>
              {statuses.map((s) => (
                <li key={s.id} className="flex items-center gap-2 py-1">
                  {statusIcon(s)}
                  <span className="flex-1">{s.label}</span>
                  <span className={cn('text-xs', s.state === 'found' ? 'text-link' : 'text-muted')}>
                    {stateText(s)}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        </div>

        {/* Adding sources is secondary once something plays, so it starts folded away then. */}
        <details
          open={addOpen}
          onToggle={(e) => {
            if (e.currentTarget.open !== addOpen) setAddToggled(e.currentTarget.open)
          }}
          className="group rounded-2xl border border-border bg-surface"
        >
          <summary className="flex cursor-pointer list-none items-center gap-2 p-4 font-semibold [&::-webkit-details-marker]:hidden">
            <Plus className="size-4 transition-transform group-open:rotate-45" aria-hidden />
            {S.addOwn}
          </summary>
          <div className="flex flex-col gap-4 px-4 pb-4">
            <div>
              <h3 className="mb-1 font-semibold">{S.deviceTitle}</h3>
              <p className="mb-3 text-sm text-muted">{S.deviceBody}</p>
              <DeviceFileButton
                variant="secondary"
                size="sm"
                onFile={(file) => {
                  addDeviceFile(key, file)
                  navigate(playHref(`device:${file.name}`))
                }}
              />
            </div>

            <form onSubmit={addLink} noValidate>
              <label htmlFor={`link-${key}`} className="mb-1 block font-semibold">
                {S.linkTitle}
              </label>
              <p className="mb-3 text-sm text-muted">{S.linkBody}</p>
              <div className="flex gap-2">
                <Input
                  id={`link-${key}`}
                  type="url"
                  inputMode="url"
                  placeholder="http://192.168.1.10:8096/videos/film.mp4"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  aria-invalid={urlError ? true : undefined}
                  aria-describedby={urlError ? `link-${key}-error` : undefined}
                  className="h-10"
                />
                <Button
                  type="submit"
                  size="sm"
                  variant="secondary"
                  className="h-10"
                  icon={<Link2 className="size-4" aria-hidden />}
                >
                  {S.add}
                </Button>
              </div>
              {urlError && (
                <p id={`link-${key}-error`} role="alert" className="mt-1 text-sm text-danger">
                  {urlError}
                </p>
              )}
              {saved.length > 0 && (
                <ul className="mt-3 flex flex-col gap-1">
                  {saved.map((l) => (
                    <li
                      key={l.url}
                      className="flex items-center gap-2 rounded-xl bg-surface-2 py-1 pl-3 pr-1 text-sm"
                    >
                      <span className="min-w-0 flex-1 truncate" title={l.url}>
                        {l.url}
                      </span>
                      <IconButton
                        label={`${strings.common.remove} ${l.label}`}
                        icon={<Trash2 />}
                        size="sm"
                        onClick={() => {
                          if (!linkM.remove(key, l.url)) toast.error(S.linkSaveFailed)
                        }}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </form>

            {/* Setup instructions are for developers; viewers only see the folder once it is on. */}
            {index.data?.enabled && (
              <div>
                <h3 className="mb-1 font-semibold">{S.folderTitle}</h3>
                <p className="text-sm text-muted">
                  {S.folderOn(index.data.root ?? '', index.data.files.length)}
                </p>
                <Button
                  variant="ghost"
                  size="sm"
                  className="-ml-3 mt-1"
                  loading={refreshing}
                  icon={<RefreshCw className="size-4" aria-hidden />}
                  onClick={async () => {
                    setRefreshing(true)
                    const data = await refresh()
                    setRefreshing(false)
                    toast(S.rescanned(data.files.length))
                  }}
                >
                  {S.rescan}
                </Button>
              </div>
            )}
          </div>
        </details>
      </div>
    </section>
  )
}
