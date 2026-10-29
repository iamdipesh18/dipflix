import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  Captions,
  CaptionsOff,
  Gauge,
  Keyboard,
  ListVideo,
  Loader2,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  RotateCw,
  Settings2,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { config } from '@/config'
import type { SubtitleTrack } from '@/data/playback/types'
import { formatClock } from '@/lib/format'
import { strings } from '@/lib/strings'
import { clamp, cn } from '@/lib/utils'
import { useMediaSource } from './useMediaSource'

const STALL_TIMEOUT_MS = 20_000
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]
const S = strings.player

export interface SourceOption {
  id: string
  label: string
  detail: string
}

export interface NextUp {
  label: string
  title: string
  onPlay: () => void
}

export interface VideoPlayerProps {
  src: string
  fallbackUrl?: string
  kind: 'hls' | 'mp4'
  title: string
  subtitle?: string
  subtitles: SubtitleTrack[]
  preferredSubtitle: string | null
  onSubtitleChange: (lang: string | null) => void
  /** Seconds to offer resuming from; undefined starts at 0. */
  resumeAt?: number
  knownDuration?: number
  onProgress: (positionSec: number, durationSec: number) => void
  onBack: () => void
  nextUp?: NextUp | null
  prevUp?: NextUp | null
  autoplayNext: boolean
  episodesSlot?: (open: boolean, setOpen: (o: boolean) => void, container: HTMLElement | null) => ReactNode
  /** Start here without asking (used when switching sources mid-film). */
  startAt?: number
  /** Every source available for this title, for the source picker. */
  sources?: SourceOption[]
  activeSourceId?: string
  onSelectSource?: (id: string) => void
  /** Called when this source and its fallback both fail. Return true if another source takes over. */
  onSourceFailed?: () => boolean
}

type Menu = 'settings' | 'shortcuts' | null

/**
 * Full-window player: seek bar with buffered range, volume, speed, quality,
 * subtitles, full screen, picture-in-picture, keyboard shortcuts, auto-hiding
 * controls, resume prompt, next-episode prompt and an error/retry state.
 */
