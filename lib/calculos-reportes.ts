// Cálculos de la página de Reportes. Postgres agrupa por mes, tipo y moneda
// (reporte_comparativa_mensual y reporte_promedio_categoria de 0003); aquí se
// convierte cada fila a la moneda activa y se juntan las monedas.
// Son funciones puras (reciben `convertir`), como las de lib/progreso.ts.

import type { FilaComparativaMensual, FilaPromedioCategoria } from '@/lib/reportes'

type Convertir = (monto: number, monedaOrigen: string) => number

export type VistaComparativa = 'mensual' | 'anual'

export interface PeriodoComparativa {
  anio: number
  mes: number // en la vista anual queda el mes de la primera fila del año; no se usa
  ingresos: number
  gastos: number
}

export interface PromedioCategoria {
  categoria: string
  promedio: number
  total: number
}

// agrupa la comparativa por mes o por año y la ordena de la fecha más vieja a
// la más nueva. Se ordena con números: como texto, "2026-10" quedaría antes
// de "2026-9"
export function comparativaPorPeriodo(
  filas: FilaComparativaMensual[],
  vista: VistaComparativa,
  convertir: Convertir,
): PeriodoComparativa[] {
  const acc = new Map<string, PeriodoComparativa>()

  for (const f of filas) {
    const key = vista === 'mensual' ? `${f.anio}-${f.mes}` : `${f.anio}`
    const entry = acc.get(key) ?? { anio: f.anio, mes: f.mes, ingresos: 0, gastos: 0 }
    const monto = convertir(f.total, f.monedaOrigen)
    if (f.tipo === 'income') entry.ingresos += monto
    else entry.gastos += monto
    acc.set(key, entry)
  }

  return Array.from(acc.values())
    .sort((a, b) => a.anio - b.anio || (vista === 'mensual' ? a.mes - b.mes : 0))
    .map((v) => ({
      ...v,
      ingresos: Math.round(v.ingresos * 100) / 100,
      gastos: Math.round(v.gastos * 100) / 100,
    }))
}

// junta las filas de promedio por categoría entre monedas distintas, de mayor
// a menor promedio
export function promediosPorCategoria(
  filas: FilaPromedioCategoria[],
  convertir: Convertir,
): PromedioCategoria[] {
  const acc = new Map<string, { promedio: number; total: number }>()

  for (const f of filas) {
    const entry = acc.get(f.categoria) ?? { promedio: 0, total: 0 }
    entry.promedio += convertir(f.promedioMensual, f.monedaOrigen)
    entry.total += convertir(f.totalGastado, f.monedaOrigen)
    acc.set(f.categoria, entry)
  }

  return Array.from(acc.entries())
    .map(([categoria, v]) => ({ categoria, ...v }))
    .sort((a, b) => b.promedio - a.promedio)
}
