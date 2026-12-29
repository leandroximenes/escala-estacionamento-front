// Cliente HTTP da API. Contrato: ../backend/openapi.yaml

const API_URL = import.meta.env.VITE_API_URL ?? ''

// --- Tipos (espelham o openapi.yaml) ---

export type Health = {
  status: 'ok' | 'degraded'
  database: 'ok' | 'unavailable' | 'not_configured'
}

export type Role = 'volunteer' | 'admin'
/** excused = dispensado: entra no app, mas não recebe o formulário nem é escalado. */
export type Status = 'active' | 'excused' | 'inactive'
/** Time de domingo preferido: 0 sem preferência, 1 (1º time) ou 2 (2º time). */
export type PreferredTeam = 0 | 1 | 2
export type Sex = 'male' | 'female'

/**
 * Pré-cadastrado: alguém da equipe que o admin carregou antes de a pessoa
 * entrar com o Google (hasLogin false, sem e-mail nem nome do Google).
 */
export type User = {
  id: number
  email: string | null
  name: string | null // nome do Google
  pictureUrl: string | null
  screenName: string | null // nome de exibição escolhido no cadastro
  birthDate: string | null // YYYY-MM-DD
  whatsapp: string | null // +55DDNNNNNNNNN, único entre os usuários
  sex: Sex | null
  canCoordinate: boolean // pode coordenar um time (marcado pelo admin)
  preferredTeam: PreferredTeam // só o admin altera
  hasLogin: boolean
  profileComplete: boolean
  role: Role
  status: Status
}

/** O que só as rotas de admin trazem. companionId: quem serve sempre junto, no mesmo time; 0 = ninguém. */
export type AdminUser = User & { companionId: number }

export type LoginResponse = {
  token: string
  expiresAt: string
  user: User
}

export type ProfileInput = {
  screenName: string
  birthDate: string
  whatsapp: string
  sex: Sex | ''
}

/** Dados do pré-cadastro achado pelo WhatsApp, para a pessoa conferir. */
export type RosterMatch = {
  screenName: string | null
  birthDate: string | null
  sex: Sex | null
}

/**
 * Alteração de papel, situação, "pode coordenar", preferência de time e/ou com quem serve junto
 * (PATCH /api/admin/users/{id}). Dispensar ou desativar também desfaz a dupla.
 */
export type AccessInput = {
  role?: Role
  status?: Status
  canCoordinate?: boolean
  preferredTeam?: PreferredTeam
  companionId?: number
}

// --- Meses da escala (só admin) ---

export type AnswerType = 'yes_no' | 'text'

export type Question = { id: number; text: string; answerType: AnswerType }

/**
 * Chegada e saída: data e hora locais, sem fuso e sem segundos (YYYY-MM-DDTHH:MM).
 * classic: celebração regular de domingo (vem dos botões pré-definidos).
 */
export type ScheduleEvent = { id: number; name: string; arrivesAt: string; leavesAt: string; classic: boolean }

/** Evento como o admin vê: com o tamanho do time (1–99, contando o coordenador). */
export type MonthEvent = ScheduleEvent & { minVolunteers: number; maxVolunteers: number }

export type MonthSummary = {
  id: number
  year: number
  month: number // 1–12
  votingStartsOn: string // YYYY-MM-DD
  votingEndsOn: string
  eventCount: number
  scheduleBuiltAt: string | null // quando a escala foi montada (RFC 3339, UTC); null = não montada
  scheduleIsDraft: boolean // montada, mas só os admins veem
}

export type Month = {
  id: number
  year: number
  month: number
  votingStartsOn: string
  votingEndsOn: string
  questions: Question[] // ordem de criação
  events: MonthEvent[] // pela chegada
}

/** Pergunta no formulário do mês: sem id = nova; com id = atualizar. */
export type QuestionInput = { id?: number; text: string; answerType: AnswerType }

export type MonthInput = {
  year: number
  month: number
  votingStartsOn: string
  votingEndsOn: string
  questions: QuestionInput[]
}

export type MonthUpdate = Omit<MonthInput, 'year' | 'month'>

export type EventInput = Omit<MonthEvent, 'id'>

