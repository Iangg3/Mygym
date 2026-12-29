import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { exName } from '../lib/coach.js'
import { useUI } from '../store/useUI.js'
import { exercisePicker } from '../sheets.jsx'
import { Button } from '../components/ui.jsx'
import { EXIDX } from '../lib/exercises.ts'
import { muscleWeightsOf } from '../lib/muscles.ts'
import LineChart from '../components/LineChart.jsx'

// kg máximos por entreno (solo series marcadas como hechas)
function pointsOf(S, id) {
  return (S.workouts || []).flatMap(w => {
    const kg = (w.entries || []).filter(e => e.id === id).flatMap(e => e.sets || []).filter(s => s.done && s.w > 0).map(s => +s.w)
    return kg.length ? [{ t: Date.parse(w.d), y: Math.max(...kg), d: w.d }] : []
  }).sort((a, b) => a.t - b.t)
}

// ── Resumen del periodo ──────────────────────────────────────────────────────
const GRUPOS = [
  ['Pectorales', '#5e3bbf', ['chest', 'serratus']],
  ['Espalda', '#3d85c6', ['trapezius', 'lats', 'upper-back', 'lower-back']],
  ['Hombros', '#d5562f', ['front-delts', 'side-delts', 'rear-delts']],
  ['Piernas', '#f2a33a', ['quadriceps', 'hamstring', 'adductors', 'hip-flexors', 'tibialis']],
  ['Bíceps', '#4f9a45', ['biceps']],
  ['Tríceps', '#c22d5c', ['triceps']],
  ['Abdominales', '#3f9a8b', ['abs', 'obliques']],
  ['Pantorrillas', '#d17b60', ['calves']],
  ['Glúteos', '#6b74c4', ['gluteal']],
  ['Antebrazo', '#8d7065', ['forearm']],
]
const PERIODOS = [['week', 'Semana'], ['month', 'Mes'], ['year', 'Año'], ['all', 'Todo']]
const iso = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-')
const fecha = d => d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })

function range(kind, off) {
  const n = new Date()
  if (kind === 'week') {
    const a = new Date(n.getFullYear(), n.getMonth(), n.getDate() - (n.getDay() + 6) % 7 + off * 7)
    const b = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 6)
    return [iso(a), iso(b), fecha(a) + ' – ' + fecha(b)]
  }
  if (kind === 'month') {
    const a = new Date(n.getFullYear(), n.getMonth() + off, 1)
    return [iso(a), iso(new Date(a.getFullYear(), a.getMonth() + 1, 0)), a.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })]
  }
  if (kind === 'year') { const y = n.getFullYear() + off; return [y + '-01-01', y + '-12-31', String(y)] }
  return ['0000', '9999', 'Todo el historial']
}

const doneOf = e => (e.sets || []).filter(s => s.done && s.phase !== 'warmup' && s.type !== 'warmup' && !s.warmup)

// series por grupo: cuenta cada serie hecha una vez en cada grupo que trabaja
function perGroup(workouts, secondary) {
  const count = GRUPOS.map(() => 0)
  for (const e of workouts.flatMap(w => w.entries || [])) {
    const n = doneOf(e).length
    const weights = Object.entries(muscleWeightsOf(EXIDX[e.id] || e.muscleSnapshot))
    GRUPOS.forEach(([, , slugs], i) => {
      const max = Math.max(0, ...weights.filter(([m]) => slugs.includes(m)).map(([, v]) => v))
      if (secondary ? max > 0 && max < 1 : max >= 1) count[i] += n
    })
  }
  return count
}

function Donut({ count, sel, setSel }) {
  const total = count.reduce((a, b) => a + b, 0)
  const R = 70, C = 2 * Math.PI * R
  let acc = 0
  return (
    <svg viewBox="0 0 200 200" width="100%" style={{ maxWidth: 280, display: 'block', margin: '0 auto' }} role="img" aria-label="Series por músculo">
      {!total && <circle cx="100" cy="100" r={R} fill="none" stroke="currentColor" strokeWidth="34" opacity=".12" />}
      {count.map((n, i) => {
        if (!n) return null
        const frac = n / total, start = acc
        acc += frac
        const a = (start + frac / 2) * 2 * Math.PI - Math.PI / 2
        return <g key={i} onClick={() => setSel(i)}>
          <circle cx="100" cy="100" r={R} fill="none" stroke={GRUPOS[i][1]} strokeWidth={sel === i ? 46 : 34}
            strokeDasharray={`${frac * C} ${C}`} strokeDashoffset={-start * C} transform="rotate(-90 100 100)" />
          {frac >= .03 && <text x={100 + R * Math.cos(a)} y={104 + R * Math.sin(a)} textAnchor="middle" fontSize="10" fill="#fff">{Math.round(frac * 100)}%</text>}
        </g>
      })}
      <g fill="currentColor" textAnchor="middle" fontSize="12">
        <text x="100" y="97">{sel == null || !count[sel] ? 'Sets por' : GRUPOS[sel][0]}</text>
        <text x="100" y="113">{sel == null || !count[sel] ? 'músculo' : count[sel] + ' sets'}</text>
      </g>
    </svg>
  )
}

