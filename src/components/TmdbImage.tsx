import { useState } from 'react'
import { Film, Tv, User } from 'lucide-react'
import { placeholderHue, tmdbImage } from '@/data/tmdb/images'
import { cn } from '@/lib/utils'

type Kind = 'poster' | 'backdrop' | 'profile' | 'still'

const sizeFor = { poster: 'w342', backdrop: 'w1280', profile: 'w185', still: 'w300' } as const

/** TMDB widths offered to the browser per kind, never above the size asked for. */
const ladder: Record<Kind, number[]> = {
  poster: [185, 342, 500, 780],
  backdrop: [300, 780, 1280],
  profile: [185, 342],
  still: [185, 300],
}

/** Rendered width per kind, used when the caller passes no `sizes`. */
const sizesFor: Record<Kind, string> = {
  poster: '(min-width: 640px) 176px, 45vw',
  backdrop: '100vw',
  profile: '112px',
  still: '(min-width: 640px) 192px, 144px',
}

type Size = NonNullable<TmdbImageProps['size']>

function srcSetFor(path: string, kind: Kind, size: Size): string | undefined {
  if (size === 'original' || /^https?:\/\//.test(path)) return undefined
  const max = Number(size.slice(1))
  const widths = ladder[kind].filter((w) => w <= max)
  if (widths.length < 2) return undefined
  return widths
    .map((w) => `${tmdbImage(path, `w${w}` as Exclude<Size, 'original'>)} ${w}w`)
    .join(', ')
}

export interface TmdbImageProps {
  path: string | null | undefined
  kind: Kind
  /** Alt text: title and year. Pass "" for decorative images. */
  alt: string
  /** Used for the placeholder hue and initials. */
  seed: number
  label?: string
  size?: 'w185' | 'w342' | 'w500' | 'w780' | 'w1280' | 'w300' | 'original'
  /** The image's rendered width for the browser to pick a file from srcset (see sizesFor). */
  sizes?: string
  width: number
  height: number
  eager?: boolean
  className?: string
  imgClassName?: string
  mediaType?: 'movie' | 'tv' | 'person'
}

/**
 * Image with explicit dimensions (no layout shift), lazy loading, a srcset sized to the layout, and a
 * designed gradient placeholder when TMDB has no image or it fails to load.
 */
export function TmdbImage({
  path,
  kind,
  alt,
  seed,
  label,
  size,
  sizes,
  width,
  height,
  eager,
  className,
  imgClassName,
  mediaType,
}: TmdbImageProps) {
  const requested = size ?? sizeFor[kind]
  const src = tmdbImage(path, requested)
  const srcSet = path ? srcSetFor(path, kind, requested) : undefined
  const [failed, setFailed] = useState(false)
  const [loaded, setLoaded] = useState(false)

  if (!src || failed) {
    return (
      <Placeholder
        kind={kind}
        seed={seed}
        label={label ?? alt}
        alt={alt}
        className={className}
        mediaType={mediaType}
      />
    )
  }

  return (
    <div className={cn('relative overflow-hidden bg-surface-2', className)}>
      {!loaded && <div className="skeleton absolute inset-0" aria-hidden />}
      <img
        src={src}
        srcSet={srcSet}
        sizes={srcSet ? (sizes ?? sizesFor[kind]) : undefined}
        alt={alt}
        width={width}
        height={height}
        loading={eager ? 'eager' : 'lazy'}
        // React 18 passes the lowercase attribute through to the DOM.
        {...(eager ? { fetchpriority: 'high' } : {})}
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={cn(
          'size-full object-cover transition-opacity duration-300',
          loaded ? 'opacity-100' : 'opacity-0',
          imgClassName,
        )}
      />
    </div>
  )
}

function Placeholder({
  kind,
  seed,
  label,
  alt,
  className,
  mediaType,
}: {
  kind: Kind
  seed: number
  label: string
  alt: string
  className?: string
  mediaType?: 'movie' | 'tv' | 'person'
}) {
  const hue = placeholderHue(seed)
  const Icon = kind === 'profile' || mediaType === 'person' ? User : mediaType === 'tv' ? Tv : Film
  const showTitle = kind === 'poster' || kind === 'backdrop'
  return (
    <div
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
      className={cn('relative flex overflow-hidden', className)}
      style={{
        background: `radial-gradient(120% 90% at 15% 0%, hsl(${hue} 70% 55% / 0.95), transparent 60%), radial-gradient(120% 120% at 100% 100%, hsl(${(hue + 60) % 360} 65% 35%), transparent 70%), hsl(${(hue + 200) % 360} 45% 14%)`,
      }}
    >
      <div
        className="absolute inset-0 opacity-25 mix-blend-overlay"
        style={{
          backgroundImage: 'repeating-linear-gradient(135deg, #fff 0 1px, transparent 1px 9px)',
        }}
        aria-hidden
      />
      {showTitle ? (
        <div className="relative mt-auto flex w-full flex-col gap-2 p-3 text-white">
          <Icon className="size-4 opacity-80" aria-hidden />
          <span className="line-clamp-3 font-display text-[clamp(0.85rem,2.4vw,1.15rem)] font-bold leading-tight text-balance [text-shadow:0_1px_12px_rgb(0_0_0/0.4)]">
            {label}
          </span>
        </div>
      ) : (
        <div className="relative m-auto text-white/85">
          <Icon className="size-1/3 min-h-6 min-w-6" aria-hidden />
        </div>
      )}
    </div>
  )
}
