// Linhas da lista de disponibilidade. Regra da tela (não do backend): os
// eventos clássicos (celebrações de domingo) de um mesmo dia viram UMA linha,
// e marcá-la marca todos eles; cada evento especial tem a própria linha.
// A resposta continua sendo por evento (eventIds).

import type { ScheduleEvent } from '../api/client'
import { dayMonth, splitDateTime, weekdayDayMonth } from './scheduleFormat'

export type AvailabilityRow = {
  key: string
  kind: 'classic' | 'special'
  /** "Domingo, 06/12" (clássicos) ou o nome do evento (especial). */
  title: string
  /** "Celebrações · 07:30 às 13:30" ou "Domingo, 20/12 · 18:00 às 21:30". */
  hint: string
  eventIds: number[]
}

/** "18:00 às 21:30", ou "22:00 às 01:00 de 01/01" quando termina em outro dia. */
function timeRange(arrivesAt: string, leavesAt: string): string {
  const a = splitDateTime(arrivesAt)
  const l = splitDateTime(leavesAt)
  return l.date === a.date ? `${a.time} às ${l.time}` : `${a.time} às ${l.time} de ${dayMonth(l.date)}`
}

/**
 * Transforma os eventos em linhas, em ordem cronológica (pela primeira
 * chegada de cada linha). O horário de uma linha de clássicos vai da menor
 * chegada até a maior saída do dia.
 */
export function availabilityRows(events: ScheduleEvent[]): AvailabilityRow[] {
  const rows: (AvailabilityRow & { start: string })[] = []
  const classicByDay = new Map<string, ScheduleEvent[]>()

  for (const e of events) {
    if (!e.classic) {
      const day = splitDateTime(e.arrivesAt).date
      rows.push({
        key: `event-${e.id}`,
        kind: 'special',
        title: e.name,
        hint: `${weekdayDayMonth(day)} · ${timeRange(e.arrivesAt, e.leavesAt)}`,
        eventIds: [e.id],
        start: e.arrivesAt,
      })
      continue
    }
    const day = splitDateTime(e.arrivesAt).date
    classicByDay.set(day, [...(classicByDay.get(day) ?? []), e])
  }

  for (const [day, group] of classicByDay) {
    // As strings YYYY-MM-DDTHH:MM se comparam em ordem cronológica.
    const start = group.reduce((min, e) => (e.arrivesAt < min ? e.arrivesAt : min), group[0].arrivesAt)
    const end = group.reduce((max, e) => (e.leavesAt > max ? e.leavesAt : max), group[0].leavesAt)
    rows.push({
      key: `day-${day}`,
      kind: 'classic',
      title: weekdayDayMonth(day),
      hint: `${group.length > 1 ? 'Celebrações' : group[0].name} · ${timeRange(start, end)}`,
      eventIds: group.map((e) => e.id),
      start,
    })
  }

  rows.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0))
  return rows.map(({ start: _start, ...row }) => row)
}
