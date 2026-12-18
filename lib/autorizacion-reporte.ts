// Partes puras del job del estado de cuenta mensual (/api/reportes/mensual):
// comparar el token compartido y leer el mes que se pide. Están aquí y no en la
// ruta para poder probarlas sin levantar el servidor.
import { createHash, timingSafeEqual } from 'node:crypto'

/**
 * Compara el token de la cabecera x-cron-token con el configurado sin que el
 * tiempo de la comparación dependa de cuántos caracteres coinciden. `===` se
 * detiene en el primer carácter distinto, y midiendo eso se podría adivinar el
 * token de a poco. Se comparan los hash porque timingSafeEqual exige dos
 * buffers del mismo largo, y así tampoco se revela el largo del token.
 */
export function tokensIguales(recibido: string, esperado: string): boolean {
  const a = createHash('sha256').update(recibido).digest()
  const b = createHash('sha256').update(esperado).digest()
  return timingSafeEqual(a, b)
}

export type Periodo =
  | { ok: true; anio: number; mes: number }
  | { ok: false; error: string }

// años que tiene sentido reportar; fuera de esto es un error de quien llama
const ANIO_MINIMO = 2000
const ANIO_MAXIMO = 2100

/**
 * Lee ?anio= y ?mes= de la URL. El que no viene usa el del mes que acaba de
 * cerrar. Si viene, tiene que ser un entero válido: antes `Number(...) || x`
 * dejaba pasar mes=13, que fallaba dentro de Postgres (make_date) para cada
 * usuario y terminaba en un 500.
 */
export function periodoDelReporte(
  params: URLSearchParams,
  porDefecto: { anio: number; mes: number },
): Periodo {
  const textoAnio = params.get('anio')
  const textoMes = params.get('mes')

  const anio = textoAnio ? entero(textoAnio) : porDefecto.anio
  const mes = textoMes ? entero(textoMes) : porDefecto.mes

  if (anio === null || anio < ANIO_MINIMO || anio > ANIO_MAXIMO) {
    return { ok: false, error: `anio debe ser un entero entre ${ANIO_MINIMO} y ${ANIO_MAXIMO}` }
  }
  if (mes === null || mes < 1 || mes > 12) {
    return { ok: false, error: 'mes debe ser un entero entre 1 y 12' }
  }
  return { ok: true, anio, mes }
}

// solo dígitos: "3.5", "1e1", " 3" o "-1" no son un mes
function entero(texto: string): number | null {
  return /^\d+$/.test(texto) ? Number(texto) : null
}
