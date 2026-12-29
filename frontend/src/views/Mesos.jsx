import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { exName } from '../lib/coach.js'
import { todayISO } from '../lib/format.ts'
import { doneSets, weekOf } from '../lib/meso.js'
import { Button } from '../components/ui.jsx'

const line = s => `${s.w ?? ''}×${s.r ?? ''}${s.rir != null ? ' @' + s.rir : ''}`
const box = { border: '1px solid var(--sep, #8884)', padding: 6, minWidth: 82, verticalAlign: 'top', textAlign: 'center' }
const sticky = { ...box, position: 'sticky', left: 0, background: 'var(--bg, Canvas)', textAlign: 'left', minWidth: 104 }

export default function Mesos() {
  const st = useStore(s => s.S)
  const update = useStore(s => s.update)
  const mesos = st.mesos || []
  const [mi, setMi] = useState(null)
  const [ri, setRi] = useState(0)
  const [sel, setSel] = useState(null) // { ex, week }
  const i = mi ?? mesos.length - 1
  const m = mesos[i], before = mesos[i - 1]
  const routine = st.routines[ri] || st.routines[0]
  const now = m ? weekOf(m, todayISO()) : 0

  const create = () => update(s => {
    const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
    const last = (s.mesos || []).at(-1)
    s.mesos = [...(s.mesos || []), {
      id: Date.now().toString(36), name: 'Mesociclo ' + (Math.max(0, ...(s.mesos || []).map(x => +x.name.split(' ')[1] || 0)) + 1),
      start: [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'),
      weeks: 6, plan: structuredClone(last?.plan || {}),
    }]
    setMi(null)
  })
  const setPlan = patch => update(s => {
    const p = (s.mesos[i].plan ||= {})
    const ex = (p[sel.ex] ||= {})
    ex[sel.week] = { ...ex[sel.week], ...patch }
  })
  const cur = sel && m?.plan?.[sel.ex]?.[sel.week]
  const weeks = m ? Array.from({ length: m.weeks }, (_, w) => w + 1) : []

  return (
    <div style={{ padding: 12 }}>
      <h1>Mesociclos</h1>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {m && <select value={i} onChange={e => { setMi(+e.target.value); setSel(null) }}>
          {mesos.map((x, k) => <option key={x.id} value={k}>{x.name}</option>)}
        </select>}
        <Button size="sm" onClick={create}>+ Nuevo mesociclo</Button>
        {m && <Button size="sm" style={{ color: 'var(--red)' }} onClick={() => {
          if (!window.confirm('¿Borrar ' + m.name + '? Los entrenos hechos no se borran.')) return
          update(s => { s.mesos = s.mesos.filter(x => x.id !== m.id) }); setMi(null); setSel(null)
        }}>Borrar</Button>}
        {m && <input type="date" aria-label="Inicio" value={m.start}
          onChange={e => e.target.value && update(s => { s.mesos[i].start = e.target.value })} />}
      </div>
      {!routine && <p>Crea primero tus rutinas en Inicio.</p>}
      {m && routine && <>
        <p><select value={ri} onChange={e => { setRi(+e.target.value); setSel(null) }}>
          {st.routines.map((r, k) => <option key={r.id} value={k}>{r.name}</option>)}
        </select></p>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ borderCollapse: 'collapse', fontSize: 13 }}>
            <thead><tr><th style={sticky}>Ejercicio</th>
              {weeks.map(w => <th key={w} style={{ ...box, color: w === now ? 'var(--accent)' : undefined }}>S{w}</th>)}
            </tr></thead>
            <tbody>{routine.ex.map(x => <tr key={x.id}>
              <td style={sticky}>{exName(x.id)}</td>
              {weeks.map(w => {
                const p = m.plan?.[x.id]?.[w]
                const done = doneSets(st, m, x.id, w)
                const old = before ? doneSets(st, before, x.id, w) : []
                const on = sel?.ex === x.id && sel.week === w
                return <td key={w} onClick={() => setSel({ ex: x.id, week: w })}
                  style={{ ...box, background: done.length ? 'color-mix(in srgb, var(--accent) 35%, transparent)' : undefined, outline: on ? '2px solid var(--accent)' : undefined }}>
                  {p?.off ? '—' : <>
                    {(p?.sets || p?.reps) && <small>{p.sets ? p.sets + ' s. ' : ''}{p.reps}<br /></small>}
                    {done.map((s, k) => <div key={k} title={s.note}>{line(s)}{s.note ? ' 📝' : ''}</div>)}
                    {old.length > 0 && <small style={{ opacity: .55 }}>antes<br />{old.map(line).join(', ')}</small>}
                  </>}
                </td>
              })}
            </tr>)}</tbody>
          </table>
        </div>
        {sel && <div style={{ marginTop: 12, display: 'grid', gap: 8 }}>
          <b>{exName(sel.ex)} · semana {sel.week}</b>
          <label>Series <input type="number" min="1" max="12" value={cur?.sets ?? ''} onChange={e => setPlan({ sets: Math.min(12, +e.target.value) || undefined })} /></label>
          <label>Rango por serie <input value={cur?.reps ?? ''} placeholder="5-7 / 8-10" onChange={e => setPlan({ reps: e.target.value })} /></label>
          <label><input type="checkbox" checked={!cur?.off} onChange={e => setPlan({ off: !e.target.checked })} /> Toca esta semana</label>
          {doneSets(st, m, sel.ex, sel.week).filter(s => s.note).map((s, k) => <small key={k}>📝 {line(s)}: {s.note}</small>)}
        </div>}
      </>}
    </div>
  )
}
