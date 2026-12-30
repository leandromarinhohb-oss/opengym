// "Minha rotina" — the daily quick-log panel on Home: hydration, meals, supplements, sleep.
// Each tile shows today's value against its goal; its "+ Log" link records in one tap
// (water +250 ml, meals +1, the one supplement still missing), and tapping the tile opens a
// sheet to adjust, undo and change the goal. Data and arithmetic: lib/daily.js.
import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t, dateLocale } from '../lib/i18n.js'
import { todayISO } from '../lib/format.js'
import {
  dayOf, goalsOf, progress, addWater, addMeal, setSleep, toggleSupp, setGoal,
  addSuppName, removeSuppName, fmtSleep, WATER_STEP
} from '../lib/daily.js'
import Icon from './Icon.jsx'
import { Button, Stepper } from './ui.jsx'

const ui = () => useUI.getState()
const upd = fn => useStore.getState().update(fn)
const fmtWater = ml => (ml >= 1000 ? (ml / 1000).toLocaleString(dateLocale(), { maximumFractionDigits: 2 }) + ' L' : ml + ' ml')
const TINT = { water: 'var(--teal)', meals: 'var(--orange)', supps: 'var(--pink)', sleep: 'var(--purple)' }

function Tile({ tint, icon, title, value, sub, corner, frac, action, onAction, onOpen }) {
  return <div className="myr-tile" style={{ '--tint': tint }}>
    <button className="myr-open" onClick={onOpen} aria-label={title + ': ' + value + ', ' + sub}>
      <span className="myr-top">
        <span className="myr-ic"><Icon name={icon} /></span>
        {corner != null && <span className="myr-corner">{corner}</span>}
      </span>
      <span className="myr-ttl">{title}</span>
      <span className="myr-val">{value}</span>
      <span className="myr-sub">{sub}</span>
      <span className="myr-bar" role="progressbar" aria-valuenow={Math.round(frac * 100)} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: Math.round(frac * 100) + '%' }} />
      </span>
    </button>
    <button className="myr-act" onClick={onAction}><Icon name="plus" />{action}</button>
  </div>
}

export default function MyRoutine() {
  const S = useStore(s => s.S)
  const iso = todayISO()
  const g = goalsOf(S), d = dayOf(S, iso), p = progress(S, iso)

  const quickWater = () => {
    upd(s => addWater(s, iso, WATER_STEP))
    ui().toast(t('+{0} ml · {1} today', WATER_STEP, fmtWater(d.water + WATER_STEP)))
  }
  const quickMeal = () => {
    upd(s => addMeal(s, iso))
    ui().toast(t('Meal logged · {0} today', d.meals + 1))
  }
  const quickSupp = () => {
    const left = g.supps.filter(n => !d.supps[n])
    if (left.length === 1) { upd(s => toggleSupp(s, iso, left[0])); ui().toast(t('{0} taken', left[0])) }
    else suppSheet()
  }

  return <div className="card myr">
    <div className="row between" style={{ marginBottom: 16 }}>
      <h2 style={{ margin: 0 }}>{t('My routine')}</h2>
      <span className="tag acc">{t('Today')}</span>
    </div>
    <div className="myr-grid">
      <Tile tint={TINT.water} icon="drop" title={t('Hydration')} value={fmtWater(d.water)}
        sub={t('Goal: {0}', fmtWater(g.water))} corner={Math.round(p.water * 100) + '%'} frac={p.water}
        action={t('Log water')} onAction={quickWater} onOpen={waterSheet} />
      <Tile tint={TINT.meals} icon="utensils" title={t('Meals')}
        value={t(d.meals === 1 ? '{0} meal' : '{0} meals', d.meals)} sub={t('Logged today')}
        corner={d.meals + '/' + g.meals} frac={p.meals} action={t('Log meal')} onAction={quickMeal} onOpen={mealSheet} />
      <Tile tint={TINT.supps} icon="pill" title={t('Supplements')}
        value={g.supps.length ? t('{0} of {1}', p.taken, g.supps.length) : '—'}
        sub={!g.supps.length ? t('Tap to set up') : p.taken === g.supps.length ? t('All taken today') : t('Taken today')}
        corner={g.supps.length ? p.taken + '/' + g.supps.length : null} frac={p.supps}
        action={t('Log supplement')} onAction={quickSupp} onOpen={suppSheet} />
      <Tile tint={TINT.sleep} icon="moon" title={t('Sleep')} value={d.sleep ? fmtSleep(d.sleep) : '—'}
        sub={t('Last night')} corner={d.sleep ? Math.round(p.sleep * 100) + '%' : null} frac={p.sleep}
        action={t('Log sleep')} onAction={sleepSheet} onOpen={sleepSheet} />
    </div>
  </div>
}

/* ------------------------------------------------------------- sheets -- */

function SheetHead({ icon, tint, title, value, of }) {
  return <>
    <h3 className="row" style={{ gap: 8 }}><span style={{ color: tint, display: 'inline-flex' }}><Icon name={icon} /></span>{title}</h3>
    <div className="myr-big">{value}{of && <span className="myr-of"> / {of}</span>}</div>
  </>
}

