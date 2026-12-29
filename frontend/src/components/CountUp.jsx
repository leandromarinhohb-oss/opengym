// A number that counts up to its value when it first appears, and glides to the new value
// when it changes (ease-out, ~0.7 s). `format` turns the in-between number into text, so it
// works for "45,3 mil kg" or "85%" as well as plain counts. Honours "Reduce Motion": with it
// on, the final value is shown straight away.
import { useEffect, useRef, useState } from 'react'

const reduced = () => {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch (e) { return false }
}

export default function CountUp({ value, format = v => String(Math.round(v)), duration = 700 }) {
  const target = Number(value) || 0
  const [shown, setShown] = useState(() => (reduced() ? target : 0))
  const from = useRef(reduced() ? target : 0)
  useEffect(() => {
    if (reduced()) { setShown(target); from.current = target; return }
    const a = from.current, b = target
    if (a === b) { setShown(b); return }
    let raf, t0
    const step = ts => {
      if (t0 === undefined) t0 = ts
      const p = Math.min(1, (ts - t0) / duration)
      const e = 1 - Math.pow(1 - p, 3)
      const v = a + (b - a) * e
      setShown(v); from.current = v
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, duration])
  // Integers count in whole steps; values with decimals keep their decimals only at the end.
  const isInt = Number.isInteger(target)
  return <>{format(isInt ? Math.round(shown) : shown === target ? target : Math.round(shown * 10) / 10)}</>
}
