import { describe, it, expect } from 'vitest'
import { nextPlanned } from './history.js'

// Tue 2026-12-29. Plan: Mon / Wed / Fri.
const S = (extra = {}) => ({ routines: [{ id: 'a', name: 'A', ex: [] }, { id: 'b', name: 'B', ex: [] }], week: { 1: 'a', 3: 'b', 5: 'a' }, dayPlan: {}, ...extra })

describe('nextPlanned', () => {
  it('finds tomorrow when it is a training day', () => {
    expect(nextPlanned(S(), '2026-12-29')).toMatchObject({ iso: '2026-12-30', days: 1, routine: { id: 'b' } })
  })
  it('skips rest days and counts how far ahead it is', () => {
    expect(nextPlanned(S(), '2026-12-30')).toMatchObject({ iso: '2027-01-01', days: 2, routine: { id: 'a' } })
  })
  it('honours per-day overrides (moved to rest, or a different routine)', () => {
    expect(nextPlanned(S({ dayPlan: { '2026-12-30': 'rest' } }), '2026-12-29')).toMatchObject({ iso: '2027-01-01', days: 3 })
    expect(nextPlanned(S({ dayPlan: { '2026-12-30': 'a' } }), '2026-12-29').routine.id).toBe('a')
  })
  it('is null without a plan', () => {
    expect(nextPlanned(S({ week: {} }), '2026-12-29')).toBeNull()
  })
})
