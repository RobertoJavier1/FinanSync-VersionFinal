// Pruebas de lib/autorizacion-reporte.ts. No llaman al servidor ni a Supabase.
import { describe, expect, it } from 'vitest'
import { periodoDelReporte, tokensIguales } from '@/lib/autorizacion-reporte'

const DICIEMBRE = { anio: 2026, mes: 12 }

function periodo(query: string) {
  return periodoDelReporte(new URLSearchParams(query), DICIEMBRE)
}

describe('tokensIguales', () => {
  it('acepta el mismo token', () => {
    expect(tokensIguales('secreto-123', 'secreto-123')).toBe(true)
  })

  it('rechaza un token distinto, aunque tenga otro largo', () => {
    expect(tokensIguales('secreto-124', 'secreto-123')).toBe(false)
    expect(tokensIguales('secreto', 'secreto-123')).toBe(false)
    expect(tokensIguales('', 'secreto-123')).toBe(false)
  })
})

describe('periodoDelReporte', () => {
  it('sin parámetros usa el mes por defecto', () => {
    expect(periodo('')).toEqual({ ok: true, anio: 2026, mes: 12 })
  })

  it('usa el mes y el año pedidos', () => {
    expect(periodo('anio=2025&mes=3')).toEqual({ ok: true, anio: 2025, mes: 3 })
  })

  it('completa el que falta con el valor por defecto', () => {
    expect(periodo('mes=7')).toEqual({ ok: true, anio: 2026, mes: 7 })
    expect(periodo('anio=2025')).toEqual({ ok: true, anio: 2025, mes: 12 })
  })

  it('rechaza meses fuera de 1 a 12', () => {
    expect(periodo('mes=13').ok).toBe(false)
    expect(periodo('mes=0').ok).toBe(false)
  })

  it('rechaza valores que no son enteros', () => {
    for (const mes of ['abc', '3.5', '-1', '1e1', ' 3']) {
      expect(periodo(`mes=${encodeURIComponent(mes)}`).ok).toBe(false)
    }
  })

  it('rechaza años fuera de rango', () => {
    expect(periodo('anio=1999').ok).toBe(false)
    expect(periodo('anio=2101').ok).toBe(false)
    expect(periodo('anio=99999').ok).toBe(false)
  })
})
