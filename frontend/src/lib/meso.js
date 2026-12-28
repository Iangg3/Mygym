// Mesociclos: bloques de N semanas sobre las rutinas. Lo hecho se lee de S.workouts;
// cada semana puede cambiar series y rango, o saltarse un ejercicio (plan[exId][semana]).
export const DAY = 86400000
export const weekOf = (m, iso) => Math.floor((Date.parse(iso) - Date.parse(m.start)) / DAY / 7) + 1
export const currentMeso = (st, iso) =>
  [...(st.mesos || [])].reverse().find(m => { const w = weekOf(m, iso); return w >= 1 && w <= m.weeks })

export function doneSets(st, m, exId, week) {
  return (st.workouts || [])
    .filter(w => weekOf(m, w.d) === week)
    .flatMap(w => (w.entries || []).filter(e => e.id === exId))
    .flatMap(e => (e.sets || []).filter(s => s.done))
}

// Último entreno con series hechas de este ejercicio (y del mismo día/rutina), que cumpla `when`.
function lastDone(st, e, when = () => true) {
  const same = x => x.id === e.id && (!e.rid || !x.rid || x.rid === e.rid) && (x.sets || []).some(s => s.done)
  return [...(st.workouts || [])].sort((a, b) => a.d.localeCompare(b.d)).reverse()
    .filter(when).flatMap(w => w.entries || []).find(same)
}
const warm = s => s.type === 'warmup' || s.phase === 'warmup' || s.warmup === true

// Series de hoy con los kg y reps de la misma semana del mesociclo anterior (si la hay) y el
// descanso de cada serie de la última vez.
function carry(st, e, iso) {
  const m = currentMeso(st, iso)
  const before = m && st.mesos[st.mesos.indexOf(m) - 1]
  const ref = before && lastDone(st, e, w => weekOf(before, w.d) === weekOf(m, iso))
  const last = ref || lastDone(st, e)
  if (!last || !e.sets) return e
  const seen = {}
  const sets = e.sets.map(s => {
    const k = warm(s), i = (seen[k] = (seen[k] ?? -1) + 1)
    const p = last.sets.filter(x => warm(x) === k)[i]
    if (!p) return s
    return { ...s, ...(ref && p.done ? { w: p.w, r: p.r } : {}), ...(p.restSec != null ? { restSec: p.restSec } : {}) }
  })
  return { ...e, sets }
}

export function applyMeso(st, entries, iso) {
  const m = currentMeso(st, iso)
  if (!m) return entries.map(e => carry(st, e, iso))
  const week = weekOf(m, iso)
  return entries.flatMap(e => {
    const p = m.plan?.[e.id]?.[week]
    if (p?.off) return []
    if (p?.reps) e = { ...e, range: p.reps }
    const n = p?.sets
    if (!n || !e.sets?.length) return [carry(st, e, iso)]
    const sets = Array.from({ length: n }, (_, i) => e.sets[i] || { ...e.sets[e.sets.length - 1], done: false })
    return [carry(st, { ...e, sets }, iso)]
  })
}
