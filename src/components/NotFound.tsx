import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { usePageMeta } from '@/lib/hooks'
import { strings } from '@/lib/strings'
import { buttonClasses } from './ui/Button'

export function NotFound() {
  usePageMeta(strings.notFound.title)
  return (
    <div className="flex min-h-[70dvh] flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="font-display text-[clamp(5rem,18vw,9rem)] font-extrabold leading-none text-accent-text">404</p>
      <h1 className="font-display text-2xl font-bold sm:text-3xl">{strings.states.notFoundTitle}</h1>
      <p className="max-w-md text-muted">{strings.states.notFoundBody}</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link to="/" className={buttonClasses('primary')}>
          {strings.states.goHome}
        </Link>
        <Link to="/search" className={buttonClasses('secondary')}>
          <Compass className="size-4" aria-hidden />
          {strings.nav.search}
        </Link>
      </div>
    </div>
  )
}

export default NotFound