// --- Disponibilidade (qualquer usuário logado) ---

/** upcoming: votação ainda não começou; open: aceita resposta; closed: encerrada. */
export type AvailabilityStatus = 'upcoming' | 'open' | 'closed'

export type AvailabilitySummary = {
  monthId: number
  year: number
  month: number
  votingStartsOn: string // YYYY-MM-DD
  votingEndsOn: string
  status: AvailabilityStatus
  answered: boolean // pelo usuário logado
}

/** yes_no: "yes" | "no"; text: texto livre. */
export type AvailabilityAnswer = { questionId: number; value: string }

export type AvailabilityResponse = {
  availableAll: boolean
  unavailableEventIds: number[] // eventos em que NÃO pode
  answers: AvailabilityAnswer[]
  updatedAt: string
}

export type AvailabilityForm = {
  monthId: number
  year: number
  month: number
  votingStartsOn: string
  votingEndsOn: string
  status: AvailabilityStatus
  events: ScheduleEvent[] // pela chegada
  questions: Question[]
  companionName: string | null // quem serve junto: a resposta vale para os dois
  response: AvailabilityResponse | null // null = ainda não respondeu
}

export type AvailabilityInput = {
  availableAll: boolean
  unavailableEventIds: number[]
  answers: AvailabilityAnswer[]
}

// --- Erros ---

/** Usuário ativo que ainda não respondeu um formulário em votação. */
export type PendingUser = {
  id: number
  name: string // nome de exibição ou, sem ele, o nome do Google
  pictureUrl: string | null
  whatsapp: string | null // +55DDNNNNNNNNN
}

/** Usuário ativo que ainda não finalizou o cadastro. */
export type IncompleteProfile = {
  id: number
  name: string
  pictureUrl: string | null
  whatsapp: string | null // null quando a pessoa entrou e ainda não informou
  hasLogin: boolean // false: pré-cadastrado que nunca entrou
}

/** Formulário com votação aberta hoje e quem falta responder (só admin). */
export type PendingMonth = {
  id: number
  year: number
  month: number
  votingStartsOn: string
  votingEndsOn: string
  pendingCount: number
  pending: PendingUser[] // ordem alfabética; vazio = todos responderam
}

export type ProfileField = keyof ProfileInput
export type ProfileFieldErrors = Partial<Record<ProfileField, 'required' | 'invalid' | 'in_use'>>

/**
 * Erros de validação por campo (nome do JSON → código). Perguntas do mês usam
 * a chave "questions.<posição>.<campo>".
 */
export type FieldErrors = Partial<Record<string, string>>

type ErrorBody = { error: string; fields?: FieldErrors }

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fields?: FieldErrors

  constructor(status: number, body?: ErrorBody) {
    super(body?.error ?? `HTTP ${status}`)
    this.status = status
    this.code = body?.error ?? 'unknown'
    this.fields = body?.fields
  }
}

// --- Token de sessão ---
// Fica no localStorage (não em cookie: front e back estão em sites diferentes
// e o Safari bloqueia cookies de terceiros). Veja o design da change add-google-login.

const TOKEN_KEY = 'session_token'

export const sessionToken = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

// Quem cuida do estado de login (AuthProvider) registra aqui o que fazer
// quando a API responde 401 para um token enviado.
let unauthorizedHandler: (() => void) | null = null

export function onUnauthorized(handler: (() => void) | null) {
  unauthorizedHandler = handler
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  signal?: AbortSignal
}

// apiFetch é a base das chamadas: injeta o token, serializa o JSON e
// transforma respostas de erro em ApiError.
async function apiFetch<T>(path: string, { method = 'GET', body, signal }: RequestOptions = {}): Promise<T> {
  const token = sessionToken.get()
  const headers: Record<string, string> = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  })

  if (res.ok) {
    return (res.status === 204 ? undefined : await res.json()) as T
  }

  const errorBody = (await res.json().catch(() => undefined)) as ErrorBody | undefined
  if (res.status === 401 && token) {
    // Sessão inválida ou expirada: descarta o token e avisa o app.
    sessionToken.clear()
    unauthorizedHandler?.()
  }
  throw new ApiError(res.status, errorBody)
}

