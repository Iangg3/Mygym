import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { todayISO } from '../lib/format.ts'
import { Button } from '../components/ui.jsx'

// Los tres básicos (ids del catálogo, versión con barra)
const LIFTS = [
  { id: '0032', name: 'Peso muerto', color: '#ff453a' },
  { id: '0025', name: 'Press de banca', color: '#0a84ff' },
  { id: '0043', name: 'Sentadilla', color: '#30d158' },
]
const day = iso => iso.split('-').reverse().join('/')

// Series hechas en los entrenos + levantamientos apuntados a mano (S.liftLog)
function history(S, id) {
  const done = (S.workouts || []).flatMap(w => (w.entries || []).filter(e => e.id === id)
    .flatMap(e => e.sets || []).filter(s => s.done && +s.w > 0).map(s => ({ d: w.d, w: +s.w, r: +s.r || 0 })))
  const manual = (S.liftLog || []).filter(x => x.lift === id)
  // por día, el más pesado
  const best = {}
  for (const x of [...done, ...manual]) {
    const b = best[x.d]
    if (!b || x.w > b.w || (x.w === b.w && x.r > b.r)) best[x.d] = x
  }
  return Object.values(best).sort((a, b) => a.d.localeCompare(b.d))
}

// Eje X: tiempo. Eje Y: peso. Las repeticiones se apuntan pero no cuentan en la gráfica.
function Chart({ series, unit }) {
  const all = series.flatMap(s => s.points)
  if (!all.length) return <p className="small dim">Apunta tu primer levantamiento y aquí saldrá la gráfica.</p>
  const ts = all.map(p => Date.parse(p.d)), kg = all.map(p => p.w)
  const t0 = Math.min(...ts), t1 = Math.max(...ts)
  // escala redondeada de 10 en 10, con 4 tramos
  const lo = Math.floor(Math.min(...kg) / 10) * 10
  const step = Math.max(5, Math.ceil((Math.max(...kg) - lo) / 4 / 5) * 5)
  const x = t => t1 > t0 ? 46 + (t - t0) / (t1 - t0) * 232 : 164
  const y = w => 160 - (w - lo) / (step * 4) * 140
  const corta = t => new Date(t).toISOString().slice(0, 10).split('-').reverse().slice(0, 2).join('/')
  const fechas = t1 > t0 ? [t0, (t0 + t1) / 2, t1] : [t0]
  return (
    <svg viewBox="0 0 300 192" width="100%" role="img" aria-label="Peso en el tiempo de peso muerto, press de banca y sentadilla">
      <g stroke="currentColor" opacity=".15">{[0, 1, 2, 3, 4].map(i => <line key={i} x1="34" x2="296" y1={y(lo + i * step)} y2={y(lo + i * step)} />)}</g>
      <g fill="currentColor" fontSize="10" opacity=".7">
        {[0, 1, 2, 3, 4].map(i => <text key={i} x="30" y={y(lo + i * step) + 3} textAnchor="end">{lo + i * step}</text>)}
        {fechas.map(t => <text key={t} x={x(t)} y="174" textAnchor="middle">{corta(t)}</text>)}
        <text x="2" y="9">Peso ({unit})</text>
        <text x="164" y="189" textAnchor="middle">Tiempo</text>
      </g>
      {series.map(s => <g key={s.id} fill={s.color} stroke={s.color}>
        <polyline fill="none" strokeWidth="2.5" points={s.points.map(p => x(Date.parse(p.d)) + ',' + y(p.w)).join(' ')} />
        {s.points.map(p => <circle key={p.d} cx={x(Date.parse(p.d))} cy={y(p.w)} r="3.5" />)}
      </g>)}
    </svg>
  )
}

export default function Lifts() {
  const S = useStore(s => s.S)
  const update = useStore(s => s.update)
  const [form, setForm] = useState(null) // { lift, w, r, d, id? }: con id, se está editando
  const [hist, setHist] = useState(null) // ejercicio con la lista abierta
  const unit = S.unit || 'kg'
  const series = LIFTS.map(l => ({ ...l, points: history(S, l.id) }))
  const set = k => e => setForm({ ...form, [k]: e.target.value })
  const num = v => parseFloat(String(v).replace(',', '.'))
  const save = () => {
    const w = num(form.w), r = Math.round(num(form.r))
    if (!(w > 0) || !(r > 0) || !form.d) return
    const entry = { id: form.id || Date.now().toString(36), lift: form.lift, d: form.d, w, r }
    update(s => { s.liftLog = [...(s.liftLog || []).filter(x => x.id !== entry.id), entry] })
    setForm(null)
  }

  return (
    <>
      {series.map(l => {
        const last = l.points.at(-1)
        const mine = (S.liftLog || []).filter(x => x.lift === l.id).sort((a, b) => b.d.localeCompare(a.d))
        const open = form?.lift === l.id
        return (
          <div className="card" key={l.id} style={{ borderLeft: '6px solid ' + l.color, marginBottom: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ flex: 1 }}>
                <b>{l.name}</b>
                <div style={{ fontSize: 'var(--fs-title3)' }}>{last ? `${last.w} ${unit} × ${last.r}` : '—'}</div>
                <div className="small dim">{last ? 'Último: ' + day(last.d) : 'Sin registros'}</div>
              </div>
              <Button size="sm" icon="plus" onClick={() => setForm(open ? null : { lift: l.id, w: last?.w ?? '', r: last?.r ?? '', d: todayISO() })}>Nuevo</Button>
            </div>
            {open && <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 10 }}>
              <input className="input" inputMode="decimal" placeholder={unit} aria-label="Peso" value={form.w} onChange={set('w')} />
              <input className="input" inputMode="numeric" placeholder="Reps" aria-label="Repeticiones" value={form.r} onChange={set('r')} />
              <input className="input" type="date" aria-label="Fecha" value={form.d} onChange={set('d')} />
              <Button size="sm" onClick={save}>{form.id ? 'Guardar cambios' : 'Guardar'}</Button>
            </div>}
            {mine.length > 0 && <button type="button" className="small dim" style={{ background: 'none', border: 0, padding: '8px 0 0' }}
              onClick={() => setHist(hist === l.id ? null : l.id)}>{hist === l.id ? 'Ocultar' : 'Editar'} apuntados ({mine.length})</button>}
            {hist === l.id && mine.map(x => (
              <div key={x.id} style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
                <span style={{ flex: 1 }}>{day(x.d)} · {x.w} {unit} × {x.r}</span>
                <button type="button" className="iconbtn" aria-label={'Editar ' + day(x.d)} onClick={() => setForm({ ...x })}>✎</button>
                <button type="button" className="iconbtn" aria-label={'Borrar ' + day(x.d)} onClick={() => {
                  if (!window.confirm('¿Borrar ' + x.w + ' ' + unit + ' del ' + day(x.d) + '?')) return
                  update(s => { s.liftLog = s.liftLog.filter(y => y.id !== x.id) })
                  if (form?.id === x.id) setForm(null)
                }}>✕</button>
              </div>
            ))}
          </div>
        )
      })}
      <div className="card">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 8 }}>
          {LIFTS.map(l => <span key={l.id} className="small"><span style={{ color: l.color }}>●</span> {l.name}</span>)}
        </div>
        <Chart series={series} unit={unit} />
      </div>
    </>
  )
}
