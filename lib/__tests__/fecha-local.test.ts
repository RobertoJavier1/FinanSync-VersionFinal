// Pruebas de lib/fecha-local.ts. Las fechas se arman con sus números (hora
// local), así que dan lo mismo en cualquier zona horaria.
import { describe, expect, it } from 'vitest'
import { diasRestantes, esFechaISO, isoLocal } from '@/lib/fecha-local'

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

describe('esFechaISO', () => {
  it('acepta fechas YYYY-MM-DD que existen, incluido el 29 de febrero bisiesto', () => {
    expect(esFechaISO('2026-12-20')).toBe(true)
    expect(esFechaISO('2027-01-01')).toBe(true)
    expect(esFechaISO('2028-02-29')).toBe(true)
  })

  it('rechaza otros formatos que puede devolver Gemini', () => {
    for (const valor of ['20/12/2026', '2026-12-20T10:00:00', '2026-1-5', ' 2026-12-20', '2026/12/20', '']) {
      expect(esFechaISO(valor)).toBe(false)
    }
  })

  it('rechaza fechas que no existen en el calendario', () => {
    for (const valor of ['2026-02-30', '2027-02-29', '2026-13-01', '2026-00-10', '2026-04-31', '2026-12-00']) {
      expect(esFechaISO(valor)).toBe(false)
    }
  })

  it('rechaza lo que no es texto', () => {
    for (const valor of [null, undefined, 20261220, {}, ['2026-12-20']]) {
      expect(esFechaISO(valor)).toBe(false)
    }
  })
})
