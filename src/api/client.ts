// Cliente HTTP da API. Contrato: ../backend/openapi.yaml

const API_URL = import.meta.env.VITE_API_URL ?? ''

export type Health = {
  status: 'ok' | 'degraded'
  database: 'ok' | 'unavailable' | 'not_configured'
}

// O backend responde 503 com corpo JSON quando o banco está fora do ar,
// então o corpo é lido mesmo em status de erro.
export async function getHealth(signal?: AbortSignal): Promise<Health> {
  const res = await fetch(`${API_URL}/api/health`, { signal })
  if (res.status !== 200 && res.status !== 503) {
    throw new Error(`HTTP ${res.status}`)
  }
  return (await res.json()) as Health
}
