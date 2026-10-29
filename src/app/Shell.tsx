import { Suspense } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration, useNavigation } from 'react-router-dom'
import { Bookmark, Clapperboard, Film, Home, Info, LayoutGrid, Search, Settings, Tv } from 'lucide-react'
import { Avatar } from '@/components/Avatar'
import { Logo } from '@/components/Logo'
import { PreviewPanel } from '@/components/PreviewPanel'
import { OfflineBanner } from '@/components/states'
import { config } from '@/config'
import { useActiveProfile } from '@/data/user/hooks'
import { strings } from '@/lib/strings'
import { cn } from '@/lib/utils'
import { PageFallback } from './PageFallback'

const NAV = [
  { to: '/', label: strings.nav.home, icon: Home, end: true },
  { to: '/movies', label: strings.nav.movies, icon: Film },
  { to: '/series', label: strings.nav.series, icon: Tv },
  { to: '/collections', label: strings.nav.collections, icon: LayoutGrid },
  { to: '/list', label: strings.nav.myList, icon: Bookmark },
  { to: '/search', label: strings.nav.search, icon: Search },
]

/** Phone bottom bar: the five most used destinations. */
const TABS = [NAV[0]!, NAV[1]!, NAV[2]!, NAV[5]!, NAV[4]!]

export function Shell() {
  const profile = useActiveProfile()
  const navigation = useNavigation()

  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        className="sr-only z-[100] rounded-full bg-accent px-4 py-2 font-semibold text-accent-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        {strings.app.skipToContent}
      </a>

      {navigation.state === 'loading' && (
        <div className="fixed inset-x-0 top-0 z-[90] h-0.5 overflow-hidden" role="progressbar" aria-label={strings.app.loading}>
          <div className="h-full w-1/3 animate-[nav-progress_1s_ease-in-out_infinite] bg-accent" />
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-20 flex-col border-r border-border bg-bg-elevated/80 backdrop-blur-xl lg:flex xl:w-60">
        <Link to="/" className="flex h-20 items-center gap-2 px-6 text-2xl xl:px-7" aria-label={`${config.appName} home`}>
          <Logo className="xl:hidden" compact />
          <Logo className="hidden xl:inline-flex" />
        </Link>
        <nav aria-label={strings.nav.primary} className="flex flex-1 flex-col gap-1 px-3">
          {NAV.map((item) => (
            <SideLink key={item.to} {...item} />
          ))}
        </nav>
        <div className="flex flex-col gap-1 border-t border-border p-3">
          <SideLink to="/settings" label={strings.nav.settings} icon={Settings} />
          <SideLink to="/about" label={strings.nav.about} icon={Info} />
          {profile && (
            <Link
              to="/profiles"
              className="mt-1 flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-surface-2"
              title={strings.nav.switchProfile}
            >
              <Avatar profile={profile} size="sm" />
              <span className="sr-only min-w-0 flex-1 xl:not-sr-only xl:block">
                <span className="block truncate text-sm font-semibold">{profile.name}</span>
                <span className="block text-xs text-muted">{strings.nav.switchProfile}</span>
              </span>
            </Link>
          )}
        </div>
      </aside>

      {/* Phone / tablet top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-bg/85 px-4 backdrop-blur-xl lg:hidden">
        <Link to="/" className="text-xl" aria-label={`${config.appName} home`}>
          <Logo />
        </Link>
        <div className="flex items-center gap-1">
          <Link to="/collections" className="inline-flex size-10 items-center justify-center rounded-full hover:bg-surface-2" aria-label={strings.nav.collections}>
            <Clapperboard className="size-5" aria-hidden />
          </Link>
          <Link to="/settings" className="inline-flex size-10 items-center justify-center rounded-full hover:bg-surface-2" aria-label={strings.nav.settings}>
            <Settings className="size-5" aria-hidden />
          </Link>
          {profile && (
            <Link to="/profiles" aria-label={`${strings.nav.switchProfile} (${profile.name})`} className="ml-1 rounded-lg">
              <Avatar profile={profile} size="sm" />
            </Link>
          )}
        </div>
      </header>

      <div className="lg:pl-20 xl:pl-60">
        <OfflineBanner />
        {config.useMocks && (
          <p className="border-b border-border bg-surface px-4 py-2 text-center text-xs text-muted sm:px-6">{strings.app.demoMode}</p>
        )}
        <main id="main" tabIndex={-1} className="pb-28 outline-none lg:pb-16">
          <Suspense fallback={<PageFallback />}>
            <Outlet />
          </Suspense>
        </main>
      </div>

      {/* Phone bottom tab bar */}
      <nav
        aria-label={strings.nav.primary}
        className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-border bg-bg-elevated/90 backdrop-blur-xl lg:hidden"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {TABS.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors',
                    isActive ? 'text-accent-text' : 'text-muted hover:text-text',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon className={cn('size-5', isActive && 'stroke-[2.5]')} aria-hidden />
                    {label}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <PreviewPanel />
      <ScrollRestoration getKey={(location) => location.pathname + location.search} />
    </div>
  )
}

function SideLink({ to, label, icon: Icon, end }: { to: string; label: string; icon: typeof Home; end?: boolean }) {
  return (
    <NavLink
      to={to}
      end={end}
      title={label}
      className={({ isActive }) =>
        cn(
          'group flex h-11 items-center justify-center gap-3 rounded-xl px-3 text-[15px] font-medium transition-colors xl:justify-start',
          isActive ? 'bg-accent/15 text-accent-text' : 'text-muted hover:bg-surface-2 hover:text-text',
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon className={cn('size-5 shrink-0', isActive && 'stroke-[2.5]')} aria-hidden />
          <span className="sr-only xl:not-sr-only">{label}</span>
        </>
      )}
    </NavLink>
  )
}