// --- Chamadas ---

// O backend responde 503 com corpo JSON quando o banco está fora do ar,
// então o corpo é lido mesmo em status de erro.
export async function getHealth(signal?: AbortSignal): Promise<Health> {
  const res = await fetch(`${API_URL}/api/health`, { signal })
  if (res.status !== 200 && res.status !== 503) {
    throw new Error(`HTTP ${res.status}`)
  }
  return (await res.json()) as Health
}

/** Troca o ID token do Google por uma sessão do app e guarda o token. */
export async function loginWithGoogle(idToken: string): Promise<User> {
  const resp = await apiFetch<LoginResponse>('/api/auth/google', { method: 'POST', body: { idToken } })
  sessionToken.set(resp.token)
  return resp.user
}

export function getMe(signal?: AbortSignal): Promise<User> {
  return apiFetch<User>('/api/me', { signal })
}

/**
 * Grava o cadastro. Com o cadastro incompleto e o WhatsApp de um pré-cadastrado,
 * o backend junta os dois: o usuário devolvido pode ter outro id.
 * 409 whatsapp_in_use: o número é de outra pessoa.
 * 409 screen_name_in_use: outra pessoa já usa esse nome de exibição
 * (o backend ignora maiúsculas e acentos).
 */
export function updateProfile(input: ProfileInput): Promise<User> {
  return apiFetch<User>('/api/me', { method: 'PUT', body: input })
}

/** Pré-cadastro com esse WhatsApp, ou null quando não há (404). Só com cadastro incompleto. */
export async function findRosterMatch(whatsapp: string, signal?: AbortSignal): Promise<RosterMatch | null> {
  try {
    return await apiFetch<RosterMatch>(`/api/me/roster-match?whatsapp=${encodeURIComponent(whatsapp)}`, { signal })
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null
    throw err
  }
}

// --- Administração (só admin; o backend responde 403 para os demais) ---

export function listUsers(signal?: AbortSignal): Promise<AdminUser[]> {
  return apiFetch<AdminUser[]>('/api/admin/users', { signal })
}

/** 409 companion_taken: a pessoa escolhida já serve junto com outra. */
export function updateUserAccess(id: number, input: AccessInput): Promise<AdminUser> {
  return apiFetch<AdminUser>(`/api/admin/users/${id}`, { method: 'PATCH', body: input })
}

export function listMonths(signal?: AbortSignal): Promise<MonthSummary[]> {
  return apiFetch<MonthSummary[]>('/api/admin/months', { signal })
}

export function getMonth(id: number, signal?: AbortSignal): Promise<Month> {
  return apiFetch<Month>(`/api/admin/months/${id}`, { signal })
}

/** Cria o mês com as perguntas (tudo ou nada). 409 month_exists se já existir. */
export function createMonth(input: MonthInput): Promise<Month> {
  return apiFetch<Month>('/api/admin/months', { method: 'POST', body: input })
}

/** Altera votação e perguntas; pergunta não enviada fica como está. */
export function updateMonth(id: number, input: MonthUpdate): Promise<Month> {
  return apiFetch<Month>(`/api/admin/months/${id}`, { method: 'PUT', body: input })
}

export function createEvent(monthId: number, input: EventInput): Promise<ScheduleEvent> {
  return apiFetch<ScheduleEvent>(`/api/admin/months/${monthId}/events`, { method: 'POST', body: input })
}

export function updateEvent(monthId: number, eventId: number, input: EventInput): Promise<ScheduleEvent> {
  return apiFetch<ScheduleEvent>(`/api/admin/months/${monthId}/events/${eventId}`, { method: 'PUT', body: input })
}

export function listAvailability(signal?: AbortSignal): Promise<AvailabilitySummary[]> {
  return apiFetch<AvailabilitySummary[]>('/api/availability', { signal })
}

export function getAvailability(monthId: number, signal?: AbortSignal): Promise<AvailabilityForm> {
  return apiFetch<AvailabilityForm>(`/api/availability/${monthId}`, { signal })
}

