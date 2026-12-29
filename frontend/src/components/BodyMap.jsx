import { useEffect, useId, useState } from 'react'
import { MUSCLES, INERT, MUSCLE_NAME, levelsOf } from '../lib/muscles.js'
import { t } from '../lib/i18n.js'

// Front and back views of a body, each muscle shaded by how hard it was worked.
//
// Drawn as an anatomy mannequin: the body is a light-grey figure with soft volume, untrained
// muscles stay the colour of the body, and worked muscles turn muscle-red in four steps,
// with a faint fibre texture. The volume is faked cheaply — every shape gets a radial
// gradient positioned on its own bounding box (lit from the upper left), and the figure
// casts one soft shadow — so it stays light enough for a phone. Colours come from the
// --bm-* variables in index.css (separate values for the light theme).
//
// The geometry is ~90 KB and only some screens show a map, so it is fetched on first
// render instead of riding along in the main bundle. Until it lands the component
// renders nothing but keeps its height, so nothing below it jumps on arrival.

let CACHE = null                                  // shared across every mounted map
let PENDING = null

function useBodyPaths() {
  const [paths, setPaths] = useState(CACHE)
  useEffect(() => {
    if (CACHE) return
    let alive = true
    PENDING = PENDING || import('../lib/body-paths.js').then(m => (CACHE = m.default))
    PENDING.then(p => { if (alive) setPaths(p) }).catch(() => {})
    return () => { alive = false }
  }, [])
  return paths
}

const LEVELS = [1, 2, 3, 4]

function View({ view, levels, onMuscle, selected }) {
  const id = 'bm' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const grad = (key, hi, lo) => (
    <radialGradient key={key} id={id + key} cx="36%" cy="28%" r="85%" fx="34%" fy="24%">
      <stop offset="0" style={{ stopColor: `var(${hi})` }} />
      <stop offset="1" style={{ stopColor: `var(${lo})` }} />
    </radialGradient>
  )
  const fill = slug => {
    const l = levels[slug] || 0
    return `url(#${id}${l ? 'l' + l : 'skin'})`
  }
  return (
    <svg className="bm-v" viewBox={view.vb} role="img">
      <defs>
        {grad('skin', '--bm-skin-hi', '--bm-skin-lo')}
        {LEVELS.map(l => grad('l' + l, `--bm-l${l}-hi`, `--bm-l${l}-lo`))}
        <pattern id={id + 'fib'} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(12)">
          <line x1="2" y1="0" x2="2" y2="9" className="bm-fib-l" />
        </pattern>
        <filter id={id + 'sh'} x="-15%" y="-8%" width="130%" height="120%">
          <feDropShadow dx="0" dy="14" stdDeviation="16" className="bm-shadow" />
        </filter>
      </defs>
      <g filter={`url(#${id}sh)`}>
        {/* underlay: every shape again with a fat stroke, closing the small gaps between
            muscles so the figure reads as one solid body (real gaps like between the legs stay) */}
        {[...INERT, ...MUSCLES].map(slug => (view.p[slug] || []).map((d, i) =>
          <path key={'u' + slug + i} className="bm-under" d={d} />))}
        {INERT.map(slug => (view.p[slug] || []).map((d, i) =>
          <path key={slug + i} className="bm-sil" d={d} fill={`url(#${id}skin)`} />))}
        {MUSCLES.map(slug => (view.p[slug] || []).map((d, i) =>
          <path
            key={slug + i}
            className={'bm-m l' + (levels[slug] || 0) + (selected === slug ? ' sel' : '')}
            d={d}
            fill={fill(slug)}
            onClick={onMuscle ? () => onMuscle(slug) : undefined}
          >
            <title>{t(MUSCLE_NAME[slug])}</title>
          </path>))}
      </g>
      {/* fibre texture on worked muscles only — drawn on top, never catches taps */}
      {MUSCLES.filter(slug => levels[slug]).map(slug => (view.p[slug] || []).map((d, i) =>
        <path key={'f' + slug + i} className="bm-fib" d={d} fill={`url(#${id}fib)`} />))}
    </svg>
  )
}

/**
 * <BodyMap load={{ chest: 12, … }} body="male" />
 * `load` is effective sets per muscle (see lib/muscles.js); shading is relative to
 * the hardest-worked muscle in that same load, so it always reads as a balance.
 */
export default function BodyMap({ load = {}, body = 'male', onMuscle, selected, className = '' }) {
  const paths = useBodyPaths()
  const levels = levelsOf(load)
  const g = paths && (paths[body] || paths.male)
  return (
    <div className={'bodymap ' + className}>
      {g ? <>
        <View view={g.front} levels={levels} onMuscle={onMuscle} selected={selected} />
        <View view={g.back} levels={levels} onMuscle={onMuscle} selected={selected} />
      </> : <div className="bm-ph" aria-hidden="true" />}
    </div>
  )
}

export function BodyMapLegend() {
  return <div className="hm-legend">
    {t('Less')} <div className="hm-c bm-lg l0" /><div className="hm-c bm-lg l1" /><div className="hm-c bm-lg l2" />
    <div className="hm-c bm-lg l3" /><div className="hm-c bm-lg l4" /> {t('More')}
  </div>
}
