import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import {
  ApiError,
  buildSchedule,
  createManualSchedule,
  deleteScheduleDraft,
  generateAlgorithm,
  getAlgorithmState,
  getEventAvailability,
  getMonth,
  getNotAnswered,
  getScheduleDraft,
  makeScheduleOfficial,
  markUnavailable,
  type AlgorithmState,
  type BuildResult,
  type DraftEvent,
  type LeftOutGroup,
  type LeftOutPerson,
  type EventAvailability,
  type NotAnsweredUser,
  type Rule,
  type ScheduleDraft,
  type ScheduleEvent,
} from "../api/client";
import { useAuth } from "../auth/AuthContext";
import Avatar from "../components/Avatar";
import ConfirmDialog from "../components/ConfirmDialog";
import PageHeader from "../components/PageHeader";
import RadioOptions from "../components/RadioOptions";
import RuleText from "../components/RuleText";
import {
  brasiliaNow,
  localDate,
  monthTitle,
  shortDate,
  weekdayDayMonth,
} from "../components/scheduleFormat";
import TeamDays from "../components/TeamDays";
import WizardSteps, {
  type BuildMethod,
  type WizardProgress,
} from "../components/WizardSteps";
import "./AdminPage.css";
import "./MonthsPage.css";
import "./ScheduleWizardPage.css";

const LAST_STEP = 4;

/** Enquanto o algoritmo está sendo gerado, a página 3 consulta o estado neste intervalo. */
const POLL_MS = 5000;

const when = (ev: ScheduleEvent) =>
  `${weekdayDayMonth(ev.arrivesAt.slice(0, 10))}, ${ev.arrivesAt.slice(11, 16)}`;

/** Trata 403 (não é admin) levando para a home; devolve true se tratou. */
function useForbidden() {
  const navigate = useNavigate();
  return useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 403) {
        navigate("/", { replace: true });
        return true;
      }
      return false;
    },
    [navigate],
  );
}

/** Já houve trabalho no algoritmo que pede a página 3: uma geração em andamento ou uma que falhou. */
function algorithmInProgress(state: AlgorithmState) {
  if (state.action === "generating") return true;
  return [state.base, state.complement].some(
    (v) => v?.version?.status === "failed",
  );
}

