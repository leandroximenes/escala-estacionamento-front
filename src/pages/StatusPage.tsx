import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { getHealth, type Health } from '../api/client'
import './StatusPage.css'

type State =
  | { kind: 'loading' }
  | { kind: 'ready'; health: Health }
  | { kind: 'offline'; message: string }

const DB_LABEL: Record<Health['database'], { text: string; tone: string }> = {
  ok: { text: 'conectado', tone: 'ok' },
  unavailable: { text: 'fora do ar', tone: 'error' },
  not_configured: { text: 'não configurado', tone: 'warn' },
}

function StatusPage() {
  const [state, setState] = useState<State>({ kind: 'loading' })

  // Só atualiza o estado quando a resposta chega (assíncrono).
  const load = useCallback((signal?: AbortSignal) => {
    getHealth(signal)
      .then((health) => setState({ kind: 'ready', health }))
      .catch((err: unknown) => {
        if (signal?.aborted) return
        setState({ kind: 'offline', message: err instanceof Error ? err.message : String(err) })
      })
  }, [])

  // Primeira verificação ao abrir a tela (o estado inicial já é 'loading').
  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal)
    return () => controller.abort()
  }, [load])

  const recheck = () => {
    setState({ kind: 'loading' })
    load()
  }

  return (
    <main className="status-page">
      <Link className="back" to="/">
        ← Voltar
      </Link>
      <h1>Status do sistema</h1>

      <section className="status" aria-live="polite">
        {state.kind === 'loading' && <p>Verificando…</p>}

        {state.kind === 'offline' && (
          <dl>
            <dt>API</dt>
            <dd className="error">sem conexão</dd>
          </dl>
        )}

        {state.kind === 'ready' && (
          <dl>
            <dt>API</dt>
            <dd className="ok">no ar</dd>
            <dt>Banco</dt>
            <dd className={DB_LABEL[state.health.database].tone}>
              {DB_LABEL[state.health.database].text}
            </dd>
          </dl>
        )}

        <button type="button" onClick={recheck} disabled={state.kind === 'loading'}>
          Verificar de novo
        </button>
      </section>
    </main>
  )
}

export default StatusPage
