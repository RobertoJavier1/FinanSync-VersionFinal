// Tasas de cambio para el job del estado de cuenta mensual.
//
// Es la misma fuente que usa /api/tipo-cambio. Aquí se pide directo porque el
// job corre sin sesión y esa ruta la exige.
import type { Tasas } from '@/lib/calculos-estado-cuenta'

const URL_TASAS = 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json'
const TIEMPO_LIMITE_MS = 10_000
const INTENTOS = 2

export interface TipoCambio {
  /** día de las tasas, "YYYY-MM-DD" */
  fecha: string
  tasas: Tasas
}

/** Revisa la respuesta: si cambia de formato es null, no una tasa inventada. */
export function leerTipoCambio(valor: unknown): TipoCambio | null {
  const v = valor as { date?: unknown; usd?: unknown } | null
  if (typeof v?.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v.date)) return null
  if (typeof v.usd !== 'object' || v.usd === null) return null

  const tasas: Tasas = {}
  for (const [moneda, tasa] of Object.entries(v.usd)) {
    if (typeof tasa === 'number' && Number.isFinite(tasa) && tasa > 0) tasas[moneda] = tasa
  }
  return Object.keys(tasas).length > 0 ? { fecha: v.date, tasas } : null
}

/**
 * Pide las tasas, con un reintento. Devuelve null si no se pudo: quien usa una
 * sola moneda no las necesita, así que el envío sigue.
 */
export async function obtenerTipoCambio(): Promise<TipoCambio | null> {
  for (let intento = 1; intento <= INTENTOS; intento++) {
    try {
      const res = await fetch(URL_TASAS, {
        cache: 'no-store',
        signal: AbortSignal.timeout(TIEMPO_LIMITE_MS),
      })
      const leido = res.ok ? leerTipoCambio(await res.json()) : null
      if (leido) return leido
    } catch {
      // falla de red o tiempo agotado: se reintenta
    }
  }
  return null
}
