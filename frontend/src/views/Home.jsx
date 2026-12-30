import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { effectiveRoutine, effectiveRoutineId, streakWeeks, lastBW, setsDoneActive, nextPlanned } from '../lib/history.js'
import { fmtNum, fmtDate, todayISO, isoOf, weekKey, DAYS } from '../lib/format.js'
import { EXIDX } from '../lib/exercises.js'
import { t, dateLocale } from '../lib/i18n.js'
import CountUp from '../components/CountUp.jsx'
import { bwSheet, goalSheet, dayOverrideSheet, calendarSheet, startFlow, loadStarterPlan, bwDeltaColor, nameSheet } from '../sheets.jsx'
import LineChart from '../components/LineChart.jsx'
import Icon from '../components/Icon.jsx'
import { Button } from '../components/ui.jsx'
import { glyphOf } from '../lib/glyphs.js'
import { coachAvailable, hasConsent } from '../lib/coach.js'
import { useCoachStatus } from '../lib/coach-api.js'
import { DEMO } from '../lib/demo.js'
import { MOBILE } from '../lib/mobile.js'

// A job in flight or a proposal waiting is the only reason the Coach interrupts Home. When it
// has nothing to say it renders nothing at all — and it only polls while Home is on screen.
function CoachCard({ nav }) {
  const S = useStore(s => s.S)
  const { job, pending } = useCoachStatus(hasConsent(S))
  if (!hasConsent(S) || (!job && !pending)) return null
  const ready = !!pending
  return <div className="card" style={ready ? { borderColor: 'var(--acc)' } : null}>
    <div className="today-row" onClick={() => nav(ready ? '/coach/proposal' : '/coach')}>
      <div className="row" style={{ gap: 8, minWidth: 0 }}>
        <span className="lrow-i" style={{ background: ready ? 'var(--acc)' : 'var(--orange)' }}><Icon name="sparkles" /></span>
        <div style={{ minWidth: 0 }}>
          <div className="lbl2">{t('Coach')}</div>
          <div className="ttl">{ready
            ? (pending.kind === 'create'
              ? t('Your plan is ready')
              : t(pending.changes?.length === 1 ? '{0} suggestion for you' : '{0} suggestions for you', pending.changes?.length || 0))
            : t('Reading your training…')}</div>
        </div>
      </div>
      {ready ? <span className="tag acc">{t('Review')}</span> : <Icon name="chevronRight" className="chev" />}
    </div>
  </div>
}

// "Next workout" row under today's: the next planned session after today, when it is, and
// what it works (main target muscles) — tap opens the routine.
function NextWorkout({ S, nav }) {
  const n = nextPlanned(S, todayISO())
  if (!n) return null
  const { routine: r, iso, days } = n
  const when = days === 1 ? t('Tomorrow') : new Date(iso + 'T12:00:00').toLocaleDateString(dateLocale(), { weekday: 'short' }).replace(/\.$/, '')
  const targets = [...new Set(r.ex.map(e => EXIDX[e.id]?.tg).filter(Boolean))].slice(0, 3).map(m => t(m))
  const count = t(r.ex.length === 1 ? '{0} exercise' : '{0} exercises', r.ex.length)
  return <div className="today-row next-row" onClick={() => nav('/plan/r/' + r.id)}>
    <div className="row" style={{ gap: 8, minWidth: 0 }}>
      <span className="lrow-i" style={{ background: 'var(--blue)' }}><Icon name={glyphOf(r.emoji)} /></span>
      <div style={{ minWidth: 0 }}>
        <div className="lbl2">{t('Next workout')} · {when}</div>
        <div className="ttl">{r.name}</div>
        <div className="next-sub">{days > 1 ? t('in {0} days', days) + ' · ' : ''}{count}{targets.length ? ' · ' + targets.join(', ') : ''}</div>
      </div>
    </div>
    <Icon name="chevronRight" className="chev" />
  </div>
}

