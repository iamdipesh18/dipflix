import type { Video } from '@/data/tmdb/schemas'
import { strings } from '@/lib/strings'
import { Dialog } from './ui/Dialog'

/** YouTube trailer in a focus-trapped dialog; Escape closes it and stops playback. */
export function TrailerDialog({
  video,
  title,
  open,
  onOpenChange,
}: {
  video: Video | null
  title: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={strings.detail.trailerDialog(title)} hideTitle size="xl" bare>
      <div className="aspect-video w-full overflow-hidden rounded-2xl bg-black shadow-2xl">
        {open && video ? (
          <iframe
            title={video.name || strings.detail.trailerDialog(title)}
            src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.key)}?autoplay=1&rel=0&modestbranding=1`}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            className="size-full border-0"
          />
        ) : (
          <div className="flex size-full items-center justify-center text-white/70">{strings.detail.noTrailer}</div>
        )}
      </div>
    </Dialog>
  )
}