function WaterSheet() {
  const S = useStore(s => s.S); const iso = todayISO(); const d = dayOf(S, iso); const g = goalsOf(S)
  return <>
    <SheetHead icon="drop" tint={TINT.water} title={t('Hydration')} value={fmtWater(d.water)} of={fmtWater(g.water)} />
    <div className="myr-quick">
      {[250, 500, 750].map(ml => <Button key={ml} variant="tinted" size="sm" onClick={() => upd(s => addWater(s, iso, ml))}>+{ml} ml</Button>)}
    </div>
    <Button size="sm" icon="minus" disabled={!d.water} onClick={() => upd(s => addWater(s, iso, -WATER_STEP))}>{t('Remove {0} ml', WATER_STEP)}</Button>
    <h4 className="sec">{t('Daily goal')}</h4>
    <Stepper value={g.water / 1000} step={0.25} unit="L" onChange={v => upd(s => setGoal(s, 'water', Math.round(Math.max(0.5, v) * 1000)))} />
  </>
}

function MealSheet() {
  const S = useStore(s => s.S); const iso = todayISO(); const d = dayOf(S, iso); const g = goalsOf(S)
  return <>
    <SheetHead icon="utensils" tint={TINT.meals} title={t('Meals')} value={t(d.meals === 1 ? '{0} meal' : '{0} meals', d.meals)} of={String(g.meals)} />
    <div className="myr-quick">
      <Button size="sm" icon="minus" disabled={!d.meals} onClick={() => upd(s => addMeal(s, iso, -1))}>{t('Remove')}</Button>
      <Button size="sm" variant="tinted" icon="plus" onClick={() => upd(s => addMeal(s, iso))}>{t('Log meal')}</Button>
    </div>
    <h4 className="sec">{t('Meals planned per day')}</h4>
    <Stepper value={g.meals} step={1} decimal={false} onChange={v => upd(s => setGoal(s, 'meals', Math.max(1, Math.min(10, Math.round(v)))))} />
  </>
}

function SuppSheet() {
  const S = useStore(s => s.S); const iso = todayISO(); const d = dayOf(S, iso); const g = goalsOf(S)
  const [name, setName] = useState('')
  const add = () => { if (upd(s => addSuppName(s, name)) !== false) setName('') }
  const taken = g.supps.filter(n => d.supps[n]).length
  return <>
    <SheetHead icon="pill" tint={TINT.supps} title={t('Supplements')} value={t('{0} of {1}', taken, g.supps.length)} />
    <div className="myr-list">
      {g.supps.map(n => <div key={n} className="myr-li">
        <button className={'myr-check' + (d.supps[n] ? ' on' : '')} onClick={() => upd(s => toggleSupp(s, iso, n))} aria-pressed={!!d.supps[n]}>
          <span className="box">{d.supps[n] && <Icon name="check" />}</span><span className="nm">{n}</span>
        </button>
        <button className="myr-x" onClick={() => upd(s => removeSuppName(s, n))} aria-label={t('Remove')}><Icon name="xmark" /></button>
      </div>)}
      {!g.supps.length && <div className="muted small">{t('Add the supplements you take every day.')}</div>}
    </div>
    <div className="row" style={{ gap: 8, marginTop: 16 }}>
      <input className="input" style={{ flex: 1 }} maxLength={40} placeholder={t('New supplement')} value={name}
        onChange={e => setName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') add() }} />
      <Button variant="tinted" size="sm" icon="plus" disabled={!name.trim()} onClick={add}>{t('Add')}</Button>
    </div>
  </>
}

function SleepSheet() {
  const S = useStore(s => s.S); const iso = todayISO(); const d = dayOf(S, iso); const g = goalsOf(S)
  const cur = d.sleep || 450
  const set = m => upd(s => setSleep(s, iso, m))
  return <>
    <SheetHead icon="moon" tint={TINT.sleep} title={t('Sleep')} value={d.sleep ? fmtSleep(d.sleep) : '—'} of={fmtSleep(g.sleep)} />
    <div className="muted small" style={{ marginBottom: 16 }}>{t('How long did you sleep last night?')}</div>
    <div className="myr-quick">
      {[360, 420, 450, 480, 540].map(m => <Button key={m} size="sm" variant={d.sleep === m ? 'primary' : 'tinted'} onClick={() => set(m)}>{fmtSleep(m)}</Button>)}
    </div>
    <div className="row" style={{ gap: 8 }}>
      <Button size="sm" icon="minus" onClick={() => set(Math.max(0, cur - 15))}>15 min</Button>
      <Button size="sm" icon="plus" onClick={() => set(cur + 15)}>15 min</Button>
    </div>
    <h4 className="sec">{t('Sleep goal')}</h4>
    <Stepper value={g.sleep / 60} step={0.5} unit="h" onChange={v => upd(s => setGoal(s, 'sleep', Math.round(Math.max(4, Math.min(12, v)) * 60)))} />
  </>
}

export const waterSheet = () => ui().openSheet(close => <WaterSheet close={close} />)
export const mealSheet = () => ui().openSheet(close => <MealSheet close={close} />)
export const suppSheet = () => ui().openSheet(close => <SuppSheet close={close} />)
export const sleepSheet = () => ui().openSheet(close => <SleepSheet close={close} />)
