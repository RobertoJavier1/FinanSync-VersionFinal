// Pruebas de lib/calculos-estado-cuenta.ts con datos falsos como los que
// devuelve estado_cuenta_por_moneda. No llaman a Supabase ni piden tasas.
import { describe, expect, it } from 'vitest'
import {
  convertirEstadoCuenta, crearConvertir, notaTipoCambio, type EstadoCuentaPorMoneda,
} from '@/lib/calculos-estado-cuenta'

// tasas fijas por dolar, para que las cuentas den numeros exactos
const TASAS = { usd: 1, gtq: 8, mxn: 16 }

const vacio: EstadoCuentaPorMoneda = {
  anio: 2026, mes: 12, movimientos: 0, totales: [], gastos: [], presupuestos: [], metas: [],
}

const mixto: EstadoCuentaPorMoneda = {
  ...vacio,
  movimientos: 5,
  totales: [
    { tipo: 'income', monedaOrigen: 'GTQ', total: 5000 },
    { tipo: 'expense', monedaOrigen: 'GTQ', total: 300 },
    { tipo: 'expense', monedaOrigen: 'USD', total: 100 },
  ],
  gastos: [
    { idCategoria: 'ropa', categoria: 'Ropa', monedaOrigen: 'GTQ', total: 150 },
    { idCategoria: 'transporte', categoria: 'Transporte', monedaOrigen: 'GTQ', total: 100 },
    { idCategoria: 'transporte', categoria: 'Transporte', monedaOrigen: 'USD', total: 100 },
    { idCategoria: null, categoria: null, monedaOrigen: 'GTQ', total: 50 },
  ],
  presupuestos: [{ idCategoria: 'transporte', categoria: 'Transporte', limite: 200, monedaOrigen: 'USD' }],
  metas: [{ nombre: 'Viaje', objetivo: 1000, actual: 250, monedaOrigen: 'USD', fechaLimite: '2027-06-30' }],
}

describe('crearConvertir', () => {
  it('convierte pasando por el dolar', () => {
    expect(crearConvertir(TASAS, 'GTQ')(100, 'USD')).toBe(800)
    expect(crearConvertir(TASAS, 'GTQ')(100, 'MXN')).toBe(50)
  })

  it('con la misma moneda no necesita tasas', () => {
    expect(crearConvertir(null, 'GTQ')(100, 'GTQ')).toBe(100)
  })

  it('sin la tasa lanza un error en vez de dejar el monto sin convertir', () => {
    expect(() => crearConvertir(null, 'GTQ')(100, 'USD')).toThrow('USD a GTQ')
    expect(() => crearConvertir({ usd: 1 }, 'GTQ')(100, 'USD')).toThrow('USD a GTQ')
  })
})

describe('notaTipoCambio', () => {
  const nota = (datos: EstadoCuentaPorMoneda) =>
    notaTipoCambio(datos, 'GTQ', crearConvertir({ ...TASAS, cop: 4000 }, 'GTQ'), '1 de enero de 2027')
  const meta = (monedaOrigen: string) => ({ nombre: 'x', objetivo: 1, actual: 0, monedaOrigen, fechaLimite: null })

  it('dice la moneda, la fecha y la tasa, sin repetir', () => {
    expect(nota(mixto)).toBe(
      'Incluye montos en USD convertidos a GTQ con el tipo de cambio del 1 de enero de 2027 (1 USD = 8 GTQ).')
  })

  it('aparece aunque solo una meta este en otra moneda, y lista varias', () => {
    expect(nota({ ...vacio, metas: [meta('USD'), meta('MXN'), meta('COP')] }))
      .toContain('COP, MXN y USD convertidos a GTQ')
  })

  it('una tasa muy chica no se muestra como 0.00', () => {
    expect(nota({ ...vacio, metas: [meta('COP')] })).toContain('1 COP = 0.002 GTQ')
  })

  it('con una sola moneda no hay nota', () => {
    expect(nota({ ...vacio, metas: [meta('GTQ')] })).toBeNull()
  })
})

describe('convertirEstadoCuenta', () => {
  const resultado = convertirEstadoCuenta(mixto, crearConvertir(TASAS, 'GTQ'))

  it('Q300 + $100 son Q1100, no 400', () => {
    expect(resultado).toMatchObject({ ingresos: 5000, gastos: 1100, balance: 3900, movimientos: 5 })
  })

  it('junta las monedas de cada categoria y ordena por el monto convertido', () => {
    expect(resultado.categorias).toEqual([
      { categoria: 'Transporte', total: 900 },
      { categoria: 'Ropa', total: 150 },
      { categoria: 'Sin categoría', total: 50 },
    ])
  })

  it('las categorias suman lo mismo que el total de gastos', () => {
    expect(resultado.categorias.reduce((s, c) => s + c.total, 0)).toBe(resultado.gastos)
  })

  it('convierte el limite y el gasto de los presupuestos', () => {
    expect(resultado.presupuestos).toEqual([{ categoria: 'Transporte', limite: 1600, gastado: 900 }])
  })

  it('convierte las metas', () => {
    expect(resultado.metas).toEqual([
      { nombre: 'Viaje', objetivo: 8000, actual: 2000, fechaLimite: '2027-06-30' },
    ])
  })

  it('con una sola moneda funciona sin tasas', () => {
    const soloGtq = { ...vacio, movimientos: 1, totales: [{ tipo: 'expense' as const, monedaOrigen: 'GTQ', total: 75 }] }
    expect(convertirEstadoCuenta(soloGtq, crearConvertir(null, 'GTQ'))).toMatchObject({ gastos: 75, balance: -75 })
  })

  it('con dos monedas y sin tasas falla: no se manda un total equivocado', () => {
    expect(() => convertirEstadoCuenta(mixto, crearConvertir(null, 'GTQ'))).toThrow()
  })

  it('un mes sin datos queda en 0', () => {
    expect(convertirEstadoCuenta(vacio, crearConvertir(null, 'GTQ'))).toEqual({
      anio: 2026, mes: 12, ingresos: 0, gastos: 0, balance: 0, movimientos: 0,
      categorias: [], presupuestos: [], metas: [],
    })
  })
})
