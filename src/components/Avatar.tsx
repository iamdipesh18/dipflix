import { Baby } from 'lucide-react'
import type { Profile } from '@/data/repos'
import { initials } from '@/lib/format'
import { cn } from '@/lib/utils'

export function Avatar({
  profile,
  size = 'md',
  className,
}: {
  profile: Pick<Profile, 'name' | 'avatarColor' | 'isKids'>
  size?: 'sm' | 'md' | 'lg' | 'xl'
  className?: string
}) {
  const sizes = {
    sm: 'size-8 text-xs rounded-lg',
    md: 'size-10 text-sm rounded-xl',
    lg: 'size-20 text-2xl rounded-2xl',
    xl: 'size-28 text-4xl rounded-3xl sm:size-32',
  }
  return (
    <span
      aria-hidden
      className={cn('relative inline-flex shrink-0 items-center justify-center font-display font-bold text-[#141414]', sizes[size], className)}
      style={{ background: `linear-gradient(145deg, ${profile.avatarColor}, color-mix(in srgb, ${profile.avatarColor} 60%, #000))` }}
    >
      {initials(profile.name)}
      {profile.isKids && (
        <span className="absolute -bottom-1 -right-1 flex size-5 items-center justify-center rounded-full bg-accent-2 text-[#04201c] ring-2 ring-bg">
          <Baby className="size-3" />
        </span>
      )}
    </span>
  )
}