/** Grava ou substitui a minha resposta. 409 voting_not_started / voting_closed fora da votação. */
export function saveAvailability(monthId: number, input: AvailabilityInput): Promise<AvailabilityForm> {
  return apiFetch<AvailabilityForm>(`/api/availability/${monthId}`, { method: 'PUT', body: input })
}

export type PendingList = {
  months: PendingMonth[]
  incompleteProfiles: IncompleteProfile[] // ordem alfabética
}

/** Formulários com votação aberta hoje, quem não respondeu e quem não finalizou o cadastro. Só admin. */
export function getPending(signal?: AbortSignal): Promise<PendingList> {
  return apiFetch<PendingList>('/api/admin/pending', { signal })
}

// --- Regras da escala (só admin) ---

/** Pessoa citada numa regra, ou autor da última alteração, com o nome de exibição atual. */
export type Person = { id: number; name: string }

/**
 * Regra da escala. `text` guarda as menções como `@[id]`; `mentions` traz essas
 * pessoas com o nome atual, para a tela trocar `@[id]` por `@Nome`.
 */
export type Rule = {
  id: number
  text: string
  mentions: Person[]
  nextScheduleOnly: boolean // true = só para a próxima escala; false = geral
  active: boolean
  updatedAt: string // RFC 3339 em UTC, com segundos
  updatedBy: Person
}

export type RulesList = { rules: Rule[] } // ordem de criação, ativas e inativas

/** Erros de `fields.text` na criação e na edição. */
export type RuleTextError = 'required' | 'too_long' | 'unknown_user'

export type RuleInput = { text: string; nextScheduleOnly: boolean }

export function listRules(signal?: AbortSignal): Promise<RulesList> {
  return apiFetch<RulesList>('/api/admin/rules', { signal })
}

export function createRule(input: RuleInput): Promise<Rule> {
  return apiFetch<Rule>('/api/admin/rules', { method: 'POST', body: input })
}

export function updateRule(id: number, input: RuleInput): Promise<Rule> {
  return apiFetch<Rule>(`/api/admin/rules/${id}`, { method: 'PUT', body: input })
}

/** Desativa ou reativa. Regras nunca são apagadas. */
export function setRuleActive(id: number, active: boolean): Promise<Rule> {
  return apiFetch<Rule>(`/api/admin/rules/${id}`, { method: 'PATCH', body: { active } })
}

// --- Pessoas para menções (qualquer usuário logado) ---

/** Pessoa que pode ser citada com @: só id, nome e foto. */
export type MentionPerson = { id: number; name: string; pictureUrl: string | null }

/** Usuários ativos com nome, em ordem alfabética, para as menções @. */
export async function getPeople(signal?: AbortSignal): Promise<MentionPerson[]> {
  const res = await apiFetch<{ people: MentionPerson[] }>('/api/people', { signal })
  return res.people
}

// --- Gerar escala: passo a passo (só admin) ---

/** Usuário ativo sem resposta ao formulário (inclui cadastro incompleto). */
export type NotAnsweredUser = { id: number; name: string; pictureUrl: string | null }

/** Página 1: quem não respondeu, em ordem alfabética. */
export async function getNotAnswered(monthId: number, signal?: AbortSignal): Promise<NotAnsweredUser[]> {
  const res = await apiFetch<{ people: NotAnsweredUser[] }>(`/api/admin/schedule/${monthId}/pending`, { signal })
  return res.people
}

/** Grava "não posso" em todos os eventos para quem não respondeu (409 already_answered se já respondeu). */
export function markUnavailable(monthId: number, userId: number): Promise<void> {
  return apiFetch<void>(`/api/admin/schedule/${monthId}/pending/${userId}/unavailable`, { method: 'POST' })
}

/** Página 2: evento com quantos podem e quantos desses podem coordenar. */
export type EventAvailability = ScheduleEvent & { available: number; canCoordinate: number }

export async function getEventAvailability(monthId: number, signal?: AbortSignal): Promise<EventAvailability[]> {
  const res = await apiFetch<{ events: EventAvailability[] }>(`/api/admin/schedule/${monthId}/availability`, { signal })
  return res.events
}

export type AlgorithmKind = 'base' | 'complement'
export type AlgorithmStatus = 'generating' | 'failed' | 'active' | 'retired'

