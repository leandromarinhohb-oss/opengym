// "Minha rotina" — the daily quick logs on Home: water, meals, supplements and sleep.
// One record per calendar day in S.daily[iso]; a new day simply has no record yet, so every
// counter starts from zero on its own. Mutators take the immer draft `s` (use inside update()).
export const GOAL_DEF = { water: 3000, meals: 5, sleep: 480, supps: ['Creatina', 'Whey protein'] }
export const WATER_STEP = 250

export const goalsOf = S => ({ ...GOAL_DEF, ...(S.dailyGoals || {}) })
export const dayOf = (S, iso) => {
  const d = (S.daily || {})[iso] || {}
  return { water: d.water || 0, meals: d.meals || 0, supps: d.supps || {}, sleep: d.sleep || 0 }
}
const rec = (s, iso) => {
  s.daily = s.daily || {}
  return (s.daily[iso] = s.daily[iso] || {})
}
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

export function addWater(s, iso, ml) { const r = rec(s, iso); r.water = clamp((r.water || 0) + ml, 0, 20000) }
export function addMeal(s, iso, n = 1) { const r = rec(s, iso); r.meals = clamp((r.meals || 0) + n, 0, 20) }
export function setSleep(s, iso, min) { const r = rec(s, iso); r.sleep = clamp(Math.round(min), 0, 24 * 60) }
export function toggleSupp(s, iso, name) {
  const r = rec(s, iso); r.supps = { ...(r.supps || {}) }
  if (r.supps[name]) delete r.supps[name]; else r.supps[name] = true
}
export function setGoal(s, key, value) { s.dailyGoals = { ...GOAL_DEF, ...(s.dailyGoals || {}), [key]: value } }
export function addSuppName(s, name) {
  const n = name.trim().slice(0, 40); if (!n) return false
  const g = { ...GOAL_DEF, ...(s.dailyGoals || {}) }
  if (g.supps.some(x => x.toLowerCase() === n.toLowerCase())) return false
  s.dailyGoals = { ...g, supps: [...g.supps, n] }; return true
}
export function removeSuppName(s, name) {
  const g = { ...GOAL_DEF, ...(s.dailyGoals || {}) }
  s.dailyGoals = { ...g, supps: g.supps.filter(x => x !== name) }
}

/** Progress 0…1 of each indicator against its goal (supplements: taken of the list). */
export function progress(S, iso) {
  const g = goalsOf(S), d = dayOf(S, iso)
  const taken = g.supps.filter(n => d.supps[n]).length
  return {
    water: g.water ? Math.min(1, d.water / g.water) : 0,
    meals: g.meals ? Math.min(1, d.meals / g.meals) : 0,
    supps: g.supps.length ? taken / g.supps.length : 0,
    sleep: g.sleep ? Math.min(1, d.sleep / g.sleep) : 0,
    taken,
  }
}

/** "7h 30min", "45min", "8h". */
export function fmtSleep(min) {
  const h = Math.floor(min / 60), m = Math.round(min % 60)
  return h && m ? `${h}h ${m}min` : h ? `${h}h` : `${m}min`
}
