// Pruebas de lib/meses.ts.
import { describe, expect, it } from 'vitest'
import { formatearFecha, MESES, MESES_CORTOS } from '@/lib/meses'

describe('MESES y MESES_CORTOS', () => {
  it('tienen los 12 meses en orden', () => {
    expect(MESES).toHaveLength(12)
    expect(MESES[0]).toBe('Enero')
    expect(MESES[11]).toBe('Diciembre')
  })

  it('las abreviaturas son las de siempre', () => {
    expect(MESES_CORTOS).toEqual(['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'])
  })
})

describe('formatearFecha', () => {
  it('arma "dia mes año" con el mes corto en minusculas', () => {
    expect(formatearFecha('2026-02-14')).toBe('14 feb 2026')
    expect(formatearFecha('2026-12-30')).toBe('30 dic 2026')
  })

  it('quita el cero del dia y no corre la fecha por la zona horaria', () => {
    expect(formatearFecha('2027-01-01')).toBe('1 ene 2027')
  })
})
