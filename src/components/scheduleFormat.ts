// Formatação de datas e horários dos meses da escala. Tudo é "de parede"
// (sem fuso): as strings da API são tratadas como texto, e o Date só é usado
// para descobrir o dia da semana e somar dias, sempre em UTC.

/** Primeiro ano oferecido para os meses da escala. */
export const FIRST_SCHEDULE_YEAR = 2026

/** 2026, 12 → "2026-12" (chave de mês/ano). */
export const yearMonthKey = (year: number, month: number) => `${year}-${String(month).padStart(2, '0')}`

export const MONTH_NAMES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
]

export const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

const pad = (n: number) => String(n).padStart(2, '0')

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** 2026, 12 → "Dezembro de 2026" */
export const monthTitle = (year: number, month: number) => `${capitalize(MONTH_NAMES[month - 1])} de ${year}`

export const toISODate = (year: number, month: number, day: number) => `${year}-${pad(month)}-${pad(day)}`

const utc = (iso: string) => new Date(`${iso}T00:00:00Z`)

/** Dia da semana de uma data YYYY-MM-DD (0 = domingo). */
export const weekday = (iso: string) => utc(iso).getUTCDay()

/** Soma dias a uma data YYYY-MM-DD. */
export function addDays(iso: string, days: number): string {
  const d = utc(iso)
  d.setUTCDate(d.getUTCDate() + days)
  return toISODate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate())
}

export const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate()

/** "2026-11-24" → "24/11/2026" */
export function shortDate(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

/** "2026-11-24" → "24/11" */
export const dayMonth = (iso: string) => shortDate(iso).slice(0, 5)

/** "2026-12-06" → "Domingo, 06/12" */
export const weekdayDayMonth = (iso: string) => `${capitalize(WEEKDAYS[weekday(iso)])}, ${dayMonth(iso)}`

/** Evento no meio de uma frase: "domingo, 06/12 às 07:30" */
export const eventWhen = ({ arrivesAt }: { arrivesAt: string }) =>
  `${WEEKDAYS[weekday(arrivesAt.slice(0, 10))]}, ${dayMonth(arrivesAt.slice(0, 10))} às ${arrivesAt.slice(11, 16)}`

/** Agora em Brasília, como os horários dos eventos ("2026-12-06T07:30"): dá para comparar como texto. */
export const brasiliaNow = () =>
  // O formato sueco é o ISO com espaço: "2026-12-06 07:30".
  new Date()
    .toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })
    .replace(' ', 'T')

/** "2026-12-06" → "domingo, 6" */
export const dayLabel = (iso: string) => `${WEEKDAYS[weekday(iso)]}, ${Number(iso.slice(8, 10))}`

/** Votação padrão do mês: do dia 1º − 7 até o dia 1º − 1 (a semana antes do mês). */
export function defaultVoting(year: number, month: number) {
  const first = toISODate(year, month, 1)
  return { votingStartsOn: addDays(first, -7), votingEndsOn: addDays(first, -1) }
}

/** "2026-12-31T22:00" → { date: "2026-12-31", time: "22:00" } */
export function splitDateTime(value: string) {
  return { date: value.slice(0, 10), time: value.slice(11, 16) }
}

/** Data local do aparelho (YYYY-MM-DD) de um instante RFC 3339: 22h de Brasília continua no mesmo dia. */
export function localDate(instant: string): string {
  const d = new Date(instant)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Agrupa os eventos (já em ordem de chegada) por dia: [["2026-10-04", [...]], ...]. */
export function groupByDay<T extends { arrivesAt: string }>(events: T[]): [string, T[]][] {
  const days = new Map<string, T[]>()
  for (const ev of events) {
    const day = ev.arrivesAt.slice(0, 10)
    days.set(day, [...(days.get(day) ?? []), ev])
  }
  return [...days]
}
