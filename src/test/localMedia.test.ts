// @vitest-environment node
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { localMedia } from '../../vite-plugins/localMedia'

/** Runs the media middleware on a real HTTP server over a real temp folder. */
let dir: string
let server: Server
let base: string
const SIZE = 2 * 1024 * 1024

beforeAll(async () => {
  dir = mkdtempSync(path.join(tmpdir(), 'dipflix-media-'))
  mkdirSync(path.join(dir, 'Movies', 'Amélie (2001)'), { recursive: true })
  const bytes = Buffer.alloc(SIZE)
  for (let i = 0; i < SIZE; i++) bytes[i] = i % 251
  writeFileSync(path.join(dir, 'Movies', 'Amélie (2001)', 'Amélie 2001.mp4'), bytes)
  writeFileSync(path.join(dir, 'Movies', 'Amélie (2001)', 'Amélie 2001.en.srt'), '1\r\n00:00:01,000 --> 00:00:02,500\r\nBonjour\r\n')
  writeFileSync(path.join(dir, 'tiny.mp4'), 'too small to be a film')
  writeFileSync(path.join(tmpdir(), 'dipflix-secret.mp4'), Buffer.alloc(SIZE))

  const plugin = localMedia(dir)
  const middlewares: ((req: never, res: never, next: () => void) => void)[] = []
  // Minimal stand-in for Vite's dev server: only `middlewares.use` and the logger are used.
  ;(plugin.configureServer as (s: unknown) => void)({
    middlewares: { use: (fn: never) => middlewares.push(fn) },
    config: { logger: { info() {}, warn() {} }, server: {} },
  })
  server = createServer((req, res) => middlewares[0]!(req as never, res as never, () => res.writeHead(404).end()))
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(() => {
  server?.close()
  rmSync(dir, { recursive: true, force: true })
})

const fileUrl = (rel: string) => `${base}/__media/file/${rel.split('/').map(encodeURIComponent).join('/')}`

describe('local media server', () => {
  it('indexes videos (skipping tiny files) with their subtitles, including Unicode and spaces', async () => {
    const res = await fetch(`${base}/__media/index.json`)
    const body = await res.json()
    expect(body.enabled).toBe(true)
    expect(body.files).toHaveLength(1)
    expect(body.files[0].path).toBe('Movies/Amélie (2001)/Amélie 2001.mp4')
    expect(body.files[0].subtitles).toEqual([{ path: 'Movies/Amélie (2001)/Amélie 2001.en.srt', lang: 'en' }])
  })

  it('serves byte ranges so the player can seek', async () => {
    const res = await fetch(fileUrl('Movies/Amélie (2001)/Amélie 2001.mp4'), { headers: { range: 'bytes=1000-1009' } })
    expect(res.status).toBe(206)
    expect(res.headers.get('content-range')).toBe(`bytes 1000-1009/${SIZE}`)
    expect(res.headers.get('accept-ranges')).toBe('bytes')
    const got = new Uint8Array(await res.arrayBuffer())
    expect(Array.from(got)).toEqual(Array.from({ length: 10 }, (_, i) => (1000 + i) % 251))
  })

  it('handles suffix and out-of-range requests', async () => {
    const tail = await fetch(fileUrl('Movies/Amélie (2001)/Amélie 2001.mp4'), { headers: { range: 'bytes=-100' } })
    expect(tail.headers.get('content-range')).toBe(`bytes ${SIZE - 100}-${SIZE - 1}/${SIZE}`)
    const bad = await fetch(fileUrl('Movies/Amélie (2001)/Amélie 2001.mp4'), { headers: { range: `bytes=${SIZE + 5}-` } })
    expect(bad.status).toBe(416)
  })

  it('converts SRT subtitles to WebVTT', async () => {
    const res = await fetch(fileUrl('Movies/Amélie (2001)/Amélie 2001.en.srt'))
    expect(res.headers.get('content-type')).toContain('text/vtt')
    expect(await res.text()).toBe('WEBVTT\n\n1\n00:00:01.000 --> 00:00:02.500\nBonjour\n')
  })

  it('never serves anything outside the media folder', async () => {
    for (const attempt of ['..%2Fdipflix-secret.mp4', '..%2F..%2Fdipflix-secret.mp4', '%2E%2E/dipflix-secret.mp4']) {
      const res = await fetch(`${base}/__media/file/${attempt}`)
      expect(res.status, attempt).toBe(404)
    }
    expect((await fetch(fileUrl('Movies/notes.txt'))).status).toBe(404)
  })
})
