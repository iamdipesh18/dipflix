import { describe, expect, it } from 'vitest'
import { episodeLabel, formatClock, formatRating, formatRelative, formatRemaining, formatRuntime, initials, yearOf } from './format'

describe('format', () => {
  it('formats runtimes', () => {
    expect(formatRuntime(0)).toBe('')
    expect(formatRuntime(null)).toBe('')
    expect(formatRuntime(45)).toBe('45m')
    expect(formatRuntime(60)).toBe('1h')
    expect(formatRuntime(148)).toBe('2h 28m')
  })

  it('formats clock times', () => {
    expect(formatClock(0)).toBe('0:00')
    expect(formatClock(65)).toBe('1:05')
    expect(formatClock(3725)).toBe('1:02:05')
    expect(formatClock(NaN)).toBe('0:00')
    expect(formatClock(-3)).toBe('0:00')
  })

  it('extracts years safely', () => {
    expect(yearOf('2010-07-16')).toBe('2010')
    expect(yearOf('')).toBe('')
    expect(yearOf(undefined)).toBe('')
    expect(yearOf('soon')).toBe('')
  })

  it('formats ratings and remaining time', () => {
    expect(formatRating(8.444)).toBe('8.4')
    expect(formatRating(0)).toBe('')
    expect(formatRemaining(0, 600)).toBe('10m left')
    expect(formatRemaining(590, 600)).toBe('Almost done')
    expect(formatRemaining(0, 7200)).toBe('2h left')
  })

  it('formats relative times, labels and initials', () => {
    const now = 1_000_000_000
    expect(formatRelative(now - 10_000, now)).toBe('just now')
    expect(formatRelative(now - 5 * 60_000, now)).toBe('5m ago')
    expect(formatRelative(now - 3 * 3_600_000, now)).toBe('3h ago')
    expect(episodeLabel(2, 3)).toBe('S2 · E3')
    expect(initials('dipesh dhungana')).toBe('DD')
    expect(initials('  ')).toBe('?')
  })
})
