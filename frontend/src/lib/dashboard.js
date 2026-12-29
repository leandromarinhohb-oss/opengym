// Training dashboard (Stats tab): the numbers behind the summary cards — attendance against
// the weekly plan, frequency and volume over time, where the sets went by body region, and
// how the main lifts' loads moved. Pure functions over the stored state so they can be tested
// without rendering; the view is components/Dashboard.jsx.
import { effectiveRoutineId, workoutVolume, setsDone, modeOf } from './history.js'
import { isoOf } from './format.js'
import { loadOfWorkouts } from './muscles.js'

const DAY = 86400000
const dateOf = iso => new Date(iso + 'T12:00:00')
const addDays = (iso, n) => { const d = dateOf(iso); d.setDate(d.getDate() + n); return isoOf(d) }
const mondayOf = iso => { const d = dateOf(iso); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return isoOf(d) }

// The body map's 18 muscles folded into six regions people actually plan around.
export const REGIONS = [
  ['chest', 'Chest', ['chest']],
  ['back', 'Back muscles', ['upper-back', 'trapezius', 'lower-back']],
  ['shoulders', 'Shoulders', ['deltoids']],
  ['arms', 'Arms', ['biceps', 'triceps', 'forearm']],
  ['core', 'Core', ['abs', 'obliques', 'serratus']],
  ['legs', 'Legs', ['gluteal', 'quadriceps', 'hamstring', 'adductors', 'hip-flexors', 'calves', 'tibialis']],
]

/** First day of the window: `range` days back including today, or the first workout for 0 ("all"). */
export function windowStart(S, range, today) {
  if (range > 0) return addDays(today, -(range - 1))
  const first = (S.workouts || []).reduce((m, w) => (!m || w.d < m ? w.d : m), null)
  return first || today
}

export const inWindow = (S, from, to) => (S.workouts || []).filter(w => w.d >= from && w.d <= to)

/** Minutes of a workout, or 0 when the clock is unknown (imported history) or implausible. */
export function minutesOf(w) {
  const ms = (w.end || 0) - (w.start || 0)
  return ms > 60000 && ms < 6 * 3600000 ? ms / 60000 : 0
}

/**
 * Attendance against the weekly plan. A planned day counts once it is over — today only
 * counts if it has already been trained. The plan in force today is applied to past days
 * (per-day overrides included), and days before the first logged workout are left out, so
 * a plan made last week doesn't turn last month into absences.
 */
export function attendance(S, from, today) {
  const ws = S.workouts || []
  if (!ws.length) return { planned: 0, attended: 0, extra: 0, rate: null }
  const first = ws.reduce((m, w) => (w.d < m ? w.d : m), ws[0].d)
  const start = from > first ? from : first
  const trained = new Set(ws.map(w => w.d))
  let planned = 0, attended = 0, extra = 0
  for (let d = start; d <= today; d = addDays(d, 1)) {
    const plan = !!effectiveRoutineId(S, d)
    const did = trained.has(d)
    if (plan && (d < today || did)) { planned++; if (did) attended++ }
    else if (!plan && did) extra++
  }
  return { planned, attended, extra, rate: planned ? attended / planned : null }
}

/** Planned training days in one week of the current plan. */
export const plannedPerWeek = S => Object.values(S.week || {}).filter(id => id && (S.routines || []).some(r => r.id === id)).length

/**
 * Time buckets for the bar charts: weeks (Monday-based) for windows up to 90 days, months
 * beyond that. At most `max` buckets, the most recent ones.
 */
export function buckets(range, from, today, max = 24) {
  const out = []
  if (range > 0 && range <= 90) {
    for (let m = mondayOf(from); m <= today; m = addDays(m, 7)) out.push({ kind: 'week', from: m, to: addDays(m, 6) })
  } else {
    const d = dateOf(from); d.setDate(1)
    while (isoOf(d) <= today) {
      const a = isoOf(d); d.setMonth(d.getMonth() + 1)
      const b = new Date(d.getTime() - DAY)
      out.push({ kind: 'month', from: a, to: isoOf(b), month: dateOf(a).getMonth() })
    }
  }
  return out.slice(-max)
}

/** Per-bucket totals: workouts, volume, minutes. */
export function series(S, bks) {
  const ws = S.workouts || []
  return bks.map(b => {
    const inB = ws.filter(w => w.d >= b.from && w.d <= b.to)
    return {
      ...b,
      workouts: inB.length,
      volume: inB.reduce((v, w) => v + (w.vol != null ? w.vol : workoutVolume(w)), 0),
      minutes: inB.reduce((m, w) => m + minutesOf(w), 0),
    }
  })
}

/** Workouts per weekday, Monday first. */
export function weekdayCounts(ws) {
  const c = [0, 0, 0, 0, 0, 0, 0]
  ws.forEach(w => { c[(dateOf(w.d).getDay() + 6) % 7]++ })
  return c
}

/** Headline numbers for a set of workouts. */
export function summary(ws) {
  const mins = ws.map(minutesOf).filter(m => m > 0)
  return {
    workouts: ws.length,
    volume: ws.reduce((v, w) => v + (w.vol != null ? w.vol : workoutVolume(w)), 0),
    sets: ws.reduce((n, w) => n + setsDone(w), 0),
    prs: ws.reduce((n, w) => n + (w.prs || []).length, 0),
    minutes: mins.reduce((a, b) => a + b, 0),
    avgMinutes: mins.length ? mins.reduce((a, b) => a + b, 0) / mins.length : 0,
  }
}

/** Sets per body region (effective sets, as on the muscle map) and each region's share. */
export function regionLoad(ws) {
  const load = loadOfWorkouts(ws)
  const rows = REGIONS.map(([key, label, ms]) => ({ key, label, sets: ms.reduce((s, m) => s + (load[m] || 0), 0) }))
  const total = rows.reduce((s, r) => s + r.sets, 0)
  return rows.map(r => ({ ...r, share: total ? r.sets / total : 0 })).sort((a, b) => b.sets - a.sets)
}

/**
 * Loaded exercises in the window: best weight, and the change from the first session to the
 * last one in it. Only weight-and-reps work counts (holds and cardio have no load to compare).
 * Most-trained first.
 */
export function topLoads(ws, limit = 6) {
  const by = {}
  ws.forEach(w => (w.entries || []).forEach(e => {
    if (modeOf({ ...(e.target || {}), id: e.id }) !== 'reps') return
    const done = (e.sets || []).filter(s => s.done)
    const mx = Math.max(0, ...done.map(s => s.w || 0))
    if (mx <= 0) return
    const r = by[e.id] || (by[e.id] = { id: e.id, sessions: 0, best: 0, first: null, last: null, firstD: null, lastD: null })
    r.sessions++
    r.best = Math.max(r.best, mx)
    if (r.firstD === null || w.d < r.firstD) { r.firstD = w.d; r.first = mx }
    if (r.lastD === null || w.d >= r.lastD) { r.lastD = w.d; r.last = mx }
  }))
  return Object.values(by)
    .map(r => ({ ...r, delta: r.sessions > 1 ? r.last - r.first : null }))
    .sort((a, b) => b.sessions - a.sessions || b.best - a.best)
    .slice(0, limit)
}

/** Relative change against the previous window of the same length, or null when there's nothing to compare. */
export const change = (cur, prev) => (prev > 0 ? (cur - prev) / prev : null)
