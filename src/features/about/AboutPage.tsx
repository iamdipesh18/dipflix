import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink, Scale, ShieldCheck, UserRound } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { config } from '@/config'
import libraryJson from '@/data/content/library.json'
import type { LibraryEntry } from '@/data/playback/types'
import { usePageMeta } from '@/lib/hooks'
import { strings } from '@/lib/strings'

const films = (libraryJson.items as LibraryEntry[]).filter(
  (e, i, all) => all.findIndex((x) => x.title === e.title) === i,
)

export default function AboutPage() {
  usePageMeta(strings.about.title)
  const [logoOk, setLogoOk] = useState(true)

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:py-12">
      <Logo className="mb-6 text-4xl" />
      <h1 className="mb-4 font-display text-3xl font-bold sm:text-4xl">{strings.about.title}</h1>
      <p className="text-lg leading-relaxed">
        {config.appName} is a streaming-style site for discovering films and series. The catalog, posters, cast and
        trailers come from TMDB. A small library of films plays in full, and only when we have the right to stream it.
      </p>

      <Section icon={<ShieldCheck className="size-5" aria-hidden />} title="Content policy">
        <p>
          {config.appName} plays only video its owner allows us to stream: open movies released under Creative Commons,
          films in the public domain, and content we produce or license. We never embed unofficial streaming sources.
        </p>
        <p>
          For everything else you will see the trailer and links to the services that carry the title in your region
          (provided by JustWatch via TMDB). Public-domain status is assessed for the United States; check your local law.
        </p>
      </Section>

      <Section icon={<Scale className="size-5" aria-hidden />} title="TMDB attribution">
        <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-surface p-4">
          {logoOk && (
            <img src="/tmdb-logo.svg" alt="The Movie Database (TMDB)" width={160} height={32} className="h-8 w-auto" onError={() => setLogoOk(false)} />
          )}
          <p className="font-medium">This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
        </div>
        <p>
          Film and series metadata, images and watch-provider data are provided by{' '}
          <a href="https://www.themoviedb.org/" target="_blank" rel="noreferrer" className="font-semibold text-link hover:underline">
            The Movie Database <ExternalLink className="inline size-3.5" aria-hidden />
          </a>
          .
        </p>
      </Section>

      <Section icon={<UserRound className="size-5" aria-hidden />} title="Profiles and your data">
        <p>
          Profiles, My List, ratings and watch history are stored only in this browser. Profiles have no password: they
          are a convenience, not a security feature. You can export, import or erase everything from{' '}
          <Link to="/settings" className="font-semibold text-link hover:underline">
            Settings
          </Link>
          .
        </p>
      </Section>

      <section aria-labelledby="credits" className="mt-12">
        <h2 id="credits" className="mb-4 font-display text-2xl font-semibold">
          Library credits
        </h2>
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
          {films.map((f) => (
            <li key={f.title} className="flex flex-col gap-1 p-4 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
              <div className="min-w-0">
                <p className="font-semibold">{f.title}</p>
                <p className="text-sm text-muted">{f.credit}</p>
              </div>
              <div className="shrink-0 text-sm sm:text-right">
                <a href={f.licenseUrl} target="_blank" rel="noreferrer" className="font-medium text-link hover:underline">
                  {f.license}
                </a>
                <p className="text-xs text-muted">
                  {f.sourceName} · checked {f.checkedAt}
                </p>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-muted">
          Subtitles marked “auto” are machine transcriptions published with the films on the Internet Archive.
        </p>
      </section>
    </div>
  )
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10" aria-label={title}>
      <h2 className="mb-3 flex items-center gap-2 font-display text-2xl font-semibold">
        <span className="flex size-9 items-center justify-center rounded-xl bg-accent/15 text-accent-text">{icon}</span>
        {title}
      </h2>
      <div className="flex flex-col gap-3 leading-relaxed text-text/90">{children}</div>
    </section>
  )
}
