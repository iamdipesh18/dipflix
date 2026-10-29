# Dipflix

A streaming-style web app built on [TMDB](https://www.themoviedb.org/) data: browse films and series,
watch trailers, play titles from your own sources, and keep profiles, My List and Continue Watching
in the browser. Frontend only: Vite, React 18, TypeScript, TanStack Query, Tailwind CSS v4, Radix UI.

## Quick start

```bash
npm install
cp .env.example .env.local   # then add your TMDB key
npm run dev                  # http://localhost:5173
```

Without a TMDB key the app runs in **demo mode** on built-in sample data (served by MSW), so it
works out of the box. Get a free key at <https://www.themoviedb.org/settings/api>.

## Environment variables

| File           | Committed | Purpose                                                   |
| -------------- | --------- | --------------------------------------------------------- |
| `.env.example` | yes       | Template listing every variable. Copy it to `.env.local`. |
| `.env.local`   | **no**    | Your real values (TMDB key). Git-ignored.                 |
| `.env.mocks`   | yes       | Used by `npm run dev:mocks` to force demo data.           |

| Variable                   | Required | Notes                                                               |
| -------------------------- | -------- | ------------------------------------------------------------------- |
| `VITE_TMDB_API_KEY`        | yes\*    | TMDB v3 key. Empty = demo mode.                                     |
| `VITE_TMDB_BASE_URL`       | no       | Defaults to `https://api.themoviedb.org/3`.                         |
| `VITE_TMDB_IMAGE_BASE`     | no       | Defaults to `https://image.tmdb.org/t/p`.                           |
| `VITE_APP_NAME`            | no       | Display name, defaults to `Dipflix`.                                |
| `VITE_USE_MOCKS`           | no       | `true` forces demo data.                                            |
| `VITE_ENABLE_HOSTED_VIDEO` | no       | `false` turns off the hosted-video provider.                        |
| `VITE_ENABLE_MULTIEMBED`   | no       | Local experiments only: honoured by `npm run dev`, never in builds. |
| `MEDIA_DIR`                | no       | Folder of your own videos, served by the local dev server only.     |

Anything prefixed `VITE_` is compiled into the browser bundle, so treat it as public. A TMDB key is
designed for client use; put it behind a proxy before any commercial launch.

## Scripts

| Script              | What it does                                                        |
| ------------------- | ------------------------------------------------------------------- |
| `npm run dev`       | Dev server                                                          |
| `npm run dev:mocks` | Dev server with demo data                                           |
| `npm run build`     | Type-check and production build to `dist/`                          |
| `npm run preview`   | Serve the production build                                          |
| `npm run lint`      | ESLint                                                              |
| `npm run typecheck` | TypeScript                                                          |
| `npm test`          | Unit and component tests (Vitest)                                   |
| `npm run e2e`       | Browser tests (Playwright), run `npx playwright install` once first |

## Project structure

```
src/
  app/          router, shell layout, error and loading pages
  components/   shared UI (PosterCard, Row, dialogs…) and base components in ui/
  features/     one folder per area: home, browse, search, detail, player, library, profiles, settings
  data/         tmdb/ (API client, schemas, hooks), playback/ (sources), repos/ + user/ (local data)
  lib/          helpers: storage, toast, strings (all UI text), formatting
  styles/       design tokens and global CSS
e2e/            Playwright specs
vite-plugins/   local media server and robots/sitemap generation
```

## Deploying to Vercel

1. Import this repository in Vercel. The framework (Vite), build command and output directory are
   read from `vercel.json`.
2. In **Project → Settings → Environment Variables**, add `VITE_TMDB_API_KEY` (and any optional
   variables above) for Production and Preview.
3. Deploy. `vercel.json` already handles client-side routing, caching and security headers.

CI (`.github/workflows/ci.yml`) runs lint, type-check, unit tests and a build on every push to
`main`, plus the browser tests on pull requests. Add `VITE_TMDB_API_KEY` as a repository secret for
the build step.
