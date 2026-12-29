// Training dashboard at the top of the Stats tab: one period switch drives a summary of the
// training in that window — headline numbers, attendance against the weekly plan, frequency
// and volume over time, sets by body region and how the main lifts' loads moved.
// The arithmetic lives in lib/dashboard.js.
import { useState } from 'react'
import { t, dateLocale } from '../lib/i18n.js'
import { todayISO, isoOf, fmtNum, fmtDur, DAYS, MONTHS } from '../lib/format.js'
import { EXIDX } from '../lib/exercises.js'
import {
  windowStart, inWindow, attendance, plannedPerWeek, buckets, series, weekdayCounts,
  summary, regionLoad, topLoads, change
} from '../lib/dashboard.js'
import Icon from './Icon.jsx'
import CountUp from './CountUp.jsx'
import { Segmented } from './ui.jsx'

const compact = n => n >= 10000
  ? new Intl.NumberFormat(dateLocale(), { notation: 'compact', maximumFractionDigits: 1 }).format(n)
  : fmtNum(n)
const pct = r => Math.round(r * 100) + '%'
const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return isoOf(d) }

function Delta({ r }) {
  if (r == null || !isFinite(r) || Math.abs(r) < 0.005) return null
  const up = r > 0
  return <span className={'dash-delta ' + (up ? 'up' : 'down')}>
    <Icon name={up ? 'arrowUp' : 'arrowDown'} />{Math.round(Math.abs(r) * 100)}%
  </span>
}

function Kpi({ icon, tint, label, value, sub, delta }) {
  return <div className="dash-kpi">
    <div className="l"><span className="dash-ic" style={{ color: tint }}><Icon name={icon} /></span>{label}</div>
    <div className="v">{value}<Delta r={delta} /></div>
    {sub && <div className="s">{sub}</div>}
  </div>
}

// Bar chart drawn with plain boxes: themable, no chart library, readable on a phone.
// `goal` draws a dashed line across the plot at that value (e.g. planned days per week).
function Bars({ data, fmt, goal, color = 'var(--acc)' }) {
  const max = Math.max(goal || 0, ...data.map(d => d.v), 1)
  const step = Math.ceil(data.length / 7)
  const showValues = data.length <= 13
  return <div className="dash-bars" role="img">
    {data.map((d, i) => <div key={i} className="dash-col" title={d.label + ': ' + fmt(d.v)}>
      <div className="dash-val">{showValues && d.v > 0 ? fmt(d.v) : ''}</div>
      <div className="dash-plot">
        {goal > 0 && <div className="dash-goal" style={{ bottom: (goal / max * 100) + '%' }} />}
        <div className="dash-bar" style={{ height: Math.max(d.v ? 3 : 0, d.v / max * 100) + '%', background: color, animationDelay: (i * 35) + 'ms' }} />
      </div>
      <div className="dash-lab">{i % step === 0 || i === data.length - 1 ? d.short : ''}</div>
    </div>)}
  </div>
}

