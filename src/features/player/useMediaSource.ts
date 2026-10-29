import { useEffect, useRef, useState, type RefObject } from 'react'
import type Hls from 'hls.js'

export interface QualityLevel {
  index: number
  height: number
  bitrate: number
}

/**
 * Attaches a source to a <video>: hls.js for HLS (loaded only on the watch
 * page), native HLS on Safari, and plain MP4 otherwise. Reports fatal errors
 * so the player can fall back or show the retry screen.
 */
export function useMediaSource(
  videoRef: RefObject<HTMLVideoElement | null>,
  src: string,
  kind: 'hls' | 'mp4',
  onFatal: (reason: string) => void,
  /** Changing this reloads the same source (retry). */
  reloadKey = 0,
) {
  const hlsRef = useRef<Hls | null>(null)
  const [levels, setLevels] = useState<QualityLevel[]>([])
  const [level, setLevelState] = useState(-1)
  const [autoLevel, setAutoLevel] = useState(-1)
  const fatalRef = useRef(onFatal)
  useEffect(() => {
    fatalRef.current = onFatal
  })

  useEffect(() => {
    const video = videoRef.current
    if (!video || !src) return
    let cancelled = false
    let hls: Hls | null = null
    setLevels([])
    setLevelState(-1)

    const nativeHls = video.canPlayType('application/vnd.apple.mpegurl') !== ''
    const playNatively = () => {
      video.src = src
      video.load()
    }
    // hls.js (Media Source Extensions) first: recent Chromium builds also report native
    // HLS support, but their native player rejects streams hls.js plays fine. Native HLS
    // is the fallback for browsers without MSE, such as Safari on iPhone.
    if (kind === 'hls') {
      import('hls.js/light')
        .then(({ default: HlsCtor }) => {
          if (cancelled) return
          if (!HlsCtor.isSupported()) {
            if (nativeHls) playNatively()
            else fatalRef.current('HLS is not supported in this browser')
            return
          }
          hls = new HlsCtor({ enableWorker: true, capLevelToPlayerSize: true, backBufferLength: 60 })
          hlsRef.current = hls
          let networkRetries = 0
          let mediaRetries = 0
          hls.on(HlsCtor.Events.MANIFEST_PARSED, (_e, data) => {
            setLevels(
              data.levels
                .map((l, index) => ({ index, height: l.height, bitrate: l.bitrate }))
                .filter((l) => l.height > 0)
                .sort((a, b) => b.height - a.height),
            )
          })
          hls.on(HlsCtor.Events.LEVEL_SWITCHED, (_e, data) => setAutoLevel(data.level))
          hls.on(HlsCtor.Events.ERROR, (_e, data) => {
            if (!data.fatal || !hls) return
            if (data.type === HlsCtor.ErrorTypes.NETWORK_ERROR && networkRetries < 2) {
              networkRetries++
              hls.startLoad()
            } else if (data.type === HlsCtor.ErrorTypes.MEDIA_ERROR && mediaRetries < 2) {
              // hls.js's documented recovery: retry once, then once more with the audio
              // codec swapped. Retrying forever leaves the player buffering endlessly.
              if (mediaRetries === 1) hls.swapAudioCodec()
              mediaRetries++
              hls.recoverMediaError()
            } else {
              fatalRef.current(data.details)
            }
          })
          hls.loadSource(src)
          hls.attachMedia(video)
        })
        .catch(() => (nativeHls ? playNatively() : fatalRef.current('Could not load the video engine')))
    } else {
      playNatively()
    }

    return () => {
      cancelled = true
      hls?.destroy()
      hlsRef.current = null
      video.removeAttribute('src')
      video.load()
    }
  }, [videoRef, src, kind, reloadKey])

  const setLevel = (index: number) => {
    setLevelState(index)
    if (hlsRef.current) hlsRef.current.currentLevel = index
  }

  return { levels, level, autoLevel, setLevel }
}
