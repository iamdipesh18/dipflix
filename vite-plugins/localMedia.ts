import { createReadStream, promises as fs } from 'node:fs'
import path from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Connect, Plugin } from 'vite'

/**
 * Serves your own video files to Dipflix during local development
 * (`npm run dev` / `npm run preview`). Set MEDIA_DIR in .env.local to a folder
 * of videos; Dipflix lists them at /__media/index.json and streams them with
 * byte-range support (seeking) at /__media/file/<path>.
 *
 * Only files inside MEDIA_DIR are reachable, and only the dev/preview server
 * exposes them; production builds contain nothing from this folder.
 */

const VIDEO_EXT = new Set(['.mp4', '.m4v', '.webm', '.mkv', '.mov', '.ogv'])
const SUB_EXT = new Set(['.vtt', '.srt'])
const MIME: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.mov': 'video/mp4',
  '.webm': 'video/webm',
  // Chromium plays H.264/AAC Matroska when it is served as WebM.
  '.mkv': 'video/webm',
  '.ogv': 'video/ogg',
  '.vtt': 'text/vtt; charset=utf-8',
  '.srt': 'text/vtt; charset=utf-8',
}

export interface MediaFile {
  path: string
  name: string
  size: number
  subtitles: { path: string; lang: string }[]
}

async function walk(root: string, dir = '', out: string[] = [], depth = 0): Promise<string[]> {
  if (depth > 6) return out
  let entries: import('node:fs').Dirent[]
  try {
    entries = await fs.readdir(path.join(root, dir), { withFileTypes: true })
  } catch {
    return out
  }
  for (const e of entries) {
    if (e.name.startsWith('.')) continue
    const rel = path.posix.join(dir, e.name)
    if (e.isDirectory()) await walk(root, rel, out, depth + 1)
    else out.push(rel)
  }
  return out
}

/** "Movie.en.srt" next to "Movie.mp4" -> { lang: "en" }. */
function subtitleLang(videoBase: string, subFile: string): string | null {
  const base = subFile.slice(0, subFile.length - path.extname(subFile).length)
  if (base === videoBase) return 'und'
  if (base.startsWith(videoBase + '.')) return base.slice(videoBase.length + 1).toLowerCase() || 'und'
  return null
}

async function buildIndex(root: string): Promise<MediaFile[]> {
  const files = await walk(root)
  const subs = files.filter((f) => SUB_EXT.has(path.extname(f).toLowerCase()))
  const videos = files.filter((f) => VIDEO_EXT.has(path.extname(f).toLowerCase()))
  const out: MediaFile[] = []
  for (const v of videos) {
    const stat = await fs.stat(path.join(root, v)).catch(() => null)
    if (!stat || stat.size < 1024 * 1024) continue // skip samples and junk
    const base = v.slice(0, v.length - path.extname(v).length)
    out.push({
      path: v,
      name: path.posix.basename(v),
      size: stat.size,
      subtitles: subs
        .map((s) => ({ path: s, lang: subtitleLang(base, s) }))
        .filter((s): s is { path: string; lang: string } => s.lang != null),
    })
  }
  return out.sort((a, b) => a.path.localeCompare(b.path))
}

function srtToVtt(srt: string) {
  const body = srt.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  return 'WEBVTT\n\n' + body.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2')
}

function resolveInside(root: string, rel: string): string | null {
  const full = path.resolve(root, rel)
  const rootFull = path.resolve(root)
  return full === rootFull || full.startsWith(rootFull + path.sep) ? full : null
}

async function serveFile(req: IncomingMessage, res: ServerResponse, root: string, rel: string) {
  const full = resolveInside(root, rel)
  const ext = path.extname(rel).toLowerCase()
  if (!full || !(VIDEO_EXT.has(ext) || SUB_EXT.has(ext))) {
    res.statusCode = 404
    return res.end()
  }
  const stat = await fs.stat(full).catch(() => null)
  if (!stat?.isFile()) {
    res.statusCode = 404
    return res.end()
  }
  res.setHeader('Content-Type', MIME[ext] ?? 'application/octet-stream')
  res.setHeader('Cache-Control', 'no-cache')

  if (ext === '.srt') return res.end(srtToVtt(await fs.readFile(full, 'utf8')))

  res.setHeader('Accept-Ranges', 'bytes')
  const range = req.headers.range?.match(/bytes=(\d*)-(\d*)/)
  if (!range) {
    res.setHeader('Content-Length', stat.size)
    if (req.method === 'HEAD') return res.end()
    return createReadStream(full).pipe(res)
  }
  let start = range[1] ? Number(range[1]) : NaN
  let end = range[2] ? Number(range[2]) : stat.size - 1
  if (Number.isNaN(start)) {
    // "bytes=-500": the last 500 bytes
    start = Math.max(0, stat.size - end)
    end = stat.size - 1
  }
  end = Math.min(end, stat.size - 1)
  if (start > end || start >= stat.size) {
    res.statusCode = 416
    res.setHeader('Content-Range', `bytes */${stat.size}`)
    return res.end()
  }
  res.statusCode = 206
  res.setHeader('Content-Range', `bytes ${start}-${end}/${stat.size}`)
  res.setHeader('Content-Length', end - start + 1)
  if (req.method === 'HEAD') return res.end()
  createReadStream(full, { start, end }).pipe(res)
}

export function localMedia(mediaDir: string | undefined): Plugin {
  const root = mediaDir ? path.resolve(mediaDir) : null
  let cache: { at: number; files: MediaFile[] } | null = null

  const middleware: Connect.NextHandleFunction = async (req, res, next) => {
    const url = req.url ?? ''
    if (!url.startsWith('/__media/')) return next()
    try {
      if (url.startsWith('/__media/index.json')) {
        res.setHeader('Content-Type', 'application/json')
        if (!root) return res.end(JSON.stringify({ enabled: false, files: [] }))
        const fresh = url.includes('refresh=1')
        if (fresh || !cache || Date.now() - cache.at > 30_000) {
          cache = { at: Date.now(), files: await buildIndex(root) }
        }
        return res.end(JSON.stringify({ enabled: true, root: path.basename(root), files: cache.files }))
      }
      if (url.startsWith('/__media/file/') && root) {
        const rel = decodeURIComponent(url.slice('/__media/file/'.length).split('?')[0]!)
        return await serveFile(req, res, root, rel)
      }
      res.statusCode = 404
      res.end()
    } catch (err) {
      console.error('[local-media]', err)
      if (!res.headersSent) res.statusCode = 500
      res.end()
    }
  }

  return {
    name: 'dipflix-local-media',
    configureServer(server) {
      server.middlewares.use(middleware)
      if (root) server.config.logger.info(`  ➜  Media folder: ${root}`)
      if (root && server.config.server.host) {
        server.config.logger.warn('  ⚠  The dev server is reachable from your network (--host), so your media folder is too.')
      }
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}