// Welcome at the top of Home: a greeting by name and time of day, what today holds, and a
// three-number glance at the week. Without an account the name lives in the state (S.name);
// until one is set the card asks for it instead.
function Welcome({ S, user, routine, onToday }) {
  const [draft, setDraft] = useState('')
  const update = useStore(s => s.update)
  const name = ((user && user.name) || S.name || '').trim()
  const first = name.split(/\s+/)[0]
  const h = new Date().getHours()
  const greet = h >= 5 && h < 12 ? 'Good morning' : h >= 12 && h < 18 ? 'Good afternoon' : 'Good evening'
  const today = todayISO()
  const doneToday = S.workouts.some(w => w.d === today)
  const wk = S.workouts.filter(w => weekKey(w.d) === weekKey(today)).length
  const planned = Object.keys(S.week).filter(k => S.week[k] && S.routines.some(r => r.id === S.week[k])).length
  const lastD = S.workouts.reduce((m, w) => (!m || w.d > m ? w.d : m), null)
  const ago = lastD ? Math.round((new Date(today + 'T12:00:00') - new Date(lastD + 'T12:00:00')) / 86400000) : null
  const agoLabel = ago == null ? '—' : ago <= 0 ? t('today') : ago === 1 ? t('yesterday') : t('{0} days ago', ago)

  if (!name && !user) {
    const save = () => { const v = draft.trim().slice(0, 40); if (v) update(s => { s.name = v }) }
    return <div className="card welcome">
      <div className="welcome-ttl">{t(greet)}!</div>
      <div className="muted small" style={{ margin: '4px 0 16px' }}>{t('What should we call you?')}</div>
      <div className="row" style={{ gap: 8 }}>
        <input className="input" style={{ flex: 1 }} maxLength={40} placeholder={t('Your name')} value={draft}
          onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') save() }} />
        <Button variant="primary" style={{ width: 'auto', flex: 'none' }} onClick={save} disabled={!draft.trim()}>{t('Save')}</Button>
      </div>
    </div>
  }

  const status = S.active ? t('Workout in progress: {0}', S.active.name)
    : doneToday ? t('Today’s workout is done. Nice work!')
    : routine ? t('Today is {0} day. Let’s go!', routine.name)
    : t('Rest day today. Recover well.')

  return <div className="card welcome">
    <div className="row" style={{ gap: 16, alignItems: 'center' }}>
      <button className="welcome-av" onClick={user ? undefined : nameSheet} aria-label={t('Your name')}>
        {(first[0] || '?').toUpperCase()}
      </button>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div className="welcome-ttl">{first ? t(greet + ', {0}', first) : t(greet)}</div>
        <div className="muted small">{status}</div>
      </div>
    </div>
    <div className="welcome-stats">
      <div><div className="v"><CountUp value={wk} />{planned ? '/' + planned : ''}</div><div className="l">{t('This week')}</div>
        {planned > 0 && <div className="welcome-bar"><span style={{ width: Math.min(100, wk / planned * 100) + '%' }} /></div>}</div>
      <div><div className="v"><CountUp value={streakWeeks(S)} format={v => t('{0} wk', v)} /></div><div className="l">{t('Streak')}</div></div>
      <div><div className="v">{agoLabel}</div><div className="l">{t('Last workout')}</div></div>
    </div>
    {(S.active || (routine && !doneToday)) && <Button variant="primary" icon={S.active ? 'timer' : 'play'} style={{ marginTop: 16 }} onClick={onToday}>
      {S.active ? t('Resume') : t('Start {0}', routine.name)}
    </Button>}
  </div>
}

