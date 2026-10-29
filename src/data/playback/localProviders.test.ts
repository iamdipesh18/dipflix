import { describe, expect, it } from 'vitest'
import { linkLabel } from './localProviders'

describe('linkLabel', () => {
  it('decodes an encoded file name', () => {
    expect(linkLabel('http://nas/videos/My%20Film.mp4')).toBe('My Film.mp4')
  })

  it('keeps a name with a literal % instead of throwing', () => {
    expect(linkLabel('http://nas/50%off.mp4')).toBe('50%off.mp4')
  })

  it('falls back to the host when the path has no file name', () => {
    expect(linkLabel('http://nas:8096/')).toBe('nas:8096')
  })
})