/** Uma versão do algoritmo. source só vem na lista de versões. */
export type AlgorithmVersion = {
  id: number
  kind: AlgorithmKind
  status: AlgorithmStatus
  signature: string
  baseId: number | null
  rules: { id: number; text: string }[]
  reason: string
  failure: string | null
  promptVersion: string
  model: string
  createdBy: Person
  createdAt: string
  finishedAt: string | null
  source?: string
}

/** Versão para a assinatura das regras atuais; version null = nunca gerada. */
export type VersionState = { signature: string; version: AlgorithmVersion | null }

/** A única ação da página 3. */
/** built: o formulário tem a escala montada e fica com as versões usadas nela. imported e manual: escala sem algoritmo, feita fora do app ou à mão. */
export type AlgorithmAction = 'built' | 'imported' | 'manual' | 'generate_base' | 'generate_complement' | 'generating' | 'ready'

export type AlgorithmState = {
  action: AlgorithmAction
  aiConfigured: boolean
  generalRules: Rule[]
  temporaryRules: Rule[]
  base: VersionState
  complement: VersionState | null // null = sem regras temporárias
  running: AlgorithmVersion | null
}

/** Página 3: regras × algoritmo do formulário (com a escala montada, as versões usadas nela). */
export function getAlgorithmState(monthId: number, signal?: AbortSignal): Promise<AlgorithmState> {
  return apiFetch<AlgorithmState>(`/api/admin/schedule/${monthId}/algorithm`, { signal })
}

/** Começa a gerar o que falta (roda em segundo plano). Erros: 409 generation_running / nothing_to_generate / schedule_built, 503 ai_not_configured. */
export function generateAlgorithm(monthId: number): Promise<AlgorithmState> {
  return apiFetch<AlgorithmState>(`/api/admin/schedule/${monthId}/algorithm`, { method: 'POST' })
}

/** Evento do formulário com o time do rascunho. coordinatorId: null = ninguém coordena. */
export type DraftEvent = MonthEvent & { people: Person[]; coordinatorId: number | null }

/** baseId null = sem algoritmo: montada à mão (manual) ou importada, feita fora do app. */
export type DraftSource = {
  baseId: number | null
  complementId: number | null
  manual: boolean
  isDraft: boolean // rascunho: só os admins veem; false = oficial
  generatedBy: Person
  generatedAt: string
}

/** Grupo de quem ficou fora: dispensado, cadastro incompleto, "não posso" em tudo, não respondeu, ou podia e não foi escalado. */
export type LeftOutGroup =
  | 'excused'
  | 'incomplete'
  | 'unavailable_all'
  | 'not_answered'
  | 'companion_unavailable' // podia, mas quem serve junto não
  | 'not_scheduled'

export type LeftOutPerson = { id: number; name: string; group: LeftOutGroup; companionName: string | null }

/** Escala do formulário, rascunho ou oficial, pela chegada. source null = não montada. leftOut: ativos e dispensados fora, em ordem alfabética. */
export type ScheduleDraft = { events: DraftEvent[]; source: DraftSource | null; leftOut: LeftOutPerson[] }

export type BuildError = { message: string; ruleId: number | null; eventId: number | null; personIds: number[] }

export type BuildResult = { ok: boolean; errors: BuildError[]; draft: ScheduleDraft }

/** Página 4: roda o algoritmo (sem gastar tokens). Erros: 409 algorithm_not_ready / schedule_built (o mês já tem escala). */
export function buildSchedule(monthId: number): Promise<BuildResult> {
  return apiFetch<BuildResult>(`/api/admin/schedule/${monthId}/build`, { method: 'POST' })
}

export function getScheduleDraft(monthId: number, signal?: AbortSignal): Promise<ScheduleDraft> {
  return apiFetch<ScheduleDraft>(`/api/admin/schedule/${monthId}/draft`, { signal })
}

/** Começa a escala à mão: um rascunho com os times vazios. Erros: 409 schedule_built / no_events. */
export function createManualSchedule(monthId: number): Promise<ScheduleDraft> {
  return apiFetch<ScheduleDraft>(`/api/admin/schedule/${monthId}/manual`, { method: 'POST' })
}