// Home = what to do now + a quick glance. Deep charts & history live in Stats.
export default function Home() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const user = useStore(s => s.user)
  const config = useStore(s => s.config)
  const [weekOffset, setWeekOffset] = useState(0)
  const coachOn = coachAvailable(config, user, { demo: DEMO, mobile: MOBILE })

  const today = new Date()
  const routine = effectiveRoutine(S, todayISO())
  const todayOvr = S.dayPlan[todayISO()] !== undefined
  const bw = lastBW(S)
  const prevBW = S.bodyweight.length > 1 ? S.bodyweight[S.bodyweight.length - 2] : null
  const delta = bw && prevBW ? bw.w - prevBW.w : null

  const monday = new Date(today); monday.setDate(today.getDate() - ((today.getDay() + 6) % 7) + weekOffset * 7)
  const doneDays = new Set(S.workouts.map(w => w.d))
  const strip = []
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday); d.setDate(monday.getDate() + i)
    const iso = isoOf(d)
    const eff = effectiveRoutineId(S, iso), ovr = S.dayPlan[iso] !== undefined, done = doneDays.has(iso)
    const dot = done ? ' done' : ovr && eff ? ' ovr' : eff ? ' plan' : ''
    strip.push(<div key={i} className={'wday' + (iso === todayISO() ? ' today' : '')} onClick={() => dayOverrideSheet(iso)}>
      <div className="lbl">{t(DAYS[d.getDay()])}</div><div className="num">{d.getDate()}</div><div className={'dot' + dot} /></div>)
  }
  const sunday = new Date(monday); sunday.setDate(monday.getDate() + 6)
  const wkLabel = weekOffset === 0 ? t('This week') : `${monday.getDate()} ${monday.toLocaleDateString(dateLocale(), { month: 'short' })} – ${sunday.getDate()} ${sunday.toLocaleDateString(dateLocale(), { month: 'short' })}`

  const wThisWeek = S.workouts.filter(w => weekKey(w.d) === weekKey(todayISO())).length
  const plannedPerWeek = Object.keys(S.week).filter(k => S.week[k]).length
  const bwPoints = S.bodyweight.slice(-30).map(b => ({ t: b.t || new Date(b.d).getTime(), y: b.w, d: b.d }))

  // today's session shown right under the week strip
  const onToday = () => { if (S.active) nav('/workout'); else if (routine) startFlow(routine.id); else dayOverrideSheet(todayISO()) }

  return <div className="narrow">
    <div className="hdr home">
      <div><h1>openGym</h1><div className="sub">{today.toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long' })}</div></div>
      <button className="iconbtn" onClick={() => nav('/settings')} aria-label={t('Settings')}><Icon name="gear" /></button>
    </div>

    <Welcome S={S} user={user} routine={routine} onToday={onToday} />

    <div className="card">
      <div className="row between" style={{ marginBottom: 8 }}>
        <button className="iconbtn" style={{ width: 30, height: 30, fontSize: 15 }} onClick={() => setWeekOffset(w => w - 1)} aria-label="Previous week"><Icon name="chevronLeft" /></button>
        <div className="small muted" style={{ fontWeight: 500 }}>{wkLabel}</div>
        <button className="iconbtn" style={{ width: 30, height: 30, fontSize: 15 }} onClick={() => setWeekOffset(w => w + 1)} aria-label="Next week"><Icon name="chevronRight" /></button>
      </div>
      <div className="week">{strip}</div>
      <div className="today-row" onClick={onToday}>
        <div className="row" style={{ gap: 8, minWidth: 0 }}>
          <span className="lrow-i" style={{ background: S.active ? 'var(--orange)' : routine ? 'var(--acc)' : 'var(--surface-3)' }}>
            <Icon name={S.active ? 'timer' : routine ? glyphOf(routine.emoji) : 'moon'} />
          </span>
          <div style={{ minWidth: 0 }}>
            <div className="lbl2">{t('Today')}</div>
            <div className="ttl">{S.active ? t('{0} — in progress', S.active.name) : routine ? routine.name : t('Rest day')}{todayOvr && routine ? ' · ' + t('rescheduled') : ''}</div>
          </div>
        </div>
        {/* the welcome card above owns the Start/Resume button — here the row just links */}
        <Icon name={S.active || routine ? 'chevronRight' : 'plus'} className="chev" />
      </div>
      <NextWorkout S={S} nav={nav} />
    </div>

    {coachOn && <CoachCard nav={nav} />}

    {!S.routines.length && !S.active && (
      <div className="card">
        <div className="row" style={{ gap: 8, marginBottom: 8 }}>
          <span className="lrow-i"><Icon name="sparkles" /></span>
          <div className="big" style={{ fontSize: 'var(--fs-title2)' }}>{t('Welcome!')}</div>
        </div>
        <div className="muted small" style={{ marginBottom: 16 }}>{t('Set up your weekly routine to get going — or load a ready-made Push / Pull / Legs plan.')}</div>
        {coachOn && <>
          <Button variant="primary" icon="sparkles" onClick={() => nav(hasConsent(S) ? '/coach/intake' : '/coach')}>{t('Let the Coach build it')}</Button>
          <div style={{ height: 8 }} />
        </>}
        <Button variant={coachOn ? 'plain' : 'primary'} icon="sparkles" onClick={loadStarterPlan}>{t('Load starter plan (PPL)')}</Button>
        <div style={{ height: 8 }} /><Button onClick={() => nav('/plan')}>{t('Build my own plan')}</Button>
      </div>
    )}

    <div className="card">
      <div className="row between" style={{ marginBottom: 8 }}>
        <h2 style={{ margin: 0 }}>{t('Body weight')}</h2>
        <div className="row" style={{ gap: 8 }}>
          <Button size="sm" icon="target" style={S.targetW ? { color: 'var(--yellow)' } : undefined} onClick={goalSheet}>{S.targetW ? fmtNum(S.targetW) : t('Goal')}</Button>
          <Button size="sm" icon="plus" onClick={() => bwSheet()}>{t('Log')}</Button>
        </div>
      </div>
      {bw ? <>
        <div className="row" style={{ gap: 8, alignItems: 'baseline' }}>
          <div className="big">{fmtNum(bw.w)} <span className="muted" style={{ fontSize: 'var(--fs-body)' }}>{S.unit}</span></div>
          {/* only when it actually moved — an unchanged weight used to read as "− 0" */}
          {!!delta && (
            <span className="small row" style={{ gap: 2, fontWeight: 500, color: bwDeltaColor(delta, bw.w) }}>
              <Icon name={delta > 0 ? 'arrowUp' : 'arrowDown'} style={{ fontSize: 12 }} />
              {fmtNum(Math.abs(delta))}
            </span>
          )}
          <span className="dim small" style={{ marginLeft: 'auto' }}>{fmtDate(bw.d, true)}</span>
        </div>
        {S.targetW && (
          <div className="small row" style={{ color: 'var(--yellow)', marginTop: 4, gap: 4 }}>
            <Icon name="target" style={{ fontSize: 13 }} />
            <span>{t('Goal')} {fmtNum(S.targetW)} {S.unit} · {Math.abs(S.targetW - bw.w) < 0.05 ? t('reached!') : t(S.targetW > bw.w ? '{0} to gain' : '{0} to lose', fmtNum(Math.abs(S.targetW - bw.w)) + ' ' + S.unit)}</span>
          </div>
        )}
        <div className="chart" style={{ marginTop: 8 }}><LineChart points={bwPoints} h={130} unit={S.unit} goal={S.targetW} /></div>
      </> : <div className="muted small">{t("No entries yet — log your weight to start the curve. It's also asked before every workout.")}</div>}
    </div>

    <div className="card tappable" style={{ cursor: 'pointer' }} onClick={() => calendarSheet()}>
      <div className="row between">
        <div>
          <div className="row" style={{ gap: 8, fontSize: 'var(--fs-title2)', fontWeight: 600, letterSpacing: '-.021em' }}>
            <Icon name="flame" style={{ color: 'var(--orange)' }} />
            {t('{0} week streak', streakWeeks(S))}
          </div>
          <div className="muted small" style={{ marginTop: 2 }}>{wThisWeek}{plannedPerWeek ? ' / ' + plannedPerWeek : ''} {t('this week')} · {t(S.workouts.length === 1 ? '{0} workout total' : '{0} workouts total', S.workouts.length)}</div>
        </div>
        <Icon name="calendar" className="chev" style={{ fontSize: 20 }} />
      </div>
    </div>
  </div>
}
