import { Check, Plus, Share2, ThumbsDown, ThumbsUp } from 'lucide-react'
import { toast } from '@/lib/toast'
import type { MediaType } from '@/data/tmdb/types'
import { useIsInList, useRate, useRating, useToggleList } from '@/data/user/hooks'
import { strings } from '@/lib/strings'
import { cn } from '@/lib/utils'
import { Button } from './ui/Button'
import { IconButton } from './ui/IconButton'

export function ListButton({
  id,
  mediaType,
  title,
  compact,
  className,
}: {
  id: number
  mediaType: MediaType
  title: string
  compact?: boolean
  className?: string
}) {
  const inList = useIsInList(id, mediaType)
  const toggle = useToggleList()
  const onClick = () =>
    toggle.mutate(
      { tmdbId: id, mediaType, add: !inList },
      {
        onSuccess: (added) => toast.success(added ? strings.common.addedToList : strings.common.removedFromList, { description: title }),
        onError: (e) => toast.error(e instanceof Error ? e.message : strings.states.errorTitle),
      },
    )
  const label = inList ? strings.common.inList : strings.common.addToList
  if (compact) {
    return (
      <IconButton
        label={`${label}: ${title}`}
        aria-pressed={inList}
        icon={inList ? <Check /> : <Plus />}
        variant="solid"
        onClick={onClick}
        className={className}
      />
    )
  }
  return (
    <Button variant="secondary" aria-pressed={inList} onClick={onClick} icon={inList ? <Check className="size-5" aria-hidden /> : <Plus className="size-5" aria-hidden />} className={className}>
      {label}
    </Button>
  )
}

export function RatingButtons({ id, mediaType, className }: { id: number; mediaType: MediaType; className?: string }) {
  const value = useRating(id, mediaType)
  const rate = useRate()
  const set = (v: 1 | -1) => {
    const next = value === v ? 0 : v
    rate.mutate(
      { tmdbId: id, mediaType, value: next },
      {
        onSuccess: () => toast(next === 0 ? strings.common.rateCleared : strings.common.rated),
        onError: (e) => toast.error(e instanceof Error ? e.message : strings.states.errorTitle),
      },
    )
  }
  return (
    <div role="group" aria-label="Rate this title" className={cn('inline-flex gap-1 rounded-full bg-surface-2 p-1', className)}>
      <IconButton
        label={strings.common.rateUp}
        aria-pressed={value === 1}
        icon={<ThumbsUp className={cn(value === 1 && 'fill-current')} />}
        size="sm"
        className={cn('size-9', value === 1 && 'bg-accent text-accent-ink hover:bg-accent-hover')}
        onClick={() => set(1)}
      />
      <IconButton
        label={strings.common.rateDown}
        aria-pressed={value === -1}
        icon={<ThumbsDown className={cn(value === -1 && 'fill-current')} />}
        size="sm"
        className={cn('size-9', value === -1 && 'bg-accent text-accent-ink hover:bg-accent-hover')}
        onClick={() => set(-1)}
      />
    </div>
  )
}

export function ShareButton({ title, text }: { title: string; text?: string }) {
  const onShare = async () => {
    const url = window.location.href
    try {
      if (navigator.share) {
        await navigator.share({ title, text, url })
        return
      }
      await navigator.clipboard.writeText(url)
      toast.success(strings.common.linkCopied)
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') toast.error(strings.states.errorTitle)
    }
  }
  return <IconButton label={strings.common.share} icon={<Share2 />} variant="solid" onClick={onShare} />
}
