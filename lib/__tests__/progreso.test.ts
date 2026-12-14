// Pruebas de lib/progreso.ts con filas falsas como las que devuelve
// gasto_por_categoria. No llaman a Supabase.
import { describe, expect, it } from 'vitest'
import { aporteMensual, progresoMetas, progresoPresupuestos, totalMetas, totalPresupuestos } from '@/lib/progreso'

// tasas fijas hacia GTQ, para que las cuentas den numeros exactos
const TASAS: Record<string, number> = { GTQ: 1, USD: 8 }
const convertir = (monto: number, moneda: string) => monto * (TASAS[moneda] ?? 1)

const transporte = { idCategoria: 'transporte', limiteMonthly: 500, monedaOrigen: 'GTQ' }

describe('progresoPresupuestos', () => {
  it('convierte y suma los gastos de una categoria en varias monedas', () => {
    const gastos = [
      { idCategoria: 'transporte', monedaOrigen: 'GTQ', total: 170 },
      { idCategoria: 'transporte', monedaOrigen: 'USD', total: 10 },
      { idCategoria: 'ropa', monedaOrigen: 'GTQ', total: 120 },
    ]
    const [p] = progresoPresupuestos([transporte], gastos, convertir)
    expect(p).toEqual({ ...transporte, limite: 500, gastado: 250, restante: 250, porcentaje: 50 })
  })

  it('un presupuesto sin gastos queda en 0', () => {
    const [p] = progresoPresupuestos([transporte], [], convertir)
    expect(p).toMatchObject({ gastado: 0, restante: 500, porcentaje: 0 })
  })

  it('convierte tambien el limite', () => {
    const enDolares = { ...transporte, limiteMonthly: 100, monedaOrigen: 'USD' }
    const gastos = [{ idCategoria: 'transporte', monedaOrigen: 'GTQ', total: 200 }]
    const [p] = progresoPresupuestos([enDolares], gastos, convertir)
    expect(p).toMatchObject({ limite: 800, gastado: 200, porcentaje: 25 })
  })

  it('si se pasa del limite, lo restante es negativo y el porcentaje supera 100', () => {
    const gastos = [{ idCategoria: 'transporte', monedaOrigen: 'GTQ', total: 750 }]
    const [p] = progresoPresupuestos([transporte], gastos, convertir)
    expect(p).toMatchObject({ restante: -250, porcentaje: 150 })
  })

  it('con limite 0 el porcentaje es 0, no Infinity', () => {
    const gastos = [{ idCategoria: 'transporte', monedaOrigen: 'GTQ', total: 50 }]
    const [p] = progresoPresupuestos([{ ...transporte, limiteMonthly: 0 }], gastos, convertir)
    expect(p.porcentaje).toBe(0)
  })
})

describe('totalPresupuestos', () => {
  it('suma limites y gastos de todos', () => {
    const total = totalPresupuestos([
      { limite: 500, gastado: 250 },
      { limite: 300, gastado: 350 },
    ])
    expect(total).toEqual({ limite: 800, gastado: 600, restante: 200, porcentaje: 75 })
  })

  it('sin presupuestos da 0 en todo', () => {
    expect(totalPresupuestos([])).toEqual({ limite: 0, gastado: 0, restante: 0, porcentaje: 0 })
  })
})

describe('progresoMetas', () => {
  it('convierte los montos y calcula el porcentaje', () => {
    const meta = { nombre: 'Viaje', objetivo: 1000, actual: 250, monedaOrigen: 'USD' }
    expect(progresoMetas([meta], convertir)).toEqual([
      { ...meta, objetivoConvertido: 8000, actualConvertido: 2000, restante: 6000, porcentaje: 25 },
    ])
  })

  it('una meta con objetivo 0 queda en 0%', () => {
    const [m] = progresoMetas([{ objetivo: 0, actual: 100, monedaOrigen: 'GTQ' }], convertir)
    expect(m.porcentaje).toBe(0)
  })
})

describe('totalMetas', () => {
  it('suma metas de varias monedas ya convertidas', () => {
    const metas = progresoMetas([
      { objetivo: 1000, actual: 250, monedaOrigen: 'GTQ' },
      { objetivo: 125, actual: 100, monedaOrigen: 'USD' },
    ], convertir)
    expect(totalMetas(metas)).toEqual({ objetivo: 2000, ahorrado: 1050, restante: 950, porcentaje: 52.5 })
  })

  it('sin metas da 0 en todo', () => {
    expect(totalMetas([])).toEqual({ objetivo: 0, ahorrado: 0, restante: 0, porcentaje: 0 })
  })
})

describe('aporteMensual', () => {
  it('reparte lo que falta entre los meses que quedan', () => {
    expect(aporteMensual(1000, 90)).toBe(334)
  })

  it('con menos de un mes pide todo lo que falta', () => {
    expect(aporteMensual(1000, 5)).toBe(1000)
  })

  it('sin dias por delante es 0', () => {
    expect(aporteMensual(1000, 0)).toBe(0)
  })
})