/** /escala/:monthId: passo a passo de 4 páginas para gerar a escala do formulário. */
function ScheduleWizardPage() {
  const { monthId } = useParams();
  const id = Number(monthId);
  const [params, setParams] = useSearchParams();
  // Sem ?p= na URL (vindo da lista), a etapa ainda não foi decidida.
  const chosen = params.has("p");
  const step = Math.min(
    Math.max(Number(params.get("p")) || 1, 1),
    LAST_STEP,
  );
  const goTo = useCallback(
    (p: number) => setParams({ p: String(p) }, { replace: true }),
    [setParams],
  );
  const forbidden = useForbidden();

  const [method, setMethod] = useState<BuildMethod>("algorithm");

  // Abre onde o trabalho parou: rascunho manual → página 3, onde ele é
  // preenchido; escala já montada de outra forma → página 4; algoritmo
  // gerando, ou a última geração falhou → página 3; senão (inclusive sem
  // nenhum algoritmo ainda, começando do zero), do começo.
  useEffect(() => {
    if (chosen) return;
    const ctrl = new AbortController();
    Promise.all([
      getScheduleDraft(id, ctrl.signal),
      getAlgorithmState(id, ctrl.signal),
    ])
      .then(([{ source }, state]) => {
        if (source) goTo(source.manual && source.isDraft ? 3 : 4);
        else goTo(algorithmInProgress(state) ? 3 : 1);
      })
      .catch((err: unknown) => {
        if (!ctrl.signal.aborted && !forbidden(err)) goTo(1);
      });
    return () => ctrl.abort();
  }, [chosen, id, goTo, forbidden]);

  // A situação das etapas, conferida a cada troca de página. Se falhar, a barra
  // só fica sem os "feito": cada página mostra o próprio erro.
  const [progress, setProgress] = useState<WizardProgress | null>(null);
  const loadProgress = useCallback(
    (signal?: AbortSignal) =>
      Promise.all([
        getNotAnswered(id, signal),
        getAlgorithmState(id, signal),
        getScheduleDraft(id, signal),
      ])
        .then(([pending, { action }, { source }]) =>
          setProgress({
            answered: pending.length === 0,
            ready: action === "ready",
            built: source !== null,
            draft: source !== null && source.isDraft,
            imported:
              source !== null && source.baseId === null && !source.manual,
            manual: source !== null && source.manual,
          }),
        )
        .catch(() => undefined),
    [id],
  );
  useEffect(() => {
    const ctrl = new AbortController();
    void loadProgress(ctrl.signal);
    return () => ctrl.abort();
  }, [step, loadProgress]);

  const [title, setTitle] = useState("");
  useEffect(() => {
    const ctrl = new AbortController();
    getMonth(id, ctrl.signal)
      .then((m) => setTitle(monthTitle(m.year, m.month)))
      .catch((err: unknown) => {
        if (!ctrl.signal.aborted) forbidden(err);
      });
    return () => ctrl.abort();
  }, [id, forbidden]);

  return (
    <main className="sched wiz">
      <PageHeader title="Gerar escala" backTo="/escala" />
      {title && <h2 className="sched-title">{title}</h2>}

      {!chosen && <p className="sched-muted">Carregando…</p>}

      {chosen && (
        <>
          <WizardSteps
            current={step}
            progress={progress}
            method={method}
            onSelect={goTo}
          />

          {step === 1 && <NotAnsweredStep monthId={id} onChange={loadProgress} />}
          {step === 2 && <AvailabilityStep monthId={id} />}
          {step === 3 && (
            <AssemblyStep
              monthId={id}
              method={method}
              onMethod={setMethod}
              onChange={loadProgress}
            />
          )}
          {step === 4 && (
            <ResultStep
              monthId={id}
              method={method}
              onBack={() => goTo(3)}
              onChange={loadProgress}
              onDeleted={() => {
                setMethod("algorithm");
                goTo(3);
              }}
            />
          )}

          <div className="wiz-nav">
            {step > 1 ? (
              <button
                type="button"
                className="button-secondary"
                onClick={() => goTo(step - 1)}
              >
                ‹ Anterior
              </button>
            ) : (
              <span />
            )}
            {step < LAST_STEP && (
              <button
                type="button"
                className="button-primary"
                onClick={() => goTo(step + 1)}
              >
                Próximo ›
              </button>
            )}
          </div>
        </>
      )}
    </main>
  );
}

// --- Página 1 ---

