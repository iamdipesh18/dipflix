import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ChevronDown,
  ExternalLink,
  ListVideo,
  Loader2,
  Maximize,
  Minimize,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { config } from '@/config'
import { strings } from '@/lib/strings'
import { cn } from '@/lib/utils'
import type { NextUp, SourceOption } from './VideoPlayer'

const S = strings.player
const LOAD_TIMEOUT_MS = 20_000

/**
 * Plays an embed source in the platform's own player. Cross-origin iframes
 * cannot be controlled from this page, so Dipflix only shows what it can
 * actually do: back, source switching, episode navigation and full screen.
 * The bar stays quiet about which platform is playing so it feels like Dipflix.
 */
export function EmbedPlayer({
  url,
  platform,
  title,
  subtitle,
  onBack,
  sources,
  activeSourceId,
  onSelectSource,
  nextUp,
  prevUp,
  episodesSlot,
}: {
  url: string
  platform: string
  title: string
  subtitle?: string
  onBack: () => void
  sources: SourceOption[]
  activeSourceId: string
  onSelectSource: (id: string) => void
  nextUp?: NextUp | null
  prevUp?: NextUp | null
  episodesSlot?: (
    open: boolean,
    setOpen: (o: boolean) => void,
    container: HTMLElement | null,
  ) => ReactNode
}) {
  const root = useRef<HTMLDivElement>(null)
  const [loaded, setLoaded] = useState(false)
  const [slow, setSlow] = useState(false)
  const [episodesOpen, setEpisodesOpen] = useState(false)

  useEffect(() => {
    setLoaded(false)
    setSlow(false)
    const id = window.setTimeout(() => setSlow(true), LOAD_TIMEOUT_MS)
    return () => window.clearTimeout(id)
  }, [url])

  // The platform's own full-screen button usually sits in a nested third-party iframe
  // without allowfullscreen, so it fails. Our toggle takes the whole player full screen,
  // floating bar included, so our exit button (and back, episodes) stay reachable there.
  const [fullscreen, setFullscreen] = useState(false)
  const canFullscreen = typeof document !== 'undefined' && document.fullscreenEnabled === true
  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === root.current)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])
  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    else root.current?.requestFullscreen().catch(() => {})
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // While full screen, Escape only leaves full screen (the browser handles that).
      if (e.key === 'Escape' && !document.fullscreenElement && !episodesOpen) onBack()
      if (e.key.toLowerCase() !== 'f' || !canFullscreen || episodesOpen) return
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return
      const target = e.target instanceof HTMLElement ? e.target : null
      if (
        target &&
        (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)
      )
        return
      e.preventDefault()
      toggleFullscreen()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onBack, episodesOpen, canFullscreen, toggleFullscreen])

  // The video fills the screen; the bar floats over it and fades out like a native player.
  // Pointer moves inside the cross-origin iframe never reach this page, so the bar comes
  // back from a strip along the top edge, the "show controls" handle, or any key press.
  const [chrome, setChrome] = useState(true)
  const bar = useRef<HTMLDivElement>(null)
  const hideTimer = useRef<number | undefined>(undefined)
  const pinned = !loaded || slow || episodesOpen
  const showChrome = useCallback(() => {
    setChrome(true)
    window.clearTimeout(hideTimer.current)
    const scheduleHide = () => {
      hideTimer.current = window.setTimeout(() => {
        // Ask the browser rather than tracking pointerleave, which can be skipped when
        // the layout changes under a still pointer (entering full screen).
        const el = bar.current
        if (el && (el.matches(':hover') || el.querySelector(':focus-visible'))) scheduleHide()
        else setChrome(false)
      }, config.limits.controlsHideMs)
    }
    scheduleHide()
  }, [])
  useEffect(() => {
    showChrome()
    window.addEventListener('keydown', showChrome)
    return () => {
      window.removeEventListener('keydown', showChrome)
      window.clearTimeout(hideTimer.current)
    }
  }, [showChrome])
  const barVisible = chrome || pinned

  const others = sources.filter((s) => s.id !== activeSourceId)

  return (
    <div
      ref={root}
      data-player-root
      className="fixed inset-0 z-50 overflow-hidden bg-black text-white"
    >
      <div
        ref={bar}
        onPointerEnter={showChrome}
        onFocus={showChrome}
        className={cn(
          // Top-right only: the provider's own buttons sit top-left and must stay clickable.
          'absolute right-2 top-2 z-20 flex items-center gap-1 rounded-full bg-black/55 p-1 backdrop-blur-md transition-opacity duration-300 sm:right-4 sm:top-3',
          barVisible ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
      >
        {/* Nothing over the picture but controls; the title stays for screen readers. */}
        <h1 className="sr-only">
          {title}
          {subtitle ? `, ${subtitle}` : ''}
        </h1>
        <div className="flex items-center gap-1">
          {prevUp && (
            <BarButton label={`${S.previousEpisode}: ${prevUp.title}`} onClick={prevUp.onPlay}>
              <SkipBack />
            </BarButton>
          )}
          {nextUp && (
            <BarButton label={`${S.nextEpisode}: ${nextUp.title}`} onClick={nextUp.onPlay}>
              <SkipForward />
            </BarButton>
          )}
          {episodesSlot && (
            <BarButton label={S.episodes} onClick={() => setEpisodesOpen(true)}>
              <ListVideo />
            </BarButton>
          )}
          {canFullscreen && (
            <BarButton
              label={fullscreen ? S.exitFullscreen : S.fullscreen}
              onClick={toggleFullscreen}
            >
              {fullscreen ? <Minimize /> : <Maximize />}
            </BarButton>
          )}
          {sources.length > 1 && (
            <label className="ml-1 flex items-center gap-2 text-sm">
              <span className="sr-only sm:not-sr-only sm:text-white/70">{S.source}</span>
              <select
                value={activeSourceId}
                onChange={(e) => onSelectSource(e.target.value)}
                className="h-10 max-w-48 rounded-full border border-white/20 bg-white/10 px-3 text-sm text-white"
              >
                {sources.map((s) => (
                  <option key={s.id} value={s.id} className="text-black">
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          {/* The way out on touch screens, which have no Escape key. */}
          <BarButton label={S.back} onClick={onBack}>
            <X />
          </BarButton>
        </div>
      </div>

      {!barVisible && (
        <>
          {/* Mouse: touching the top edge brings the bar back. */}
          <div
            aria-hidden
            className="absolute inset-x-0 top-0 z-20 h-3"
            onPointerEnter={showChrome}
          />
          {/* Touch screens have no hover: a small handle does the same. */}
          <button
            type="button"
            onClick={showChrome}
            aria-label={S.showControls}
            className="absolute right-3 top-3 z-20 inline-flex h-7 w-12 sm:right-5 items-center justify-center rounded-full bg-black/40 text-white/70 opacity-60 transition-opacity hover:opacity-100 focus-visible:opacity-100"
          >
            <ChevronDown className="size-4" aria-hidden />
          </button>
        </>
      )}

      <div className="absolute inset-0 bg-black">
        {!loaded && (
          <div
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center"
            role="status"
          >
            <Loader2 className="size-10 animate-spin" aria-hidden />
            <p className="sr-only">{S.embedLoading}</p>
          </div>
        )}
        {slow && !loaded && (
          <div className="absolute inset-x-0 bottom-8 flex flex-wrap justify-center gap-3 px-4">
            <p className="w-full text-center text-sm text-white/80">{S.embedSlow}</p>
            {others[0] && (
              <Button size="sm" onClick={() => onSelectSource(others[0]!.id)}>
                {S.tryOtherSource(others[0].label)}
              </Button>
            )}
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center gap-2 rounded-full bg-white/10 px-4 text-sm font-semibold hover:bg-white/20"
            >
              {S.openDirectly} <ExternalLink className="size-4" aria-hidden />
            </a>
          </div>
        )}
        <iframe
          key={url}
          src={url}
          title={`${title}${subtitle ? `, ${subtitle}` : ''} (${platform})`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          onLoad={() => setLoaded(true)}
          className={cn(
            'absolute inset-0 size-full border-0 transition-opacity',
            loaded ? 'opacity-100' : 'opacity-0',
          )}
        />
      </div>

      {episodesSlot?.(episodesOpen, setEpisodesOpen, root.current)}
    </div>
  )
}

function BarButton({
  label,
  onClick,
  children,
}: {
  label: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="inline-flex size-10 items-center justify-center rounded-full hover:bg-white/15 [&_svg]:size-5"
    >
      {children}
    </button>
  )
}