export default function Dashboard({ S, onPickExercise }) {
  const [range, setRange] = useState(30)
  const today = todayISO()
  const from = windowStart(S, range, today)
  const ws = inWindow(S, from, today)
  const sum = summary(ws)
  const prev = range > 0 ? summary(inWindow(S, addDays(from, -range), addDays(from, -1))) : null
  const att = attendance(S, from, today)
  const perWeek = plannedPerWeek(S)
  const bks = series(S, buckets(range, from, today))
  const weekly = bks[0]?.kind === 'week'
  const lab = b => b.kind === 'week'
    ? new Date(b.from + 'T12:00:00').toLocaleDateString(dateLocale(), { day: 'numeric', month: 'numeric' })
    : t(MONTHS[b.month])
  const freq = bks.map(b => ({ v: b.workouts, short: lab(b), label: lab(b) }))
  const vol = bks.map(b => ({ v: b.volume, short: lab(b), label: lab(b) }))
  const wd = weekdayCounts(ws)
  const wdMax = Math.max(1, ...wd)
  const regions = regionLoad(ws)
  const loads = topLoads(ws)
  const unit = S.unit

  return <div className="card dash">
    <div className="row between" style={{ marginBottom: 16 }}>
      <h2 style={{ margin: 0 }}>{t('Training dashboard')}</h2>
    </div>
    <Segmented value={range} onChange={setRange} className="dash-seg"
      options={[{ value: 30, label: '30d' }, { value: 90, label: '90d' }, { value: 365, label: t('1Y') }, { value: 0, label: t('All') }]} />

    {!ws.length ? <div className="muted small" style={{ marginTop: 16 }}>{t('No workouts in this period yet.')}</div> : <>
      <div className="dash-kpis">
        <Kpi icon="dumbbell" tint="var(--acc)" label={t('Workouts')} value={<CountUp value={sum.workouts} />} delta={prev && change(sum.workouts, prev.workouts)} />
        <Kpi icon="checkCircle" tint="var(--blue)" label={t('Attendance')}
          value={att.rate == null ? '—' : <CountUp value={Math.round(att.rate * 100)} format={v => v + '%'} />}
          sub={att.rate == null ? t('No weekly plan') : t('{0} of {1} planned days', att.attended, att.planned) + (att.extra ? ' · ' + t('+{0} extra', att.extra) : '')} />
        <Kpi icon="clock" tint="var(--orange)" label={t('Total time')} value={sum.minutes ? <CountUp value={Math.round(sum.minutes)} format={v => fmtDur(v * 60000)} /> : '—'}
          sub={sum.avgMinutes ? t('avg {0}', fmtDur(sum.avgMinutes * 60000)) : null} />
        <Kpi icon="barbell" tint="var(--purple)" label={t('Volume')} value={<CountUp value={Math.round(sum.volume)} format={v => compact(v) + ' ' + unit} />} delta={prev && change(sum.volume, prev.volume)} />
        <Kpi icon="list" tint="var(--teal)" label={t('Sets')} value={<CountUp value={sum.sets} />} delta={prev && change(sum.sets, prev.sets)} />
        <Kpi icon="trophy" tint="var(--yellow)" label={t('PRs')} value={<CountUp value={sum.prs} />} />
      </div>
      {prev && prev.workouts > 0 && <div className="dim small" style={{ marginTop: 8 }}>{t('Arrows compare with the previous {0} days.', range)}</div>}

      <h4 className="sec dash-h">{weekly ? t('Workouts per week') : t('Workouts per month')}</h4>
      <Bars data={freq} fmt={v => String(v)} goal={weekly ? perWeek : 0} />
      {weekly && perWeek > 0 && <div className="dim small dash-note"><span className="dash-dash" /> {t('Your plan: {0} days a week', perWeek)}</div>}
      {att.rate == null && <div className="dim small dash-note">{t('Set a weekly plan in Plan to track attendance.')}</div>}
      {att.rate != null && <div className="dim small dash-note">{t('Attendance uses your current weekly plan.')}</div>}

      <h4 className="sec dash-h">{t('Days you train most')}</h4>
      <div className="dash-wd">
        {[1, 2, 3, 4, 5, 6, 0].map((d, i) => <div key={d} className="dash-wd-c">
          <div className="dash-wd-n">{wd[i] || ''}</div>
          <div className="dash-wd-p"><div className="dash-wd-b" style={{ height: (wd[i] / wdMax * 100) + '%', animationDelay: (i * 50) + 'ms' }} /></div>
          <div className="dash-lab">{t(DAYS[d])}</div>
        </div>)}
      </div>

      <h4 className="sec dash-h">{weekly ? t('Volume per week') : t('Volume per month')} <span className="dim">· {unit}</span></h4>
      <Bars data={vol} fmt={compact} color="var(--purple)" />
      <div className="dim small dash-note">{t('Weight × reps of the finished sets.')}</div>

      <h4 className="sec dash-h">{t('Muscles by region')} <span className="dim">· {t('share of sets')}</span></h4>
      <div className="dash-reg">
        {regions.map((r, ri) => <div key={r.key} className="dash-reg-r">
          <div className="dash-reg-n">{t(r.label)}</div>
          <div className="dash-reg-t"><div className="dash-reg-b" style={{ width: (r.share * 100) + '%', animationDelay: (ri * 70) + 'ms' }} /></div>
          <div className="dash-reg-v">{r.sets ? pct(r.share) : '—'}</div>
        </div>)}
      </div>
      {regions.some(r => !r.sets) && <div className="dim small dash-note">
        {t('Not trained in this period')}: {regions.filter(r => !r.sets).map(r => t(r.label)).join(', ')}
      </div>}

      <h4 className="sec dash-h">{t('Loads')} <span className="dim">· {t('best in the period and change since its first session')}</span></h4>
      {loads.length ? <div className="dash-loads">
        {loads.map(l => <button key={l.id} className="dash-load" onClick={() => onPickExercise && onPickExercise(l.id)}>
          <div className="dash-load-m">
            <div className="dash-load-n">{EXIDX[l.id]?.n || t('Unknown exercise')}</div>
            <div className="dim small">{t(l.sessions === 1 ? '{0} session' : '{0} sessions', l.sessions)}</div>
          </div>
          <div className="dash-load-v">
            <b>{fmtNum(l.best)} {unit}</b>
            {l.delta != null && <span className={'dash-delta ' + (l.delta > 0 ? 'up' : l.delta < 0 ? 'down' : 'flat')}>
              {l.delta > 0 ? '+' : ''}{fmtNum(l.delta)} {unit}
            </span>}
          </div>
          <Icon name="chevronRight" />
        </button>)}
      </div> : <div className="muted small">{t('No weight-based exercises in this period.')}</div>}
      {loads.length > 0 && <div className="dim small dash-note">{t('Tap an exercise to see its curve below.')}</div>}
    </>}
  </div>
}