function NotAnsweredStep({
  monthId,
  onChange,
}: {
  monthId: number;
  onChange: () => void;
}) {
  const forbidden = useForbidden();
  const [people, setPeople] = useState<NotAnsweredUser[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const ctrl = new AbortController();
    getNotAnswered(monthId, ctrl.signal)
      .then(setPeople)
      .catch((err: unknown) => {
        if (!ctrl.signal.aborted && !forbidden(err)) setLoadError(true);
      });
    return () => ctrl.abort();
  }, [monthId, forbidden]);

  const mark = async (u: NotAnsweredUser) => {
    setBusy(u.id);
    setError("");
    try {
      await markUnavailable(monthId, u.id);
      setPeople((list) => list?.filter((p) => p.id !== u.id) ?? null);
      // Quem serve junto também foi marcado: a lista do servidor já vem sem os
      // dois. Se a busca falhar, a marcação continua valendo.
      getNotAnswered(monthId).then(setPeople, () => undefined);
    } catch (err) {
      if (err instanceof ApiError && err.code === "already_answered") {
        // Respondeu enquanto a lista estava aberta: só sai da lista.
        setPeople((list) => list?.filter((p) => p.id !== u.id) ?? null);
      } else {
        setError(`Não foi possível marcar ${u.name}. Tente de novo.`);
      }
    } finally {
      setBusy(null);
      onChange();
    }
  };

  return (
    <section className="wiz-page" aria-labelledby="wiz-p1">
      <h2 id="wiz-p1" className="wiz-page-title">
        Quem não respondeu
      </h2>
      {loadError && (
        <p className="sched-error" role="alert">
          Não foi possível carregar a lista. Tente de novo.
        </p>
      )}
      {!people && !loadError && <p className="sched-muted">Carregando…</p>}
      {people?.length === 0 && <p className="wiz-done">Todos responderam ✓</p>}
      {people && people.length > 0 && (
        <>
          <p className="sched-muted">
            “Não pode” marca a pessoa como indisponível em todos os eventos. Se
            a votação estiver aberta, ela ainda pode mudar a resposta. Vale
            também para quem serve junto com ela.
          </p>
          {error && (
            <p className="sched-error" role="alert">
              {error}
            </p>
          )}
          <ul className="admin-list">
            {people.map((u) => (
              <li key={u.id} className="admin-user">
                <Avatar user={u} size={44} />
                <div className="admin-user-text">
                  <span className="admin-user-name">{u.name}</span>
                </div>
                <button
                  type="button"
                  className="button-secondary wiz-row-button"
                  onClick={() => mark(u)}
                  disabled={busy !== null}
                  aria-label={`Marcar ${u.name} como indisponível em todos os eventos`}
                >
                  {busy === u.id ? "…" : "Não pode"}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

// --- Página 2 ---

function AvailabilityStep({ monthId }: { monthId: number }) {
  const forbidden = useForbidden();
  const [events, setEvents] = useState<EventAvailability[] | null>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    getEventAvailability(monthId, ctrl.signal)
      .then(setEvents)
      .catch((err: unknown) => {
        if (!ctrl.signal.aborted && !forbidden(err)) setLoadError(true);
      });
    return () => ctrl.abort();
  }, [monthId, forbidden]);

  return (
    <section className="wiz-page" aria-labelledby="wiz-p2">
      <h2 id="wiz-p2" className="wiz-page-title">
        Disponíveis por evento
      </h2>
      {loadError && (
        <p className="sched-error" role="alert">
          Não foi possível carregar os números. Tente de novo.
        </p>
      )}
      {!events && !loadError && <p className="sched-muted">Carregando…</p>}
      {events?.length === 0 && (
        <p className="sched-muted">O formulário não tem eventos.</p>
      )}
      {events && events.length > 0 && (
        <ul className="wiz-list">
          {events.map((ev) => (
            <li key={ev.id} className="wiz-row">
              <span className="sched-item-text">
                <span className="sched-item-name">{ev.name}</span>
                <span className="sched-item-hint">{when(ev)}</span>
              </span>
              <span className="wiz-stat">
                <strong>{ev.available}</strong> disponíveis
              </span>
              <span className="wiz-stat">
                <strong>{ev.canCoordinate}</strong> coordenam
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// --- Página 3 ---

/** Os times do rascunho ou da escala oficial; com `from`, cada evento tem "Editar" e volta para cá. */
function DraftTeams({
  events,
  from,
}: {
  events: DraftEvent[];
  from?: "montagem" | "resultado";
}) {
  const { state } = useAuth();
  const now = brasiliaNow();
  return (
    <TeamDays
      events={events.map((ev) => ({ ...ev, finished: ev.leavesAt <= now }))}
      userId={state.status === "authenticated" ? state.user.id : 0}
      editTo={from && ((id) => `/ajustar-escala/${id}?de=${from}`)}
    />
  );
}

const DRAFT_ERRORS: Record<string, string> = {
  schedule_not_built: "Outro admin já excluiu este rascunho.",
  schedule_official: "Outro admin já tornou esta escala oficial.",
};

const MANUAL_ERRORS: Record<string, string> = {
  no_events:
    "O formulário deste mês não tem eventos. Crie os eventos antes de montar a escala.",
  schedule_built: "A escala deste mês já foi montada por outro admin.",
};

/**
 * Página 3: muda conforme o mês. Sem escala, pergunta como montar e mostra só
 * o caminho escolhido; com um rascunho manual, é onde os times são preenchidos.
 */
function AssemblyStep({
  monthId,
  method,
  onMethod,
  onChange,
}: {
  monthId: number;
  method: BuildMethod;
  onMethod: (method: BuildMethod) => void;
  onChange: () => void;
}) {
  const forbidden = useForbidden();
  const [draft, setDraft] = useState<ScheduleDraft | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [starting, setStarting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(
    (signal?: AbortSignal) =>
      getScheduleDraft(monthId, signal)
        .then(setDraft)
        .catch((err: unknown) => {
          if (!signal?.aborted && !forbidden(err)) setLoadError(true);
        }),
    [monthId, forbidden],
  );
  useEffect(() => {
    const ctrl = new AbortController();
    void load(ctrl.signal);
    return () => ctrl.abort();
  }, [load]);

  const start = async () => {
    setStarting(true);
    setError("");
    try {
      setDraft(await createManualSchedule(monthId));
    } catch (err) {
      if (forbidden(err)) return;
      const code = err instanceof ApiError ? err.code : "";
      setError(
        MANUAL_ERRORS[code] ?? "Não foi possível começar. Tente de novo.",
      );
      if (code === "schedule_built") await load();
    } finally {
      setStarting(false);
      onChange();
    }
  };

  const source = draft?.source;
  const other: BuildMethod = source?.manual ? "algorithm" : "manual";
  const otherName = other === "manual" ? "manual" : "algoritmo";

  /** Exclui o rascunho: sem escala, a página volta a perguntar como montar, já no outro caminho. */
  const switchMethod = async () => {
    setConfirming(false);
    setSwitching(true);
    setError("");
    try {
      await deleteScheduleDraft(monthId);
      onMethod(other);
      await load();
    } catch (err) {
      if (forbidden(err)) return;
      const known = err instanceof ApiError && DRAFT_ERRORS[err.code];
      setError(known || "Não foi possível excluir o rascunho. Tente de novo.");
      if (known) await load();
    } finally {
      setSwitching(false);
      onChange();
    }
  };

  return (
    <section className="wiz-page" aria-labelledby="wiz-p3">
      <h2 id="wiz-p3" className="wiz-page-title">
        Montagem
      </h2>
      {loadError && (
        <p className="sched-error" role="alert">
          Não foi possível carregar a escala. Tente de novo.
        </p>
      )}
      {!draft && !loadError && <p className="sched-muted">Carregando…</p>}

      {draft && !source && (
        <div className="wiz-method">
          <p id="wiz-method" className="wiz-panel-title">
            Como montar esta escala?
          </p>
          <RadioOptions
            options={[
              { value: "algorithm", label: "Algoritmo" },
              { value: "manual", label: "Manual" },
            ]}
            value={method}
            onChange={(m) => {
              setError("");
              onMethod(m);
            }}
            labelledBy="wiz-method"
          />
        </div>
      )}
      {error && (
        <p className="sched-error" role="alert">
          {error}
        </p>
      )}

      {draft && !source && method === "manual" && (
        <div className="wiz-panel">
          <p className="wiz-panel-title">✍️ Montar à mão</p>
          <p className="sched-muted">
            Os times começam vazios, e você escolhe quem serve em cada evento.
            Só os admins veem a escala até você torná-la oficial.
          </p>
          <button
            type="button"
            className="button-primary"
            onClick={start}
            disabled={starting}
          >
            {starting ? "Começando…" : "Começar a montar"}
          </button>
        </div>
      )}

      {source?.isDraft && (
        <div className="wiz-warning" role="note">
          <p>
            ⚠️ Para trocar a forma de montagem para {otherName}, é preciso excluir
            este rascunho. Os times serão perdidos.
          </p>
          <button
            type="button"
            className="button-secondary"
            disabled={switching}
            onClick={() => setConfirming(true)}
          >
            {switching ? "Excluindo…" : `Trocar forma de montagem para ${otherName}`}
          </button>
          <ConfirmDialog
            open={confirming}
            title={`Trocar forma de montagem para ${otherName}?`}
            message="O rascunho será excluído, e todos os times deste mês serão perdidos."
            confirmLabel="Excluir e trocar"
            danger
            onConfirm={() => void switchMethod()}
            onCancel={() => setConfirming(false)}
          />
        </div>
      )}

      {draft && source?.manual && source.isDraft && (
        <>
          <div className="wiz-panel wiz-panel-draft">
            <p className="wiz-panel-title">✍️ Rascunho manual</p>
            <p className="sched-muted">
              Só os admins veem esta escala. Preencha os times e toque em
              “Próximo” para torná-la oficial.
            </p>
          </div>
          <DraftTeams events={draft.events} from="montagem" />
        </>
      )}
      {source?.manual && !source.isDraft && (
        <div className="wiz-panel wiz-panel-ok">
          <p className="wiz-panel-title">✓ Escala montada à mão</p>
          <p className="sched-muted">
            Para mudar um time, use “Ajustar escala”, no menu.
          </p>
        </div>
      )}

      {draft && (source ? !source.manual : method === "algorithm") && (
        <AlgorithmStep monthId={monthId} onGenerated={onChange} />
      )}
    </section>
  );
}

function RuleList({
  title,
  hint,
  rules,
}: {
  title: string;
  hint: string;
  rules: Rule[];
}) {
  return (
    <div className="sched-section">
      <div>
        <h3 className="wiz-subtitle">{title}</h3>
        <p className="sched-item-hint wiz-hint">{hint}</p>
      </div>
      {rules.length === 0 ? (
        <p className="sched-muted">Nenhuma.</p>
      ) : (
        <ul className="wiz-rules">
          {rules.map((r) => (
            <li key={r.id}>
              <RuleText text={r.text} mentions={r.mentions} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const GENERATE_ERRORS: Record<string, string> = {
  ai_not_configured:
    "O servidor está sem a chave da IA. Não dá para gerar o algoritmo agora.",
  generation_running: "Já existe uma geração em andamento.",
  nothing_to_generate: "O algoritmo já está pronto.",
  schedule_built:
    "A escala deste mês já foi montada: ela fica com o algoritmo que usou.",
};

function AlgorithmStep({
  monthId,
  onGenerated,
}: {
  monthId: number;
  onGenerated: () => void;
}) {
  const forbidden = useForbidden();
  const [state, setState] = useState<AlgorithmState | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(
    (signal?: AbortSignal) =>
      getAlgorithmState(monthId, signal)
        .then((s) => {
          setState(s);
          setLoadError(false);
        })
        .catch((err: unknown) => {
          if (!signal?.aborted && !forbidden(err)) setLoadError(true);
        }),
    [forbidden, monthId],
  );

  useEffect(() => {
    const ctrl = new AbortController();
    load(ctrl.signal);
    return () => ctrl.abort();
  }, [load]);

  // Gerando: consulta de novo até terminar (o admin pode sair e voltar depois).
  const generating = state?.action === "generating";
  useEffect(() => {
    if (!generating) return;
    const ctrl = new AbortController();
    const timer = setInterval(() => load(ctrl.signal), POLL_MS);
    return () => {
      clearInterval(timer);
      ctrl.abort();
      onGenerated(); // terminou (ou saiu da página)
    };
  }, [generating, load, onGenerated]);

  const generate = async () => {
    setStarting(true);
    setError("");
    try {
      setState(await generateAlgorithm(monthId));
    } catch (err) {
      if (forbidden(err)) return;
      const code = err instanceof ApiError ? err.code : "";
      setError(
        GENERATE_ERRORS[code] ??
          "Não foi possível começar a geração. Tente de novo.",
      );
      load();
    } finally {
      setStarting(false);
    }
  };

  return (
    <>
      {loadError && (
        <p className="sched-error" role="alert">
          Não foi possível carregar o estado do algoritmo. Tente de novo.
        </p>
      )}
      {!state && !loadError && <p className="sched-muted">Carregando…</p>}
      {state && (
        <>
          <AlgorithmPanel
            state={state}
            starting={starting}
            onGenerate={generate}
          />
          {error && (
            <p className="sched-error" role="alert">
              {error}
            </p>
          )}
          {state.action !== "imported" && (
            <section className="sched-card">
              <RuleList
                title="Valem sempre"
                hint="Formam o algoritmo base"
                rules={state.generalRules}
              />
              <RuleList
                title="Só nesta escala"
                hint="Formam o complemento deste mês"
                rules={state.temporaryRules}
              />
            </section>
          )}
        </>
      )}
    </>
  );
}

type PanelProps = {
  state: AlgorithmState;
  starting: boolean;
  onGenerate: () => void;
};

/**
 * O quadro do algoritmo. Só tem botão quando há algo a gerar; para avançar,
 * o "Próximo ›" da barra do passo a passo.
 */
function AlgorithmPanel({ state, starting, onGenerate }: PanelProps) {
  const { action } = state;

  if (action === "generating") {
    const what =
      state.running?.kind === "complement" ? "o complemento" : "o algoritmo";
    return (
      <div className="wiz-panel" role="status">
        <p className="wiz-panel-title">🤖 Gerando {what}…</p>
        <p className="sched-muted">
          Leva alguns minutos. Você pode sair desta página: a geração continua.
        </p>
      </div>
    );
  }

  if (action === "built") {
    const v = state.base.version;
    return (
      <div className="wiz-panel wiz-panel-ok">
        <p className="wiz-panel-title">✓ Escala montada com este algoritmo</p>
        {v && (
          <p className="sched-muted">
            Versão {v.id}, de {shortDate(localDate(v.createdAt))}
          </p>
        )}
      </div>
    );
  }

  if (action === "imported") {
    return (
      <div className="wiz-panel wiz-panel-ok">
        <p className="wiz-panel-title">✓ Escala importada</p>
        <p className="sched-muted">
          Foi feita fora do app, sem o algoritmo.
        </p>
      </div>
    );
  }

  if (action === "ready") {
    return (
      <div className="wiz-panel wiz-panel-ok">
        <p className="wiz-panel-title">✓ Algoritmo pronto</p>
        <p className="sched-muted">Montar a escala agora não tem custo.</p>
      </div>
    );
  }

  const complement = action === "generate_complement";
  const current = complement ? state.complement?.version : state.base.version;
  const failed = current?.status === "failed";
  const text = complement
    ? "As regras temporárias deste mês ainda não têm complemento do algoritmo."
    : state.base.version
      ? "As regras gerais mudaram desde o último algoritmo."
      : "Ainda não existe algoritmo para as regras gerais.";
  const label = failed
    ? "Tentar de novo"
    : complement
      ? "Gerar complemento"
      : "Gerar algoritmo";

  return (
    <div className={`wiz-panel${failed ? " wiz-panel-error" : ""}`}>
      <p className="wiz-panel-title">
        {failed ? "✕ A última geração falhou" : `🤖 ${text}`}
      </p>
      {failed && <p className="wiz-failure">{current?.failure}</p>}
      {!state.aiConfigured ? (
        <p className="sched-error">
          O servidor está sem a chave da IA. Não dá para gerar o algoritmo
          agora.
        </p>
      ) : (
        <button
          type="button"
          className="button-primary"
          onClick={onGenerate}
          disabled={starting}
        >
          {starting ? "Começando…" : label}
        </button>
      )}
    </div>
  );
}

// --- Página 4 ---

/** O que falta no rascunho, para avisar (sem impedir) antes de torná-lo oficial. */
function missingWarnings(events: DraftEvent[]) {
  const now = brasiliaNow();
  const open = events.filter((ev) => ev.leavesAt > now);
  const below = open.filter((ev) => ev.people.length < ev.minVolunteers).length;
  const leaderless = open.filter((ev) => ev.coordinatorId === null).length;
  const count = (n: number) => `${n} ${n === 1 ? "evento" : "eventos"}`;
  return [
    ...(below > 0 ? [`⚠️ ${count(below)} abaixo do mínimo de pessoas.`] : []),
    ...(leaderless > 0 ? [`⚠️ ${count(leaderless)} sem coordenador.`] : []),
  ];
}

function ResultStep({
  monthId,
  method,
  onBack,
  onChange,
  onDeleted,
}: {
  monthId: number;
  method: BuildMethod;
  onBack: () => void;
  onChange: () => void;
  onDeleted: () => void;
}) {
  const forbidden = useForbidden();
  const [draft, setDraft] = useState<ScheduleDraft | null>(null);
  const [result, setResult] = useState<BuildResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState<"official" | "delete" | null>(
    null,
  );
  const [notReady, setNotReady] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(
    (signal?: AbortSignal) =>
      getScheduleDraft(monthId, signal)
        .then(setDraft)
        .catch((err: unknown) => {
          if (!signal?.aborted && !forbidden(err))
            setError("Não foi possível carregar a escala. Tente de novo.");
        }),
    [monthId, forbidden],
  );
  useEffect(() => {
    const ctrl = new AbortController();
    void load(ctrl.signal);
    return () => ctrl.abort();
  }, [load]);

  const build = async () => {
    setBusy(true);
    setError("");
    setNotReady(false);
    try {
      const res = await buildSchedule(monthId);
      setResult(res);
      setDraft(res.draft);
      onChange();
    } catch (err) {
      if (forbidden(err)) return;
      const code = err instanceof ApiError ? err.code : "";
      if (code === "algorithm_not_ready") setNotReady(true);
      else if (code === "schedule_built") {
        setError("A escala deste mês já foi montada por outro admin.");
        await load();
        onChange();
      } else setError("Não foi possível montar a escala. Tente de novo.");
    } finally {
      setBusy(false);
    }
  };

  /** Tornar oficial ou excluir. Num 409, outro admin mudou a escala: recarrega. */
  const change = async (action: () => Promise<void>) => {
    setConfirming(null);
    setResult(null);
    setError("");
    setBusy(true);
    try {
      await action();
    } catch (err) {
      if (forbidden(err)) return;
      const known = err instanceof ApiError && DRAFT_ERRORS[err.code];
      setError(known || "Não foi possível salvar. Tente de novo.");
      if (known) await load();
    } finally {
      setBusy(false);
      onChange();
    }
  };
  const makeOfficial = () =>
    change(async () => setDraft(await makeScheduleOfficial(monthId)));
  const remove = () =>
    change(async () => {
      await deleteScheduleDraft(monthId);
      onDeleted();
    });

  const source = draft?.source;

  return (
    <section className="wiz-page" aria-labelledby="wiz-p4">
      <h2 id="wiz-p4" className="wiz-page-title">
        Resultado
      </h2>

      {result?.ok && (
        <div className="wiz-panel wiz-panel-ok" role="status">
          <p className="wiz-panel-title">✓ Escala montada</p>
        </div>
      )}
      {result && !result.ok && (
        <div className="wiz-panel wiz-panel-error" role="alert">
          <p className="wiz-panel-title">✕ Não foi possível montar a escala</p>
          <ul className="wiz-errors">
            {result.errors.map((e, i) => (
              <li key={i}>{e.message}</li>
            ))}
          </ul>
          <p className="sched-muted">Nenhuma escala foi gravada.</p>
        </div>
      )}
      {notReady && (
        <div className="wiz-panel wiz-panel-error" role="alert">
          <p className="wiz-panel-title">O algoritmo ainda não está pronto</p>
          <button type="button" className="button-secondary" onClick={onBack}>
            ‹ Ver o algoritmo
          </button>
        </div>
      )}
      {error && (
        <p className="sched-error" role="alert">
          {error}
        </p>
      )}

      {draft && !source && method === "algorithm" && (
        <button
          type="button"
          className="button-primary"
          onClick={build}
          disabled={busy}
        >
          {busy ? "Montando…" : "Montar a escala"}
        </button>
      )}
      {draft && !source && method === "manual" && (
        <div className="wiz-panel">
          <p className="wiz-panel-title">A escala ainda não foi começada</p>
          <p className="sched-muted">
            Na “Montagem”, toque em “Começar a montar”.
          </p>
          <button type="button" className="button-secondary" onClick={onBack}>
            ‹ Ir para a Montagem
          </button>
        </div>
      )}

      {draft && source && (
        <>
          {source.isDraft ? (
            <div className="wiz-panel wiz-panel-draft">
              <p>
                <span className="sched-badge sched-badge-draft">Rascunho</span>
              </p>
              <p className="sched-muted">Só os admins veem esta escala.</p>
              <button
                type="button"
                className="button-primary"
                disabled={busy}
                onClick={() => setConfirming("official")}
              >
                Tornar oficial
              </button>
              <button
                type="button"
                className="button-secondary button-remove"
                disabled={busy}
                onClick={() => setConfirming("delete")}
              >
                Excluir rascunho
              </button>
            </div>
          ) : (
            <div className="wiz-panel wiz-panel-ok">
              <p>
                <span className="sched-badge sched-badge-built">Oficial</span>
              </p>
              <p className="sched-muted">
                Todos veem esta escala. Para mudar um time, use “Ajustar
                escala”, no menu.
              </p>
            </div>
          )}
          <DraftTeams
            events={draft.events}
            from={source.isDraft ? "resultado" : undefined}
          />
          <LeftOut people={draft.leftOut ?? []} />

          <ConfirmDialog
            open={confirming === "official"}
            title="Tornar a escala oficial?"
            message={[
              ...missingWarnings(draft.events),
              "Todos passam a ver a escala, e ela não volta a ser rascunho. Os times ainda podem mudar em “Ajustar escala”.",
            ]}
            confirmLabel="Tornar oficial"
            onConfirm={() => void makeOfficial()}
            onCancel={() => setConfirming(null)}
          />
          <ConfirmDialog
            open={confirming === "delete"}
            title="Excluir o rascunho?"
            message="Todos os times deste mês serão perdidos. Depois, você pode montar a escala de novo, pelo algoritmo ou à mão."
            confirmLabel="Excluir"
            danger
            onConfirm={() => void remove()}
            onCancel={() => setConfirming(null)}
          />
        </>
      )}
    </section>
  );
}

/**
 * Grupos de quem ficou fora, na ordem em que interessam ao admin. Quem não
 * foi escalado e quem não pôde em nenhum evento ficam juntos: o app ainda não
 * sabe o motivo de cada um (folga, indisponível, regra). Os dispensados pelo
 * admin vêm por último.
 */
const LEFT_OUT_GROUPS: { groups: LeftOutGroup[]; title?: string }[] = [
  { groups: ["not_scheduled", "unavailable_all"] }, // sem subtítulo: é o "Fora da escala" da seção
  { groups: ["companion_unavailable"], title: "O par não pôde servir" },
  { groups: ["not_answered"], title: "Não responderam" },
  { groups: ["incomplete"], title: "Não terminaram o cadastro" },
  { groups: ["excused"], title: "Dispensados" },
];

function LeftOut({ people }: { people: LeftOutPerson[] }) {
  return (
    <section className="sched-card">
      <h3 className="wiz-subtitle">Fora da escala ({people.length})</h3>
      {people.length === 0 && (
        <p className="sched-muted">
          Todos os voluntários ativos estão na escala.
        </p>
      )}
      {LEFT_OUT_GROUPS.map(({ groups, title }) => {
        const list = people.filter((p) => groups.includes(p.group));
        if (list.length === 0) return null;
        return (
          <div key={groups.join()} className="wiz-day">
            {title && (
              <h4 className="wiz-day-title">
                {title} ({list.length})
              </h4>
            )}
            <ul className="wiz-chips">
              {list.map((p) => (
                <li key={p.id} className="wiz-chip wiz-chip-out">
                  {p.name}
                  {p.group === "companion_unavailable" &&
                    ` (com ${p.companionName})`}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}

export default ScheduleWizardPage;
