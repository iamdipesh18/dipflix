// Downloads the subtitle files that ship with our library films on the Internet Archive,
// converts SubRip (.srt) to WebVTT and writes them to public/subtitles/.
// Run with: npm run subtitles
import { mkdir, writeFile } from 'node:fs/promises'

const SOURCES = [
  ['night-of-the-living-dead.en.vtt', 'NightOfTheLivingDead1968-Restored', 'Notld1968Restoration-desktop.asr.srt'],
  ['plan-9.en.vtt', 'plan-9-from-outer-space', 'plan-9-from-outer-space.asr.srt'],
  ['little-shop-of-horrors.en.vtt', 'TheLittleShopOfHorrors1960', 'The-Little-Shop-of-Horrors.asr.srt'],
]

export function srtToVtt(srt) {
  const body = srt
    .replace(/^﻿/, '')
    .replace(/\r\n?/g, '\n')
    .replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2')
    .trim()
  return `WEBVTT\n\n${body}\n`
}

await mkdir('public/subtitles', { recursive: true })
for (const [out, id, file] of SOURCES) {
  const url = `https://archive.org/download/${id}/${encodeURIComponent(file)}`
  const res = await fetch(url)
  if (!res.ok) {
    console.warn(`skip ${out}: HTTP ${res.status}`)
    continue
  }
  await writeFile(`public/subtitles/${out}`, srtToVtt(await res.text()))
  console.log(`wrote public/subtitles/${out}`)
}
