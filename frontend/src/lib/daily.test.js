import { describe, it, expect } from 'vitest'
import { dayOf, goalsOf, addWater, addMeal, setSleep, toggleSupp, setGoal, addSuppName, removeSuppName, progress, fmtSleep } from './daily.js'

const D = '2026-12-29'
// same shape as the store's update(): mutate a deep copy
const run = (S, fn) => { const s = structuredClone(S); fn(s); return s }

describe('daily routine logs', () => {
  it('starts every day at zero with default goals', () => {
    expect(dayOf({}, D)).toEqual({ water: 0, meals: 0, supps: {}, sleep: 0 })
    expect(goalsOf({}).water).toBe(3000)
  })
  it('adds water and meals, never below zero', () => {
    let S = run({}, s => { addWater(s, D, 250); addWater(s, D, 500); addMeal(s, D); addMeal(s, D) })
    expect(dayOf(S, D)).toMatchObject({ water: 750, meals: 2 })
    S = run(S, s => { addWater(s, D, -1000); addMeal(s, D, -5) })
    expect(dayOf(S, D)).toMatchObject({ water: 0, meals: 0 })
    expect(dayOf(S, '2026-12-30').water).toBe(0)      // the next day is fresh
  })
  it('toggles supplements and reports progress against the list', () => {
    let S = run({}, s => { toggleSupp(s, D, 'Creatina') })
    expect(progress(S, D)).toMatchObject({ taken: 1, supps: 0.5 })
    S = run(S, s => { toggleSupp(s, D, 'Creatina') })
    expect(progress(S, D).taken).toBe(0)
  })
  it('manages the supplement list without duplicates', () => {
    let S = run({}, s => { addSuppName(s, ' Ômega 3 '); addSuppName(s, 'creatina') })
    expect(goalsOf(S).supps).toEqual(['Creatina', 'Whey protein', 'Ômega 3'])
    S = run(S, s => { removeSuppName(s, 'Whey protein') })
    expect(goalsOf(S).supps).toEqual(['Creatina', 'Ômega 3'])
  })
  it('records sleep, caps progress at the goal and formats durations', () => {
    const S = run({}, s => { setSleep(s, D, 450); setGoal(s, 'sleep', 420) })
    expect(progress(S, D).sleep).toBe(1)
    expect(fmtSleep(450)).toBe('7h 30min'); expect(fmtSleep(480)).toBe('8h'); expect(fmtSleep(45)).toBe('45min')
  })
})
