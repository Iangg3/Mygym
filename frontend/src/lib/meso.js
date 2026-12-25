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

export function applyMeso(st, entries, iso) {
  const m = currentMeso(st, iso)
  if (!m) return entries
  const week = weekOf(m, iso)
  return entries.flatMap(e => {
    const p = m.plan?.[e.id]?.[week]
    if (p?.off) return []
    if (p?.reps) e = { ...e, range: p.reps }
    const n = p?.sets
    if (!n || !e.sets?.length) return [e]
    const sets = Array.from({ length: n }, (_, i) => e.sets[i] || { ...e.sets[e.sets.length - 1], done: false })
    return [{ ...e, sets }]
  })
}
