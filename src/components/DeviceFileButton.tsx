import { useRef } from 'react'
import { FolderOpen } from 'lucide-react'
import { VIDEO_ACCEPT } from '@/data/playback/localProviders'
import { strings } from '@/lib/strings'
import { Button, type ButtonProps } from './ui/Button'

/** Lets the user pick a video file they own from this computer. */
export function DeviceFileButton({ onFile, variant, size, label = strings.player.playDeviceFile }: { onFile: (f: File) => void; variant?: ButtonProps['variant']; size?: ButtonProps['size']; label?: string }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        ref={input}
        type="file"
        accept={VIDEO_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-label={strings.player.playDeviceFile}
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) onFile(f)
          e.target.value = ''
        }}
      />
      <Button variant={variant} size={size} onClick={() => input.current?.click()} icon={<FolderOpen className="size-5" aria-hidden />}>
        {label}
      </Button>
    </>
  )
}