export function VideoPlayer(props: VideoPlayerProps) {
  const { src, fallbackUrl, kind, title, subtitle, subtitles, preferredSubtitle, onSubtitleChange, resumeAt, knownDuration, onProgress, onBack, nextUp, prevUp, autoplayNext, episodesSlot, startAt, sources = [], activeSourceId, onSelectSource, onSourceFailed } = props

  const containerRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [attempt, setAttempt] = useState(0)
  const [usingFallback, setUsingFallback] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const activeSrc = usingFallback && fallbackUrl ? fallbackUrl : src
  const activeKind: 'hls' | 'mp4' = usingFallback && fallbackUrl ? 'mp4' : kind

  const onFatal = useCallback(
    (reason: string) => {
      if (fallbackUrl && !usingFallback) {
        console.warn('[player] primary source failed, trying fallback:', reason)
        setUsingFallback(true)
        return
      }
      console.warn('[player] source failed:', reason)
      if (onSourceFailed?.()) return
      setError(reason)
    },
    [fallbackUrl, usingFallback, onSourceFailed],
  )

  const sourceKey = `${activeSrc}#${attempt}`
  const { levels, level, autoLevel, setLevel } = useMediaSource(videoRef, activeSrc, activeKind, onFatal, attempt)

  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(knownDuration ?? 0)
  const [buffered, setBuffered] = useState(0)
  const [volume, setVolume] = useState(1)
  const [muted, setMuted] = useState(false)
  const [rate, setRate] = useState(1)
  const [waiting, setWaiting] = useState(true)
  const [ended, setEnded] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [menu, setMenu] = useState<Menu>(null)
  const [episodesOpen, setEpisodesOpen] = useState(false)
  const [controlsVisible, setControlsVisible] = useState(true)
  const [askResume, setAskResume] = useState(resumeAt != null)
  const [needsGesture, setNeedsGesture] = useState(false)
  const [nextDismissed, setNextDismissed] = useState(false)
  const [subLang, setSubLang] = useState<string | null>(() =>
    preferredSubtitle && subtitles.some((t) => t.lang === preferredSubtitle) ? preferredSubtitle : null,
  )
  const [flash, setFlash] = useState<{ icon: ReactNode; key: number } | null>(null)
  const hideTimer = useRef<number | undefined>(undefined)
  const lastSaved = useRef(0)
  const startApplied = useRef(false)

  const video = () => videoRef.current

  /* ---------- progress saving ---------- */

  const save = useCallback(() => {
    const v = videoRef.current
    if (!v) return
    const d = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : knownDuration ?? 0
    if (!d || v.currentTime < 1) return
    onProgress(v.ended ? d : v.currentTime, d)
    lastSaved.current = Date.now()
  }, [onProgress, knownDuration])

  useEffect(() => {
    if (!playing) return
    const id = window.setInterval(save, config.limits.progressSaveMs)
    return () => window.clearInterval(id)
  }, [playing, save])

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') save()
    }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', save)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', save)
      save() // on close
    }
  }, [save])

  /* ---------- playback helpers ---------- */

  const tryPlay = useCallback(async () => {
    const v = videoRef.current
    if (!v) return
    try {
      await v.play()
      setNeedsGesture(false)
    } catch (e) {
      // Autoplay with sound was blocked; wait for a click.
      if ((e as Error).name === 'NotAllowedError') setNeedsGesture(true)
    }
  }, [])

  const togglePlay = useCallback(() => {
    const v = videoRef.current
    if (!v || askResume || error) return
    if (v.paused || v.ended) {
      if (v.ended) v.currentTime = 0
      void tryPlay()
    } else v.pause()
  }, [askResume, error, tryPlay])

  const seekTo = useCallback((t: number) => {
    const v = videoRef.current
    if (!v) return
    const d = Number.isFinite(v.duration) ? v.duration : 0
    v.currentTime = clamp(t, 0, d || t)
    setTime(v.currentTime)
    setEnded(false)
  }, [])

  const seekBy = useCallback(
    (delta: number) => {
      const v = videoRef.current
      if (!v) return
      seekTo(v.currentTime + delta)
      setFlash({ icon: delta < 0 ? <RotateCcw className="size-8" /> : <RotateCw className="size-8" />, key: Date.now() })
    },
    [seekTo],
  )

  const changeVolume = useCallback((v: number) => {
    const el = videoRef.current
    if (!el) return
    el.volume = clamp(v, 0, 1)
    el.muted = el.volume === 0
  }, [])

  const toggleMute = useCallback(() => {
    const el = videoRef.current
    if (!el) return
    el.muted = !el.muted
    if (!el.muted && el.volume === 0) el.volume = 0.5
  }, [])

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current
    const v = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else if (el?.requestFullscreen) await el.requestFullscreen()
      else v?.webkitEnterFullscreen?.() // iOS Safari
    } catch {
      /* fullscreen refused */
    }
  }, [])

  const togglePip = useCallback(async () => {
    const v = videoRef.current
    if (!v) return
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture()
      else await v.requestPictureInPicture()
    } catch {
      /* PiP unavailable */
    }
  }, [])

  const chooseSubtitle = useCallback(
    (lang: string | null) => {
      setSubLang(lang)
      onSubtitleChange(lang)
    },
    [onSubtitleChange],
  )

  const toggleSubtitles = useCallback(() => {
    if (!subtitles.length) return
    chooseSubtitle(subLang ? null : (subtitles.find((t) => t.lang === preferredSubtitle) ?? subtitles[0]!).lang)
  }, [subtitles, subLang, preferredSubtitle, chooseSubtitle])

  // Reflect the chosen subtitle language on the text tracks.
  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    const apply = () => {
      for (const track of Array.from(v.textTracks)) {
        track.mode = subLang && track.language === subLang ? 'showing' : 'disabled'
      }
    }
    apply()
    v.textTracks.addEventListener?.('addtrack', apply)
    return () => v.textTracks.removeEventListener?.('addtrack', apply)
  }, [subLang, sourceKey])

  /* ---------- video element events ---------- */

  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    const onTime = () => {
      setTime(v.currentTime)
      if (v.buffered.length) {
        let end = 0
        for (let i = 0; i < v.buffered.length; i++) {
          if (v.buffered.start(i) <= v.currentTime + 0.5) end = Math.max(end, v.buffered.end(i))
        }
        setBuffered(end)
      }
    }
    const onMeta = () => {
      if (Number.isFinite(v.duration)) setDuration(v.duration)
      v.playbackRate = rate
      if (startAt && !startApplied.current) {
        startApplied.current = true
        v.currentTime = startAt
      }
    }
    const onPlay = () => {
      setPlaying(true)
      setEnded(false)
    }
    const onPause = () => {
      setPlaying(false)
      save()
    }
    const onEnded = () => {
      setPlaying(false)
      setEnded(true)
      save()
    }
    const onVol = () => {
      setVolume(v.volume)
      setMuted(v.muted)
    }
    const onWaiting = () => setWaiting(true)
    const onCanPlay = () => {
      setWaiting(false)
      setError(null)
    }
    const onError = () => onFatal(v.error?.message || `media error ${v.error?.code ?? ''}`)
    const onRate = () => setRate(v.playbackRate)
    v.addEventListener('timeupdate', onTime)
    v.addEventListener('progress', onTime)
    v.addEventListener('loadedmetadata', onMeta)
    v.addEventListener('durationchange', onMeta)
    v.addEventListener('play', onPlay)
    v.addEventListener('pause', onPause)
    v.addEventListener('ended', onEnded)
    v.addEventListener('volumechange', onVol)
    v.addEventListener('waiting', onWaiting)
    v.addEventListener('playing', onCanPlay)
    v.addEventListener('canplay', onCanPlay)
    v.addEventListener('error', onError)
    v.addEventListener('ratechange', onRate)
    return () => {
      v.removeEventListener('timeupdate', onTime)
      v.removeEventListener('progress', onTime)
      v.removeEventListener('loadedmetadata', onMeta)
      v.removeEventListener('durationchange', onMeta)
      v.removeEventListener('play', onPlay)
      v.removeEventListener('pause', onPause)
      v.removeEventListener('ended', onEnded)
      v.removeEventListener('volumechange', onVol)
      v.removeEventListener('waiting', onWaiting)
      v.removeEventListener('playing', onCanPlay)
      v.removeEventListener('canplay', onCanPlay)
      v.removeEventListener('error', onError)
      v.removeEventListener('ratechange', onRate)
    }
    // rate is applied on metadata only; re-binding on rate change is not needed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onFatal, save, sourceKey])

  // A source that never delivers metadata is treated as failed (fallback, then retry screen).
  useEffect(() => {
    const id = window.setTimeout(() => {
      const v = videoRef.current
      if (v && v.readyState < 1 && !v.error) onFatal('Timed out waiting for the video')
    }, STALL_TIMEOUT_MS)
    return () => window.clearTimeout(id)
  }, [sourceKey, onFatal])

  // Autoplay once the source can play, unless we are asking about resuming.
  useEffect(() => {
    const v = videoRef.current
    if (!v || askResume) return
    const start = () => void tryPlay()
    if (v.readyState >= 2) start()
    else v.addEventListener('canplay', start, { once: true })
    return () => v.removeEventListener('canplay', start)
  }, [askResume, sourceKey, tryPlay])

  useEffect(() => {
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  /* ---------- auto-hiding controls ---------- */

  const poke = useCallback(() => {
    setControlsVisible(true)
    window.clearTimeout(hideTimer.current)
    hideTimer.current = window.setTimeout(() => setControlsVisible(false), config.limits.controlsHideMs)
  }, [])

  useEffect(() => () => window.clearTimeout(hideTimer.current), [])

  useEffect(() => {
    if (!flash) return
    const id = window.setTimeout(() => setFlash(null), 500)
    return () => window.clearTimeout(id)
  }, [flash])

  const showControls = controlsVisible || !playing || menu != null || episodesOpen || askResume || error != null || ended

  /* ---------- keyboard shortcuts ---------- */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return
      const target = e.target instanceof HTMLElement ? e.target : null
      if (e.key === 'Escape' && menu) {
        setMenu(null)
        e.preventDefault()
        return
      }
      if (target?.closest('[role="dialog"]')) return
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) && target.dataset.playerKeys !== 'true') return
      const onButton = target?.tagName === 'BUTTON' || target?.getAttribute('role')?.startsWith('menuitem')
      if (onButton && (e.key === ' ' || e.key === 'Enter')) return
      if (target?.dataset.nativeKeys === 'true' && e.key.startsWith('Arrow')) return
      if (e.key === 'Escape') return
      if (askResume || error) return
      const v = videoRef.current
      if (!v) return
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key
      let handled = true
      switch (key) {
        case ' ':
        case 'k':
          togglePlay()
          break
        case 'j':
          seekBy(-10)
          break
        case 'l':
          seekBy(10)
          break
        case 'ArrowLeft':
          seekBy(-5)
          break
        case 'ArrowRight':
          seekBy(5)
          break
        case 'ArrowUp':
          changeVolume(v.volume + 0.1)
          break
        case 'ArrowDown':
          changeVolume(v.volume - 0.1)
          break
        case 'm':
          toggleMute()
          break
        case 'f':
          void toggleFullscreen()
          break
        case 'c':
          toggleSubtitles()
          break
        case '?':
          setMenu((m) => (m === 'shortcuts' ? null : 'shortcuts'))
          break
        default:
          if (/^[0-9]$/.test(key) && Number.isFinite(v.duration)) seekTo((Number(key) / 10) * v.duration)
          else handled = false
      }
      if (handled) {
        e.preventDefault()
        poke()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [askResume, error, menu, togglePlay, seekBy, seekTo, changeVolume, toggleMute, toggleFullscreen, toggleSubtitles, poke])

  /* ---------- next episode ---------- */

  const remaining = duration > 0 ? duration - time : Infinity
  const showNext = Boolean(nextUp) && !nextDismissed && !error && (ended || remaining <= config.limits.nextEpisodePromptSec)
  useEffect(() => {
    if (ended && nextUp && autoplayNext && !nextDismissed) nextUp.onPlay()
  }, [ended, nextUp, autoplayNext, nextDismissed])

  /* ---------- resume ---------- */

  const resume = (fromStart: boolean) => {
    const v = videoRef.current
    setAskResume(false)
    if (v && !fromStart && resumeAt) v.currentTime = resumeAt
  }

  const retry = () => {
    setError(null)
    setUsingFallback(false)
    setAttempt((a) => a + 1)
    setWaiting(true)
  }

  const qualityLabel = useMemo(() => {
    if (level === -1) {
      const h = levels.find((l) => l.index === autoLevel)?.height
      return h ? `${S.auto} (${h}p)` : S.auto
    }
    return `${levels.find((l) => l.index === level)?.height ?? ''}p`
  }, [level, levels, autoLevel])

  const VolumeIcon = muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2
  const progressPct = duration ? (time / duration) * 100 : 0
  const bufferedPct = duration ? (buffered / duration) * 100 : 0

  return (
    <div
      ref={containerRef}
      data-player-root
      onPointerMove={poke}
      onPointerDown={poke}
      className={cn('fixed inset-0 z-50 select-none bg-black text-white', !showControls && 'cursor-none')}
    >
      <video
        ref={videoRef}
        className="absolute inset-0 size-full bg-black object-contain"
        playsInline
        preload="auto"
        onClick={togglePlay}
        onDoubleClick={() => void toggleFullscreen()}
        aria-label={`${title}${subtitle ? `, ${subtitle}` : ''}`}
      >
        {subtitles.map((t) => (
          <track key={t.lang} kind="subtitles" src={t.url} srcLang={t.lang} label={t.label} default={t.lang === subLang} />
        ))}
      </video>

      {/* Center feedback: buffering spinner / seek flash / big play */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        {waiting && !error && !askResume && !needsGesture && (
          <Loader2 className="size-14 animate-spin text-white/90" aria-label={S.buffering} />
        )}
        {flash && (
          <span key={flash.key} className="flex size-20 animate-fade-in items-center justify-center rounded-full bg-black/50">
            {flash.icon}
          </span>
        )}
      </div>

      {(needsGesture || (!playing && !waiting && !ended && !askResume && !error)) && (
        <button
          onClick={togglePlay}
          className="absolute left-1/2 top-1/2 flex size-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-accent text-accent-ink shadow-2xl transition-transform hover:scale-105"
          aria-label={S.play}
        >
          <Play className="ml-1 size-9 fill-current" aria-hidden />
        </button>
      )}

      {/* Top bar */}
      <div
        className={cn(
          'absolute inset-x-0 top-0 flex items-center gap-3 bg-gradient-to-b from-black/80 to-transparent p-4 pb-12 transition-opacity duration-200 sm:p-6',
          showControls ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
      >
        <button onClick={onBack} className="inline-flex size-11 items-center justify-center rounded-full bg-white/10 backdrop-blur hover:bg-white/20" aria-label={S.back}>
          <ArrowLeft className="size-6" aria-hidden />
        </button>
        <div className="min-w-0">
          <h1 className="truncate font-display text-lg font-semibold sm:text-xl">{title}</h1>
          {subtitle && <p className="truncate text-sm text-white/75">{subtitle}</p>}
        </div>
      </div>

      {/* Bottom controls */}
      <div
        className={cn(
          'absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-4 pb-4 pt-16 transition-opacity duration-200 sm:px-6 sm:pb-6',
          showControls ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
      >
        {/* Seek bar */}
        <div className="group/seek relative mb-3 flex h-5 items-center">
          <div className="pointer-events-none absolute inset-x-0 h-1 rounded-full bg-white/25 transition-[height] group-hover/seek:h-1.5">
            <div className="absolute inset-y-0 left-0 rounded-full bg-white/40" style={{ width: `${bufferedPct}%` }} />
            <div className="absolute inset-y-0 left-0 rounded-full bg-accent" style={{ width: `${progressPct}%` }} />
          </div>
          <input
            type="range"
            aria-label={S.seek}
            min={0}
            max={duration || 0}
            step={0.1}
            value={Math.min(time, duration || 0)}
            aria-valuetext={`${formatClock(time)} of ${formatClock(duration)}`}
            onChange={(e) => seekTo(Number(e.target.value))}
            onKeyDown={(e) => {
              // Arrow keys use the player's 5 s / volume shortcuts instead of tiny native steps.
              if (e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End') e.preventDefault()
              if (e.key === 'Home') seekTo(0)
              if (e.key === 'End') seekTo(duration)
            }}
            data-player-keys="true"
            className="range-seek relative w-full"
          />
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          <CtrlButton label={playing ? S.pause : S.play} onClick={togglePlay}>
            {playing ? <Pause className="fill-current" /> : <Play className="fill-current" />}
          </CtrlButton>
          <CtrlButton label={S.skipBack} onClick={() => seekBy(-10)}>
            <RotateCcw />
          </CtrlButton>
          <CtrlButton label={S.skipForward} onClick={() => seekBy(10)}>
            <RotateCw />
          </CtrlButton>
          <div className="group/vol flex items-center">
            <CtrlButton label={muted ? S.unmute : S.mute} onClick={toggleMute}>
              <VolumeIcon />
            </CtrlButton>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(e) => changeVolume(Number(e.target.value))}
              aria-label={S.volume}
              aria-valuetext={`${Math.round((muted ? 0 : volume) * 100)}%`}
              data-native-keys="true"
              className="range-volume hidden w-0 opacity-0 transition-all duration-200 group-hover/vol:w-24 group-hover/vol:opacity-100 focus-visible:w-24 focus-visible:opacity-100 sm:block"
            />
          </div>
          <span className="ml-1 whitespace-nowrap text-xs tabular-nums text-white/85 sm:text-sm" aria-hidden>
            {formatClock(time)} <span className="text-white/50">/ {formatClock(duration)}</span>
          </span>

          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            {prevUp && (
              <CtrlButton label={`${S.previousEpisode}: ${prevUp.title}`} onClick={prevUp.onPlay} className="max-sm:hidden">
                <SkipBack />
              </CtrlButton>
            )}
            {nextUp && (
              <CtrlButton label={`${S.nextEpisode}: ${nextUp.title}`} onClick={nextUp.onPlay}>
                <SkipForward />
              </CtrlButton>
            )}
            {episodesSlot && (
              <CtrlButton label={S.episodes} onClick={() => setEpisodesOpen(true)}>
                <ListVideo />
              </CtrlButton>
            )}
            {subtitles.length > 0 && (
              <CtrlButton label={`${S.subtitles} (C)`} onClick={toggleSubtitles} pressed={subLang != null}>
                {subLang ? <Captions /> : <CaptionsOff />}
              </CtrlButton>
            )}
            <div className="relative">
              <CtrlButton label={S.settings} onClick={() => setMenu((m) => (m === 'settings' ? null : 'settings'))} expanded={menu === 'settings'}>
                <Settings2 />
              </CtrlButton>
              {menu === 'settings' && (
                <SettingsMenu
                  onClose={() => setMenu(null)}
                  rate={rate}
                  onRate={(r) => {
                    const v = video()
                    if (v) v.playbackRate = r
                  }}
                  levels={levels}
                  level={level}
                  qualityLabel={qualityLabel}
                  onLevel={setLevel}
                  subtitles={subtitles}
                  subLang={subLang}
                  onSub={chooseSubtitle}
                  sources={sources}
                  activeSourceId={activeSourceId}
                  onSource={(id) => {
                    setMenu(null)
                    if (id !== activeSourceId) onSelectSource?.(id)
                  }}
                />
              )}
            </div>
            <CtrlButton label={S.shortcuts} onClick={() => setMenu((m) => (m === 'shortcuts' ? null : 'shortcuts'))} className="max-sm:hidden" expanded={menu === 'shortcuts'}>
              <Keyboard />
            </CtrlButton>
            {typeof document !== 'undefined' && document.pictureInPictureEnabled && (
              <CtrlButton label={S.pip} onClick={() => void togglePip()} className="max-sm:hidden">
                <PictureInPicture2 />
              </CtrlButton>
            )}
            <CtrlButton label={fullscreen ? S.exitFullscreen : S.fullscreen} onClick={() => void toggleFullscreen()}>
              {fullscreen ? <Minimize /> : <Maximize />}
            </CtrlButton>
          </div>
        </div>
      </div>

      {menu === 'shortcuts' && <ShortcutsPanel onClose={() => setMenu(null)} />}

      {/* Resume prompt */}
      {askResume && resumeAt != null && !error && (
        <Overlay>
          <h2 className="font-display text-2xl font-bold">{S.resumeTitle}</h2>
          <p className="text-white/75">{title}{subtitle ? ` · ${subtitle}` : ''}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <Button size="lg" autoFocus onClick={() => resume(false)} icon={<Play className="size-5 fill-current" aria-hidden />}>
              {S.resumeFrom(formatClock(resumeAt))}
            </Button>
            <Button size="lg" variant="secondary" onClick={() => resume(true)} icon={<RotateCcw className="size-5" aria-hidden />}>
              {S.startOver}
            </Button>
          </div>
        </Overlay>
      )}

      {/* Error / retry */}
      {error && (
        <Overlay role="alert">
          <h2 className="font-display text-2xl font-bold">{S.errorTitle}</h2>
          <p className="max-w-md text-white/75">{S.errorBody}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <Button size="lg" autoFocus onClick={retry} icon={<RotateCcw className="size-5" aria-hidden />}>
              {strings.common.retry}
            </Button>
            <Button size="lg" variant="secondary" onClick={onBack}>
              {S.backToDetail}
            </Button>
          </div>
        </Overlay>
      )}

      {/* Finished (no next episode) */}
      {ended && !nextUp && !error && (
        <Overlay>
          <h2 className="font-display text-2xl font-bold">{S.finished}</h2>
          <p className="text-white/75">{title}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <Button size="lg" autoFocus onClick={togglePlay} icon={<RotateCcw className="size-5" aria-hidden />}>
              {S.watchAgain}
            </Button>
            <Button size="lg" variant="secondary" onClick={onBack}>
              {S.backToDetail}
            </Button>
          </div>
        </Overlay>
      )}

      {/* Next episode prompt (last 20 seconds) */}
      {showNext && nextUp && (
        <div role="status" className="absolute bottom-28 right-4 w-[min(22rem,calc(100vw-2rem))] animate-slide-up rounded-2xl border border-white/15 bg-black/80 p-4 shadow-2xl backdrop-blur-xl sm:right-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            {ended ? S.nextEpisode : autoplayNext ? S.nextEpisodeIn(Math.max(0, Math.ceil(remaining))) : S.nextEpisode}
          </p>
          <p className="mt-1 font-semibold">{nextUp.label}</p>
          <p className="truncate text-sm text-white/75">{nextUp.title}</p>
          <div className="mt-3 flex gap-2">
            <Button size="sm" onClick={nextUp.onPlay} icon={<SkipForward className="size-4" aria-hidden />}>
              {S.playNext}
            </Button>
            <Button size="sm" variant="ghost" className="text-white hover:bg-white/10" onClick={() => setNextDismissed(true)}>
              {S.dismiss}
            </Button>
          </div>
        </div>
      )}

      {episodesSlot?.(episodesOpen, setEpisodesOpen, containerRef.current)}
    </div>
  )
}

function CtrlButton({
  label,
  onClick,
  children,
  className,
  pressed,
  expanded,
}: {
  label: string
  onClick: () => void
  children: ReactNode
  className?: string
  pressed?: boolean
  expanded?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      aria-expanded={expanded}
      className={cn(
        'inline-flex size-10 shrink-0 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15 sm:size-11 [&_svg]:size-5 sm:[&_svg]:size-6',
        className,
      )}
    >
      {children}
    </button>
  )
}

function Overlay({ children, role }: { children: ReactNode; role?: string }) {
  return (
    <div role={role} className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-black/75 p-6 text-center backdrop-blur-sm animate-fade-in">
      {children}
    </div>
  )
}

function SettingsMenu({
  onClose,
  rate,
  onRate,
  levels,
  level,
  qualityLabel,
  onLevel,
  subtitles,
  subLang,
  onSub,
  sources,
  activeSourceId,
  onSource,
}: {
  onClose: () => void
  rate: number
  onRate: (r: number) => void
  levels: { index: number; height: number }[]
  level: number
  qualityLabel: string
  onLevel: (i: number) => void
  subtitles: SubtitleTrack[]
  subLang: string | null
  onSub: (l: string | null) => void
  sources: SourceOption[]
  activeSourceId?: string
  onSource: (id: string) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus()
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.parentElement?.contains(e.target as Node)) onClose()
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [onClose])

  return (
    <div
      ref={ref}
      role="menu"
      aria-label={S.settings}
      className="absolute bottom-14 right-0 max-h-[60vh] w-64 overflow-y-auto rounded-2xl border border-white/15 bg-black/90 p-2 text-sm shadow-2xl backdrop-blur-xl animate-fade-in"
    >
      {sources.length > 1 && (
        <div role="group" aria-label={S.source} className="mb-2">
          <p className="px-2 py-1.5 text-xs font-semibold uppercase tracking-wider text-white/60">{S.source}</p>
          <div className="flex flex-col gap-1">
            {sources.map((src) => (
              <button
                key={src.id}
                role="menuitemradio"
                aria-checked={src.id === activeSourceId}
                onClick={() => onSource(src.id)}
                className={cn(
                  'rounded-xl px-3 py-2 text-left transition-colors',
                  src.id === activeSourceId ? 'bg-accent text-accent-ink' : 'bg-white/10 hover:bg-white/20',
                )}
              >
                <span className="block text-sm font-semibold">{src.label}</span>
                <span className="block truncate text-xs opacity-80">{src.detail}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <MenuGroup label={S.speed} icon={<Gauge className="size-4" aria-hidden />}>
        {SPEEDS.map((s) => (
          <MenuItem key={s} checked={rate === s} onClick={() => onRate(s)}>
            {s === 1 ? 'Normal' : `${s}×`}
          </MenuItem>
        ))}
      </MenuGroup>
      <MenuGroup label={`${S.quality} · ${qualityLabel}`}>
        <MenuItem checked={level === -1} onClick={() => onLevel(-1)}>
          {S.auto}
        </MenuItem>
        {levels.map((l) => (
          <MenuItem key={l.index} checked={level === l.index} onClick={() => onLevel(l.index)}>
            {l.height}p
          </MenuItem>
        ))}
      </MenuGroup>
      {subtitles.length > 0 && (
        <MenuGroup label={S.subtitles}>
          <MenuItem checked={subLang == null} onClick={() => onSub(null)}>
            {S.subtitlesOff}
          </MenuItem>
          {subtitles.map((t) => (
            <MenuItem key={t.lang} checked={subLang === t.lang} onClick={() => onSub(t.lang)}>
              {t.label}
            </MenuItem>
          ))}
        </MenuGroup>
      )}
    </div>
  )
}

function MenuGroup({ label, icon, children }: { label: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="mb-2 last:mb-0">
      <p className="flex items-center gap-2 px-2 py-1.5 text-xs font-semibold uppercase tracking-wider text-white/60">
        {icon}
        {label}
      </p>
      <div className="flex flex-wrap gap-1 px-1">{children}</div>
    </div>
  )
}

function MenuItem({ checked, onClick, children }: { checked: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      role="menuitemradio"
      aria-checked={checked}
      onClick={onClick}
      className={cn(
        'rounded-full px-3 py-1.5 text-sm font-medium transition-colors',
        checked ? 'bg-accent text-accent-ink' : 'bg-white/10 hover:bg-white/20',
      )}
    >
      {children}
    </button>
  )
}

function ShortcutsPanel({ onClose }: { onClose: () => void }) {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div role="dialog" aria-label={S.shortcuts} className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0b1020] p-6" onClick={(e) => e.stopPropagation()}>
        <h2 className="mb-4 font-display text-xl font-semibold">{S.shortcuts}</h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
          {S.shortcutList.map(([k, v]) => (
            <div key={k} className="contents">
              <dt>
                <kbd className="rounded-md border border-white/20 bg-white/10 px-2 py-0.5 font-mono text-xs">{k}</kbd>
              </dt>
              <dd className="text-white/80">{v}</dd>
            </div>
          ))}
        </dl>
        <Button className="mt-6 w-full" variant="secondary" autoFocus onClick={onClose}>
          {strings.common.close}
        </Button>
      </div>
    </div>
  )
}
