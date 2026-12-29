import { describe, it, expect } from 'vitest'
import { attendance, buckets, series, weekdayCounts, summary, regionLoad, topLoads, windowStart, minutesOf, plannedPerWeek, change } from './dashboard.js'
import { EXDB } from './exercises.js'

const CHEST = EXDB.find(e => e.tg === 'pectorals').id
const QUADS = EXDB.find(e => e.tg === 'quads').id
const CARDIO = EXDB.find(e => e.bp === 'cardio').id

// Mon 2026-12-07 … Sun 2026-12-13, then the next week. Plan: Mon / Wed / Fri.
const R = { id: 'r1', name: 'A', ex: [] }
const set = (w, r = 8, done = true) => ({ w, r, done })
const wo = (d, entries, mins = 50) => {
  const start = new Date(d + 'T18:00:00').getTime()
  return { id: d, d, start, end: start + mins * 60000, entries, prs: [] }
}
const base = (workouts, extra = {}) => ({ routines: [R], week: { 1: 'r1', 3: 'r1', 5: 'r1' }, dayPlan: {}, workouts, ...extra })

describe('attendance', () => {
  it('counts planned days that are over, trained days off-plan as extra, and ignores days before the first workout', () => {
    const S = base([
      wo('2026-12-07', [{ id: CHEST, sets: [set(60)] }]),   // Mon, planned
      wo('2026-12-09', [{ id: CHEST, sets: [set(62)] }]),   // Wed, planned
      wo('2026-12-12', [{ id: QUADS, sets: [set(100)] }]),  // Sat, extra
    ])
    // Window opens on Dec 1 but the first workout is Dec 7. Today is Mon Dec 14, not trained yet.
    const a = attendance(S, '2026-12-01', '2026-12-14')
    expect(a.planned).toBe(3)        // Mon 7, Wed 9, Fri 11 — today (Mon 14) is not over yet
    expect(a.attended).toBe(2)
    expect(a.extra).toBe(1)
    expect(a.rate).toBeCloseTo(2 / 3)
  })
  it('counts today once it has been trained, and honours a per-day rest override', () => {
    const S = base([wo('2026-12-07', []), wo('2026-12-14', [])], { dayPlan: { '2026-12-09': 'rest' } })
    const a = attendance(S, '2026-12-07', '2026-12-14')
    expect(a.planned).toBe(3)        // Mon 7, Fri 11, Mon 14 (Wed 9 was moved to rest)
    expect(a.attended).toBe(2)
  })
  it('has no rate without a plan or without workouts', () => {
    expect(attendance(base([]), '2026-12-01', '2026-12-14').rate).toBeNull()
    expect(attendance(base([wo('2026-12-07', [])], { week: {} }), '2026-12-01', '2026-12-14').rate).toBeNull()
  })
})

describe('buckets and series', () => {
  it('uses Monday-based weeks up to 90 days and months beyond', () => {
    const w = buckets(30, '2026-11-15', '2026-12-14')
    expect(w[0]).toMatchObject({ kind: 'week', from: '2026-11-09', to: '2026-11-15' })
    expect(w[w.length - 1].from).toBe('2026-12-14')
    const m = buckets(365, '2026-01-01', '2026-12-14')
    expect(m.length).toBe(12)
    expect(m[1]).toMatchObject({ kind: 'month', from: '2026-02-01', to: '2026-02-28' })
  })
  it('totals workouts, volume and minutes per bucket', () => {
    const S = base([wo('2026-12-07', [{ id: CHEST, sets: [set(50, 10), set(50, 10, false)] }], 40), wo('2026-12-09', [], 60)])
    const s = series(S, buckets(30, '2026-11-15', '2026-12-14'))
    const wk = s.find(b => b.from === '2026-12-07')
    expect(wk).toMatchObject({ workouts: 2, volume: 500, minutes: 100 })
  })
})

describe('summary, weekdays, durations', () => {
  it('sums the headline numbers and skips unknown durations', () => {
    const ws = [wo('2026-12-07', [{ id: CHEST, sets: [set(50, 10), set(50, 10)] }], 30), { ...wo('2026-12-08', []), end: null, prs: ['x'] }]
    const s = summary(ws)
    expect(s).toMatchObject({ workouts: 2, volume: 1000, sets: 2, prs: 1, minutes: 30, avgMinutes: 30 })
    expect(minutesOf({ start: 0, end: 10 * 3600000 })).toBe(0)
    expect(weekdayCounts(ws)).toEqual([1, 1, 0, 0, 0, 0, 0])
  })
  it('knows the window start, the plan size and the change against a previous period', () => {
    const S = base([wo('2026-12-07', []), wo('2026-11-02', [])])
    expect(windowStart(S, 30, '2026-12-14')).toBe('2026-11-15')
    expect(windowStart(S, 0, '2026-12-14')).toBe('2026-11-02')
    expect(plannedPerWeek(S)).toBe(3)
    expect(change(12, 10)).toBeCloseTo(0.2)
    expect(change(5, 0)).toBeNull()
  })
})

describe('regions and loads', () => {
  it('splits sets by region with shares that add up to 1', () => {
    const rows = regionLoad([wo('2026-12-07', [{ id: CHEST, sets: [set(50), set(50), set(50)] }, { id: QUADS, sets: [set(90)] }])])
    expect(rows[0].key).toBe('chest')
    expect(rows.reduce((s, r) => s + r.share, 0)).toBeCloseTo(1)
  })
  it('reports best load and first-to-last change, most-trained first, without cardio', () => {
    const rows = topLoads([
      wo('2026-12-07', [{ id: CHEST, sets: [set(60), set(65)] }, { id: CARDIO, sets: [{ done: true, min: 20, speed: 10 }] }]),
      wo('2026-12-09', [{ id: CHEST, sets: [set(70)] }, { id: QUADS, sets: [set(100)] }]),
    ])
    expect(rows.map(r => r.id)).toEqual([CHEST, QUADS])
    expect(rows[0]).toMatchObject({ sessions: 2, best: 70, delta: 5 })
    expect(rows[1].delta).toBeNull()
  })
})