/** Mostra a escala a todos, sem volta. Erro: 409 schedule_not_built. */
export function makeScheduleOfficial(monthId: number): Promise<ScheduleDraft> {
  return apiFetch<ScheduleDraft>(`/api/admin/schedule/${monthId}/official`, { method: 'POST' })
}

/** Exclui o rascunho e os times; o mês volta a não ter escala. Erros: 409 schedule_not_built / schedule_official. */
export function deleteScheduleDraft(monthId: number): Promise<void> {
  return apiFetch<void>(`/api/admin/schedule/${monthId}/draft`, { method: 'DELETE' })
}

/** Evento com o time escalado. finished: já passou do horário de saída. */
export type TeamEvent = {
  id: number
  name: string
  arrivesAt: string // YYYY-MM-DDTHH:MM
  leavesAt: string
  minVolunteers: number // do formulário; só informa
  people: Person[]
  coordinatorId: number | null
  finished: boolean
}

/** "Trocar escala": dias em que o usuário está escalado, pela chegada, até 24 horas depois da saída. */
export async function getMySchedule(signal?: AbortSignal): Promise<TeamEvent[]> {
  const res = await apiFetch<{ events: TeamEvent[] }>('/api/me/schedule', { signal })
  return res.events
}

/** Mês com a escala oficial: todos os eventos, pela chegada. */
export type BuiltMonth = { year: number; month: number; events: TeamEvent[] }

/** Todos os meses com escala oficial, em ordem cronológica. current: mês de hoje em Brasília, montado ou não. */
export type MonthSchedule = { current: { year: number; month: number }; months: BuiltMonth[] }

export function getMonthSchedule(signal?: AbortSignal): Promise<MonthSchedule> {
  return apiFetch<MonthSchedule>('/api/schedule', { signal })
}

// --- Trocas da escala ---

/** Pessoa com o contato, para combinar a troca. */
export type SwapPerson = {
  id: number
  name: string
  pictureUrl: string | null
  whatsapp: string | null // +55DDNNNNNNNNN
}

export type SwapEvent = { id: number; name: string; arrivesAt: string; leavesAt: string }

/** cover: quem pode ir no meu lugar, na ordem da tela. events: outros eventos do mês e quem pode trocar comigo. */
export type SwapOptions = { cover: SwapPerson[]; events: (SwapEvent & { people: SwapPerson[] })[] }

/** closed: encerrado pelo sistema, porque a escala mudou. */
export type SwapStatus = 'open' | 'accepted' | 'refused' | 'cancelled' | 'closed'

export type Swap = {
  id: number
  status: SwapStatus
  requester: SwapPerson
  target: SwapPerson
  fromEvent: SwapEvent // do solicitante
  toEvent: SwapEvent | null // da outra pessoa; null = ela só vai no lugar dele
  createdAt: string
}

/** received: abertos, feitos a mim. sent: os meus, abertos ou decididos que ainda não vi. */
export type MySwaps = { received: Swap[]; sent: Swap[] }

export type SwapInput = { fromEventId: number; targetId: number; toEventId: number | null }

/** Erros: 409 not_scheduled, event_started. */
export function getSwapOptions(eventId: number, signal?: AbortSignal): Promise<SwapOptions> {
  return apiFetch<SwapOptions>(`/api/swaps/options?eventId=${eventId}`, { signal })
}

export function getMySwaps(signal?: AbortSignal): Promise<MySwaps> {
  return apiFetch<MySwaps>('/api/swaps', { signal })
}

/** Erros: 409 swap_open, target_unavailable, event_started, not_scheduled. */
export function createSwap(input: SwapInput): Promise<Swap> {
  return apiFetch<Swap>('/api/swaps', { method: 'POST', body: input })
}

/** accept e refuse: quem recebeu. cancel e seen: quem pediu. Erros: 409 swap_closed, swap_outdated. */
export function actOnSwap(id: number, action: 'accept' | 'refuse' | 'cancel' | 'seen'): Promise<void> {
  return apiFetch<void>(`/api/swaps/${id}/${action}`, { method: 'POST' })
}

