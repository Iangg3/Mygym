import { useStore } from '../store/useStore.js'
import { exName } from '../lib/coach.js'
import { useUI } from '../store/useUI.js'
import { exercisePicker } from '../sheets.jsx'
import { Button } from '../components/ui.jsx'
import LineChart from '../components/LineChart.jsx'

// kg máximos por entreno (solo series marcadas como hechas)
function pointsOf(S, id) {
  return (S.workouts || []).flatMap(w => {
    const kg = (w.entries || []).filter(e => e.id === id).flatMap(e => e.sets || []).filter(s => s.done && s.w > 0).map(s => +s.w)
    return kg.length ? [{ t: Date.parse(w.d), y: Math.max(...kg), d: w.d }] : []
  }).sort((a, b) => a.t - b.t)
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
      <div className="hdr"><div><h1>Gráficas</h1><div className="sub">Elige los ejercicios que quieras seguir</div></div></div>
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
