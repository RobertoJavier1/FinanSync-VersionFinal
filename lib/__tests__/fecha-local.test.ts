// Pruebas de lib/fecha-local.ts. Las fechas se arman con sus números (hora
// local), así que dan lo mismo en cualquier zona horaria.
import { describe, expect, it } from 'vitest'
import { diasRestantes, isoLocal } from '@/lib/fecha-local'

describe('diasRestantes', () => {
  it('da lo mismo a cualquier hora del día', () => {
    for (const hora of [0, 10, 17, 18, 19, 23]) {
      expect(diasRestantes('2026-12-20', new Date(2026, 11, 18, hora, 30))).toBe(2)
    }
  })

  it('la noche anterior falta 1 día, y el mismo día faltan 0', () => {
    expect(diasRestantes('2026-12-20', new Date(2026, 11, 19, 23, 59))).toBe(1)
    expect(diasRestantes('2026-12-20', new Date(2026, 11, 20, 0, 1))).toBe(0)
  })

  it('cuenta bien al cambiar de año y con año bisiesto', () => {
    expect(diasRestantes('2027-01-01', new Date(2026, 11, 31, 20, 0))).toBe(1)
    expect(diasRestantes('2028-03-01', new Date(2028, 1, 28, 20, 0))).toBe(2)
  })

  it('una fecha pasada o vacía da 0', () => {
    expect(diasRestantes('2026-12-01', new Date(2026, 11, 18))).toBe(0)
    expect(diasRestantes('', new Date(2026, 11, 18))).toBe(0)
  })
})

describe('isoLocal', () => {
  it('de noche sigue siendo el mismo día', () => {
    expect(isoLocal(new Date(2026, 11, 13, 23, 30))).toBe('2026-12-13')
  })

  it('la noche del último día del mes no pasa al mes siguiente', () => {
    expect(isoLocal(new Date(2026, 11, 31, 19, 0))).toBe('2026-12-31')
  })

  it('recién pasada la medianoche ya es el día nuevo, con ceros a la izquierda', () => {
    expect(isoLocal(new Date(2027, 0, 1, 0, 5))).toBe('2027-01-01')
  })
})