/** Pedidos abertos de todos. Só admin. */
export async function getOpenSwaps(signal?: AbortSignal): Promise<Swap[]> {
  const res = await apiFetch<{ swaps: Swap[] }>('/api/admin/swaps', { signal })
  return res.swaps
}

/** O admin decide no lugar da pessoa. Erros: 409 swap_closed, swap_outdated. */
export function decideSwapAsAdmin(id: number, action: 'accept' | 'refuse'): Promise<void> {
  return apiFetch<void>(`/api/admin/swaps/${id}/${action}`, { method: 'POST' })
}

// --- Editar time (só admin) ---

export type EventRef = { id: number; name: string; arrivesAt: string; leavesAt: string }

/** Integrante. otherEvents: outros eventos do mês em que a pessoa serve. */
export type TeamPerson = Person & { canCoordinate: boolean; companionName: string | null; otherEvents: EventRef[] }

/** Quem pode entrar. blocked, answered e profileComplete só informam: o admin decide. */
export type TeamCandidate = Person & {
  blocked: boolean // marcou que não pode neste evento
  answered: boolean // respondeu o formulário do mês
  profileComplete: boolean // terminou o cadastro
  canCoordinate: boolean
  companionName: string | null // quem serve junto; só informa
  otherEvents: EventRef[]
}

/** candidates: ativos, mesmo sem terminar o cadastro, de fora do time, primeiro quem não serve no mês. */
export type EventTeam = {
  monthId: number
  event: EventRef
  minVolunteers: number // do formulário; só informa
  people: TeamPerson[]
  coordinatorId: number | null
  candidates: TeamCandidate[]
}

export type MonthEventRef = EventRef & { monthId: number }

/** Erros desta e das próximas: 404, 409 schedule_not_built, event_finished, person_unavailable, already_in_team, not_in_team. */
export function getEventTeam(eventId: number, signal?: AbortSignal): Promise<EventTeam> {
  return apiFetch<EventTeam>(`/api/admin/events/${eventId}/team`, { signal })
}

export function addToTeam(eventId: number, userId: number): Promise<void> {
  return apiFetch<void>(`/api/admin/events/${eventId}/team`, { method: 'POST', body: { userId } })
}

export function removeFromTeam(eventId: number, userId: number): Promise<void> {
  return apiFetch<void>(`/api/admin/events/${eventId}/team/${userId}`, { method: 'DELETE' })
}

/** userId entra no lugar de outId. Com swapEventId, outId vai para esse evento, no lugar de userId. */
export function replaceInTeam(
  eventId: number,
  outId: number,
  userId: number,
  swapEventId: number | null,
): Promise<void> {
  return apiFetch<void>(`/api/admin/events/${eventId}/team/${outId}/replace`, {
    method: 'POST',
    body: { userId, swapEventId },
  })
}

/** null = ninguém coordena. */
export function setTeamCoordinator(eventId: number, userId: number | null): Promise<void> {
  return apiFetch<void>(`/api/admin/events/${eventId}/team/coordinator`, { method: 'PUT', body: { userId } })
}

/** Eventos de escalas montadas que não terminaram e não têm coordenador. */
export async function getTeamsWithoutCoordinator(signal?: AbortSignal): Promise<MonthEventRef[]> {
  const res = await apiFetch<{ events: MonthEventRef[] }>('/api/admin/teams-without-coordinator', { signal })
  return res.events
}

// --- Tema do app ---

/** Tema em vigor (sem login). Pode ser um que esta versão do app ainda não tem. */
export async function getTheme(signal?: AbortSignal): Promise<string> {
  const res = await apiFetch<{ theme: string }>('/api/theme', { signal })
  return res.theme
}

/** Aplica um tema para todos. Só admin. Erro: 400 invalid_theme. */
export async function applyTheme(theme: string): Promise<void> {
  await apiFetch<{ theme: string }>('/api/admin/theme', { method: 'PUT', body: { theme } })
}

/** Encerra a sessão no backend. O token local é apagado mesmo se a chamada falhar. */
export async function logout(): Promise<void> {
  try {
    await apiFetch<void>('/api/auth/session', { method: 'DELETE' })
  } finally {
    sessionToken.clear()
  }
}
