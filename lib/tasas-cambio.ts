// Tasas de cambio: la fuente, cómo se revisa su respuesta y la petición que
// usa el job del estado de cuenta mensual.
//
// /api/tipo-cambio usa la misma fuente y la misma revisión. El job pide directo
// porque corre sin sesión y esa ruta la exige.
import type { Tasas } from '@/lib/calculos-estado-cuenta'

/** Tasas relativas al USD, en la llave `usd` de la respuesta. */
export const URL_TASAS = 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json'
const TIEMPO_LIMITE_MS = 10_000
const INTENTOS = 2

export interface TipoCambio {
  /** día de las tasas, "YYYY-MM-DD" */
  fecha: string
  tasas: Tasas
}

/**
 * Se queda solo con las tasas que son números positivos. null si no queda
 * ninguna o si no es un objeto: así un error (`{}`, un texto) no se toma como
 * tasas válidas.
 */
export function leerTasas(valor: unknown): Tasas | null {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) return null

  const tasas: Tasas = {}
  for (const [moneda, tasa] of Object.entries(valor)) {
    if (typeof tasa === 'number' && Number.isFinite(tasa) && tasa > 0) tasas[moneda] = tasa
  }
  return Object.keys(tasas).length > 0 ? tasas : null
}

/** Revisa la respuesta: si cambia de formato es null, no una tasa inventada. */
export function leerTipoCambio(valor: unknown): TipoCambio | null {
  const v = valor as { date?: unknown; usd?: unknown } | null
  if (typeof v?.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v.date)) return null

  const tasas = leerTasas(v.usd)
  return tasas ? { fecha: v.date, tasas } : null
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
