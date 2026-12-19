// Cálculos del estado de cuenta mensual. Postgres agrupa los montos por moneda
// (estado_cuenta_por_moneda de 0013); aquí se convierten a la moneda del
// usuario con las mismas funciones que usa la app, para que el correo y las
// pantallas muestren el mismo número.
//
// Son funciones puras: no consultan Supabase ni las tasas.
import { progresoMetas, progresoPresupuestos } from '@/lib/progreso'
import { sumarPorTipo } from '@/lib/resumenes'
import type { EstadoCuenta } from '@/lib/estado-cuenta'

// no se importa de lib/transacciones porque ese archivo crea el cliente de
// Supabase del navegador, y esto corre en el servidor
const SIN_CATEGORIA = 'Sin categoría'

// lo que devuelve estado_cuenta_por_moneda
export interface EstadoCuentaPorMoneda {
  anio: number
  mes: number
  movimientos: number
  totales: { tipo: 'income' | 'expense'; monedaOrigen: string; total: number }[]
  gastos: { idCategoria: string | null; categoria: string | null; monedaOrigen: string; total: number }[]
  presupuestos: { idCategoria: string; categoria: string; limite: number; monedaOrigen: string }[]
  metas: { nombre: string; objetivo: number; actual: number; monedaOrigen: string; fechaLimite: string | null }[]
}

/** Tasas relativas al dólar con la moneda en minúsculas, ej. { gtq: 7.63 }. */
export type Tasas = Record<string, number>

/**
 * Devuelve la función que convierte a `destino`.
 *
 * Si hace falta una tasa y no está, lanza un error. En pantalla la app deja el
 * monto sin convertir, pero en un correo eso sería volver a mezclar monedas: es
 * mejor no mandarlo. Con una sola moneda nunca se usan las tasas.
 */
export function crearConvertir(
  tasas: Tasas | null,
  destino: string,
): (monto: number, monedaOrigen: string) => number {
  return (monto, monedaOrigen) => {
    if (monedaOrigen === destino) return monto
    const de = tasas?.[monedaOrigen.toLowerCase()]
    const a = tasas?.[destino.toLowerCase()]
    if (!de || !a) throw new Error(`Sin tipo de cambio de ${monedaOrigen} a ${destino}`)
    return (monto / de) * a
  }
}

/**
 * Nota del PDF con las tasas usadas, para que se entienda de dónde sale un
 * monto convertido. null si todo está en la moneda del usuario.
 */
export function notaTipoCambio(
  datos: EstadoCuentaPorMoneda,
  destino: string,
  convertir: (monto: number, monedaOrigen: string) => number,
  fechaTexto: string,
): string | null {
  const filas = [...datos.totales, ...datos.presupuestos, ...datos.metas]
  const monedas = Array.from(new Set(filas.map((f) => f.monedaOrigen))).filter((m) => m !== destino).sort()
  if (monedas.length === 0) return null

  // cifras significativas y no decimales fijos: 1 COP son 0.0022 GTQ, que con
  // dos decimales quedaría en 0.00
  const tasas = monedas.map((m) =>
    `1 ${m} = ${convertir(1, m).toLocaleString('es-GT', { maximumSignificantDigits: 4 })} ${destino}`)
  const lista = monedas.length === 1
    ? monedas[0]
    : `${monedas.slice(0, -1).join(', ')} y ${monedas[monedas.length - 1]}`
  return `Incluye montos en ${lista} convertidos a ${destino} con el tipo de cambio del ${fechaTexto} (${tasas.join(', ')}).`
}

/** Junta las monedas de cada dato y lo deja en la moneda del usuario. */
export function convertirEstadoCuenta(
  datos: EstadoCuentaPorMoneda,
  convertir: (monto: number, monedaOrigen: string) => number,
): EstadoCuenta {
  const { ingresos, gastos } = sumarPorTipo(datos.totales, convertir)

  // una categoría trae una fila por moneda: se convierten antes de sumarlas
  const porCategoria = new Map<string, number>()
  for (const g of datos.gastos) {
    const nombre = g.categoria ?? SIN_CATEGORIA
    porCategoria.set(nombre, (porCategoria.get(nombre) ?? 0) + convertir(g.total, g.monedaOrigen))
  }

  // los gastos sin categoría no cuentan para ningún presupuesto
  const gastosConCategoria = datos.gastos.flatMap((g) =>
    g.idCategoria ? [{ idCategoria: g.idCategoria, monedaOrigen: g.monedaOrigen, total: g.total }] : [])
  const presupuestos = progresoPresupuestos(
    datos.presupuestos.map((p) => ({ ...p, limiteMonthly: p.limite })),
    gastosConCategoria,
    convertir,
  )

  return {
    anio: datos.anio,
    mes: datos.mes,
    ingresos,
    gastos,
    balance: ingresos - gastos,
    movimientos: datos.movimientos,
    // se ordena aquí y no en Postgres: el orden depende del monto ya convertido
    categorias: Array.from(porCategoria, ([categoria, total]) => ({ categoria, total }))
      .sort((a, b) => b.total - a.total),
    presupuestos: presupuestos.map((p) => ({ categoria: p.categoria, limite: p.limite, gastado: p.gastado })),
    metas: progresoMetas(datos.metas, convertir).map((m) => ({
      nombre: m.nombre,
      objetivo: m.objetivoConvertido,
      actual: m.actualConvertido,
      fechaLimite: m.fechaLimite,
    })),
  }
}
