// Pruebas de lib/resumenes.ts con filas falsas como las que devuelven
// resumen_saldo_total y reporte_comparativa_mensual, y transacciones falsas.
// No llaman a Supabase.
import { describe, expect, it } from 'vitest'
import { gastoPorCategoria, mesesAPedir, serieMensual, sumarPorTipo, sumarTransacciones } from '@/lib/resumenes'

// tasas fijas hacia GTQ, para que las cuentas den numeros exactos
const TASAS: Record<string, number> = { GTQ: 1, USD: 8, EUR: 10 }
const convertir = (monto: number, moneda: string) => monto * (TASAS[moneda] ?? 1)

describe('sumarPorTipo', () => {
  it('devuelve 0 y 0 sin filas', () => {
    expect(sumarPorTipo([], convertir)).toEqual({ ingresos: 0, gastos: 0 })
  })

  it('convierte cada moneda antes de sumar', () => {
    const filas = [
      { tipo: 'income' as const, monedaOrigen: 'GTQ', total: 1000 },
      { tipo: 'income' as const, monedaOrigen: 'USD', total: 100 },
      { tipo: 'expense' as const, monedaOrigen: 'GTQ', total: 300 },
      { tipo: 'expense' as const, monedaOrigen: 'EUR', total: 20 },
    ]
    expect(sumarPorTipo(filas, convertir)).toEqual({ ingresos: 1800, gastos: 500 })
  })
})

describe('serieMensual', () => {
  const hoy = new Date(2026, 11, 11) // 11 de diciembre de 2026

  it('arma 6 meses en orden, terminando en el mes de hoy', () => {
    const serie = serieMensual([], convertir, hoy)
    expect(serie.map((p) => `${p.anio}-${p.mes}`)).toEqual([
      '2026-7', '2026-8', '2026-9', '2026-10', '2026-11', '2026-12',
    ])
    expect(serie.every((p) => p.ingresos === 0 && p.gastos === 0)).toBe(true)
  })

  it('cruza de año', () => {
    const serie = serieMensual([], convertir, new Date(2027, 1, 3)) // febrero 2027
    expect(serie.map((p) => `${p.anio}-${p.mes}`)).toEqual([
      '2026-9', '2026-10', '2026-11', '2026-12', '2027-1', '2027-2',
    ])
  })

  it('pone cada fila en su mes y convierte las monedas', () => {
    const filas = [
      { anio: 2026, mes: 12, tipo: 'income' as const, monedaOrigen: 'GTQ', total: 5000 },
      { anio: 2026, mes: 12, tipo: 'expense' as const, monedaOrigen: 'USD', total: 50 },
      { anio: 2026, mes: 12, tipo: 'expense' as const, monedaOrigen: 'GTQ', total: 100 },
      { anio: 2026, mes: 9, tipo: 'expense' as const, monedaOrigen: 'EUR', total: 10 },
    ]
    const serie = serieMensual(filas, convertir, hoy)
    expect(serie[5]).toEqual({ anio: 2026, mes: 12, ingresos: 5000, gastos: 500 })
    expect(serie[2]).toEqual({ anio: 2026, mes: 9, ingresos: 0, gastos: 100 })
  })

  it('descarta el mes extra que se pide de mas (ventana de Postgres en UTC)', () => {
    // junio 2026 es el septimo mes hacia atras: llega porque se pidio uno extra
    const filas = [
      { anio: 2026, mes: 6, tipo: 'expense' as const, monedaOrigen: 'GTQ', total: 999 },
      { anio: 2026, mes: 7, tipo: 'expense' as const, monedaOrigen: 'GTQ', total: 70 },
    ]
    const serie = serieMensual(filas, convertir, hoy)
    expect(serie).toHaveLength(6)
    expect(serie[0]).toEqual({ anio: 2026, mes: 7, ingresos: 0, gastos: 70 })
    expect(serie.reduce((s, p) => s + p.gastos, 0)).toBe(70)
  })

  it('pide un mes mas de los que muestra', () => {
    expect(mesesAPedir(6)).toBe(7)
  })
})

// arma una transaccion con solo lo que usan las sumas
const mov = (tipo: 'income' | 'expense', categoria: string, monto: number, monedaOrigen = 'GTQ') =>
  ({ tipo, categoria, monto, monedaOrigen })

describe('sumarTransacciones', () => {
  it('devuelve 0 y 0 sin transacciones', () => {
    expect(sumarTransacciones([], convertir)).toEqual({ ingresos: 0, gastos: 0 })
  })

  it('separa ingresos y gastos y convierte cada moneda', () => {
    const transacciones = [
      mov('income', 'Salario', 1000),
      mov('income', 'Salario', 100, 'USD'),
      mov('expense', 'Comida', 300),
      mov('expense', 'Viajes', 20, 'EUR'),
    ]
    expect(sumarTransacciones(transacciones, convertir)).toEqual({ ingresos: 1800, gastos: 500 })
  })
})

describe('gastoPorCategoria', () => {
  it('sin gastos devuelve una lista vacia, aunque haya ingresos', () => {
    expect(gastoPorCategoria([], convertir)).toEqual([])
    expect(gastoPorCategoria([mov('income', 'Salario', 1000)], convertir)).toEqual([])
  })

  it('junta cada categoria en todas sus monedas y ordena de mayor a menor', () => {
    const transacciones = [
      mov('expense', 'Comida', 100),
      mov('expense', 'Transporte', 50),
      mov('expense', 'Comida', 25, 'USD'), // 200 GTQ
      mov('income', 'Comida', 9999), // un ingreso no cuenta como gasto
      mov('expense', 'Viajes', 15, 'EUR'), // 150 GTQ
    ]
    expect(gastoPorCategoria(transacciones, convertir)).toEqual([
      { categoria: 'Comida', monto: 300, porcentaje: 60 },
      { categoria: 'Viajes', monto: 150, porcentaje: 30 },
      { categoria: 'Transporte', monto: 50, porcentaje: 10 },
    ])
  })

  it('los porcentajes suman 100', () => {
    const transacciones = [mov('expense', 'A', 1), mov('expense', 'B', 1), mov('expense', 'C', 1)]
    const total = gastoPorCategoria(transacciones, convertir).reduce((s, c) => s + c.porcentaje, 0)
    expect(total).toBeCloseTo(100)
  })
})
