// Pruebas de lib/calculos-reportes.ts con filas falsas como las que devuelven
// las funciones de reportes de 0003. No llaman a Supabase.
import { describe, expect, it } from 'vitest'
import { comparativaPorPeriodo, promediosPorCategoria } from '@/lib/calculos-reportes'
import type { FilaComparativaMensual } from '@/lib/reportes'

// tasas fijas hacia GTQ, para que las cuentas den numeros exactos
const TASAS: Record<string, number> = { GTQ: 1, USD: 8 }
const convertir = (monto: number, moneda: string) => monto * (TASAS[moneda] ?? 1)

function fila(anio: number, mes: number, tipo: 'income' | 'expense', total: number, monedaOrigen = 'GTQ'): FilaComparativaMensual {
  return { anio, mes, tipo, total, monedaOrigen }
}

describe('comparativaPorPeriodo', () => {
  it('ordena los meses como numeros: septiembre antes que octubre', () => {
    const filas = [fila(2026, 10, 'expense', 1), fila(2026, 9, 'expense', 1), fila(2026, 11, 'expense', 1)]
    const meses = comparativaPorPeriodo(filas, 'mensual', convertir).map((p) => p.mes)
    expect(meses).toEqual([9, 10, 11])
  })

  it('ordena por año antes que por mes al cruzar de año', () => {
    const filas = [fila(2027, 1, 'income', 1), fila(2026, 12, 'income', 1), fila(2026, 2, 'income', 1)]
    const periodos = comparativaPorPeriodo(filas, 'mensual', convertir).map((p) => `${p.anio}-${p.mes}`)
    expect(periodos).toEqual(['2026-2', '2026-12', '2027-1'])
  })

  it('convierte y suma ingresos y gastos del mismo mes en varias monedas', () => {
    const filas = [
      fila(2026, 9, 'income', 1000),
      fila(2026, 9, 'income', 50, 'USD'),
      fila(2026, 9, 'expense', 300),
      fila(2026, 9, 'expense', 10, 'USD'),
    ]
    expect(comparativaPorPeriodo(filas, 'mensual', convertir)).toEqual([
      { anio: 2026, mes: 9, ingresos: 1400, gastos: 380 },
    ])
  })

  it('en la vista anual junta todos los meses de un año y ordena los años', () => {
    const filas = [fila(2027, 1, 'expense', 100), fila(2026, 11, 'expense', 200), fila(2026, 12, 'expense', 300)]
    const periodos = comparativaPorPeriodo(filas, 'anual', convertir)
    expect(periodos.map((p) => [p.anio, p.gastos])).toEqual([[2026, 500], [2027, 100]])
  })

  it('redondea a dos decimales', () => {
    const [p] = comparativaPorPeriodo([fila(2026, 9, 'expense', 0.1), fila(2026, 9, 'expense', 0.2)], 'mensual', convertir)
    expect(p.gastos).toBe(0.3)
  })
})

describe('promediosPorCategoria', () => {
  it('junta monedas por categoria y ordena de mayor a menor promedio', () => {
    const base = { idCategoria: 'x', mesesConMovimiento: 1 }
    const filas = [
      { ...base, categoria: 'Ropa', monedaOrigen: 'GTQ', promedioMensual: 100, totalGastado: 300 },
      { ...base, categoria: 'Comida', monedaOrigen: 'GTQ', promedioMensual: 50, totalGastado: 150 },
      { ...base, categoria: 'Comida', monedaOrigen: 'USD', promedioMensual: 10, totalGastado: 30 },
    ]
    expect(promediosPorCategoria(filas, convertir)).toEqual([
      { categoria: 'Comida', promedio: 130, total: 390 },
      { categoria: 'Ropa', promedio: 100, total: 300 },
    ])
  })
})
