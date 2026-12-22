// Pruebas de lib/monedas.ts.
import { describe, expect, it } from 'vitest'
import { SIMBOLOS } from '@/lib/monedas'

describe('SIMBOLOS', () => {
  it('tiene un simbolo para cada una de las 6 monedas soportadas', () => {
    expect(Object.keys(SIMBOLOS).sort()).toEqual(['ARS', 'COP', 'EUR', 'GTQ', 'MXN', 'USD'])
  })

  it('usa Q para el quetzal y € para el euro; las demas, $', () => {
    expect(SIMBOLOS.GTQ).toBe('Q')
    expect(SIMBOLOS.EUR).toBe('€')
    for (const moneda of ['USD', 'MXN', 'COP', 'ARS']) expect(SIMBOLOS[moneda]).toBe('$')
  })
})