function Resumen({ S }) {
  const [kind, setKind] = useState('month')
  const [off, setOff] = useState(0)
  const [secondary, setSecondary] = useState(false)
  const [sel, setSel] = useState(null)
  const [from, to, label] = range(kind, off)
  const list = (S.workouts || []).filter(w => w.d >= from && w.d <= to)
  const timed = list.filter(w => w.end > w.start)
  const secs = Math.round(timed.reduce((a, w) => a + (w.end - w.start), 0) / 1000)
  const avg = timed.length ? Math.round(secs / timed.length) : 0
  const two = n => String(n).padStart(2, '0')
  const sets = list.flatMap(w => w.entries || []).reduce((a, e) => a + doneOf(e).length, 0)
  const count = perGroup(list, secondary)
  const chip = on => ({ flex: 1, ...(on ? { background: 'var(--acc)', color: 'var(--on-acc)' } : {}) })
  const cards = [
    ['Sesiones', list.length],
    ['Tiempo total (horas)', (secs / 3600).toLocaleString('es-ES', { maximumFractionDigits: 1 })],
    ['Duración media', `${Math.floor(avg / 3600)}:${two(Math.floor(avg / 60) % 60)}:${two(avg % 60)}`],
    ['Sets completados', sets],
  ]
  return (
    <>
      <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
        {PERIODOS.map(([k, name]) => <Button key={k} size="sm" style={chip(kind === k)} onClick={() => { setKind(k); setOff(0); setSel(null) }}>{name}</Button>)}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <button type="button" className="iconbtn" aria-label="Anterior" disabled={kind === 'all'} onClick={() => setOff(off - 1)}>‹</button>
        <b>{label}</b>
        <button type="button" className="iconbtn" aria-label="Siguiente" disabled={kind === 'all' || off >= 0} onClick={() => setOff(off + 1)}>›</button>
      </div>
      <h2>General</h2>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
        {cards.map(([name, v]) => <div className="card" key={name} style={{ margin: 0 }}>
          <div className="small dim">{name}</div><div style={{ fontSize: 30, fontWeight: 600 }}>{v}</div>
        </div>)}
      </div>
      <div className="card" style={{ marginBottom: 20 }}>
        <Donut count={count} sel={sel} setSel={setSel} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, margin: '14px 0' }}>
          {GRUPOS.map(([name, color], i) => <button type="button" key={name} onClick={() => setSel(i)}
            style={{ border: 0, borderLeft: '4px solid ' + color, background: 'none', color: 'inherit', textAlign: 'left', padding: '0 0 0 8px', minWidth: 0 }}>
            <div style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</div>
            <div className="small dim">{count[i]} sets</div>
          </button>)}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button size="sm" style={chip(!secondary)} onClick={() => { setSecondary(false); setSel(null) }}>Músculos primarios</Button>
          <Button size="sm" style={chip(secondary)} onClick={() => { setSecondary(true); setSel(null) }}>Músculos secundarios</Button>
        </div>
      </div>
    </>
  )
}

export default function Graficas() {
  const S = useStore(s => s.S)
  const update = useStore(s => s.update)
  const chosen = S.chartEx || []
  // el mismo selector que al añadir ejercicios a una rutina
  const add = () => exercisePicker(ex => {
    update(s => { s.chartEx = [...new Set([...(s.chartEx || []), ex.id])] })
    useUI.getState().toast('Añadido a Gráficas')
  })
  const unit = S.unit || 'kg'

  return (
    <div className="narrow">
      <div className="hdr"><div><h1>Gráficas</h1><div className="sub">Tu resumen y la progresión de cada ejercicio</div></div></div>
      <Resumen S={S} />
      <h2>Por ejercicio</h2>
      <Button icon="plus" onClick={add} style={{ width: '100%', marginBottom: 12, background: 'var(--acc)', color: 'var(--on-acc)' }}>Añadir ejercicios</Button>
      {chosen.map(id => {
        const p = pointsOf(S, id)
        return (
          <div className="card" key={id} style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <b style={{ flex: 1 }}>{exName(id)}</b>
              <button type="button" className="iconbtn" aria-label={'Quitar ' + exName(id)} onClick={() => update(s => { s.chartEx = chosen.filter(x => x !== id) })}>✕</button>
            </div>
            {p.length ? <>
              <div className="small dim">Máximo {Math.max(...p.map(x => x.y))} {unit} · último {p.at(-1).y} {unit}</div>
              <LineChart points={p} unit={unit} ariaLabel={'Progresión de ' + exName(id)} />
            </> : <p className="small dim">Todavía no hay series hechas de este ejercicio.</p>}
          </div>
        )
      })}
    </div>
  )
}
