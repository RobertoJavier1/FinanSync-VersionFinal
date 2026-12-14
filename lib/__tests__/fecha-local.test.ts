// Pruebas de lib/fecha-local.ts. Las fechas se arman con sus números (hora
// local), así que dan lo mismo en cualquier zona horaria.
import { describe, expect, it } from 'vitest'
import { isoLocal } from '@/lib/fecha-local'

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
