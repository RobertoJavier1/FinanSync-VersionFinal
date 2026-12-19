// Pruebas de lib/monto.ts
import { describe, expect, it } from 'vitest'
import { leerMonto } from '@/lib/monto'

describe('leerMonto', () => {
  it('lee montos válidos', () => {
    expect(leerMonto('150')).toBe(150)
    expect(leerMonto('99.95')).toBe(99.95)
    expect(leerMonto('0.01')).toBe(0.01)
  })

  it('redondea a centavos, como la base', () => {
    expect(leerMonto('10.999')).toBe(11)
    expect(leerMonto('0.1234')).toBe(0.12)
  })

  it('rechaza 0, negativos y lo que se guardaría como 0.00', () => {
    for (const texto of ['0', '0.00', '-5', '0.001']) expect(leerMonto(texto)).toBeNull()
  })

  it('rechaza lo que no es un número', () => {
    for (const texto of ['', '   ', 'abc', '12abc', 'Infinity', 'NaN']) expect(leerMonto(texto)).toBeNull()
  })
})
