// Menções nas regras da escala. O backend guarda "@[12]"; a tela mostra
// "@Beto Parreira". Este módulo faz a conversão nos dois sentidos.

/** Pessoa mencionada durante a edição, na ordem em que foi escolhida. */
export type MentionChoice = { id: number; name: string }

/** Pedaço do texto para exibir: texto comum ou menção (em destaque). */
export type RuleSegment = { kind: 'text'; text: string } | { kind: 'mention'; id: number; name: string }

const STORED = /@\[(\d+)\]/g

/** Tamanho máximo do texto de uma regra (ou proposta), em caracteres. */
export const RULE_MAX_LENGTH = 1000

/** Mensagens dos erros do texto de uma regra (ou proposta), como a API os devolve. */
export const RULE_TEXT_ERRORS: Record<'required' | 'too_long' | 'unknown_user', string> = {
  required: 'Escreva a regra.',
  too_long: 'A regra passou de 1.000 caracteres.',
  unknown_user: 'Uma das pessoas citadas não existe mais. Apague a menção e escolha de novo na lista.',
}

/**
 * Quebra o texto gravado em pedaços, trocando `@[id]` pelo nome atual.
 * Um id sem nome na lista (não deveria acontecer) fica como está.
 */
export function ruleSegments(text: string, mentions: { id: number; name: string }[]): RuleSegment[] {
  const names = new Map(mentions.map((m) => [m.id, m.name]))
  const out: RuleSegment[] = []
  let last = 0
  for (const match of text.matchAll(STORED)) {
    const id = Number(match[1])
    const name = names.get(id)
    if (name === undefined) continue
    if (match.index > last) out.push({ kind: 'text', text: text.slice(last, match.index) })
    out.push({ kind: 'mention', id, name })
    last = match.index + match[0].length
  }
  if (last < text.length) out.push({ kind: 'text', text: text.slice(last) })
  return out
}

/**
 * Prepara uma regra gravada para o editor: `@[id]` vira `@Nome`, e cada
 * menção entra na lista de escolhas, na ordem do texto (assim dois homônimos
 * voltam para os ids certos ao salvar).
 */
export function toEditable(text: string, mentions: { id: number; name: string }[]): {
  text: string
  choices: MentionChoice[]
} {
  const choices: MentionChoice[] = []
  const editable = ruleSegments(text, mentions)
    .map((s) => {
      if (s.kind === 'text') return s.text
      choices.push({ id: s.id, name: s.name })
      return `@${s.name}`
    })
    .join('')
  return { text: editable, choices }
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Converte o texto do editor para o formato gravado: cada `@Nome` escolhido
 * que ainda está no texto vira `@[id]`. Menções apagadas somem sozinhas, e um
 * `@Nome` digitado sem escolher na lista fica como texto.
 *
 * - Nomes mais longos são testados primeiro ("@Renan P." antes de "@Renan").
 * - O nome precisa terminar ali: "@Renan" não pega o começo de "@Renanzinho".
 * - Homônimos: a 1ª ocorrência do nome vai para a 1ª pessoa escolhida com
 *   ele, a 2ª para a 2ª, e assim por diante.
 */
export function toStored(text: string, choices: MentionChoice[]): string {
  const byName = new Map<string, number[]>()
  for (const c of choices) byName.set(c.name, [...(byName.get(c.name) ?? []), c.id])
  if (byName.size === 0) return text

  const names = [...byName.keys()].sort((a, b) => b.length - a.length).map(escapeRegExp)
  // \p{L}\p{N}: letra ou número de qualquer idioma (flag u), inclusive acentos.
  const re = new RegExp(`@(${names.join('|')})(?![\\p{L}\\p{N}])`, 'gu')
  const used = new Map<string, number>()
  return text.replace(re, (_, name: string) => {
    const ids = byName.get(name)!
    const n = used.get(name) ?? 0
    used.set(name, n + 1)
    return `@[${ids[Math.min(n, ids.length - 1)]}]`
  })
}

/** Tamanho como o backend conta: em caracteres (não em unidades UTF-16), sem os espaços das pontas. */
export function ruleLength(stored: string): number {
  return [...stored.trim()].length
}

/** Minúsculas e sem acento, para filtrar a lista de pessoas ("joao" acha "João"). */
export function normalize(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR')
}

/**
 * Pessoas cujo nome tem o texto buscado no começo de alguma palavra, sem
 * diferença de maiúsculas e acentos: "le" e "Le" acham "Leandro Ximenes" e
 * "xim" também, mas "and" não. Quem começa pelo texto vem primeiro, e depois
 * a ordem alfabética.
 */
export function matchPeople<T>(people: T[], nameOf: (p: T) => string, query: string): T[] {
  const q = normalize(query).trim()
  return people
    .map((p) => {
      const name = normalize(nameOf(p))
      const rank = name.startsWith(q) ? 0 : name.includes(` ${q}`) ? 1 : -1
      return { p, name, rank }
    })
    .filter((m) => m.rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name, 'pt-BR'))
    .map((m) => m.p)
}

/**
 * Se o cursor está logo depois de um `@` sendo digitado, devolve onde ele
 * começa e o que já foi digitado depois dele (que pode ter espaço: "@Beto Pa").
 * O `@` precisa estar no começo ou depois de espaço/pontuação, e a busca para
 * na quebra de linha.
 */
export function mentionQuery(text: string, caret: number): { start: number; query: string } | null {
  const before = text.slice(0, caret)
  const at = before.lastIndexOf('@')
  if (at < 0) return null
  const query = before.slice(at + 1)
  if (query.length > 30 || /[\n@[]/.test(query)) return null
  if (at > 0 && /[\p{L}\p{N}]/u.test(before[at - 1])) return null // e-mail, por exemplo
  return { start: at, query }
}
