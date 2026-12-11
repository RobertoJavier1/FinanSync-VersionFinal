// Pruebas de lib/lista-transacciones.ts: paginación de 20 en 20 y títulos de día.
import { describe, expect, it } from 'vitest'
import {
  agruparPorDia, mensajeDiaSinTransacciones, paginar, rangoMes, tituloDia,
} from '@/lib/lista-transacciones'

const numeros = (n: number) => Array.from({ length: n }, (_, i) => i + 1)

describe('paginar', () => {
  it('una sola página si hay 20 o menos', () => {
    const p = paginar(numeros(20), 1)
    expect(p.totalPaginas).toBe(1)
    expect(p.items).toHaveLength(20)
  })

  it('reparte 85 elementos en 5 páginas', () => {
    expect(paginar(numeros(85), 1).totalPaginas).toBe(5)
    const segunda = paginar(numeros(85), 2)
    expect(segunda.items[0]).toBe(21)
    expect(segunda.items).toHaveLength(20)
    expect([segunda.desde, segunda.hasta, segunda.total]).toEqual([21, 40, 85])
    const ultima = paginar(numeros(85), 5)
    expect(ultima.items).toEqual([81, 82, 83, 84, 85])
    expect([ultima.desde, ultima.hasta]).toEqual([81, 85])
  })

  it('si la página ya no existe, muestra la última', () => {
    // estaba en la página 3 de 41 elementos y se borró el único de esa página
    const p = paginar(numeros(40), 3)
    expect(p.pagina).toBe(2)
    expect(p.items[0]).toBe(21)
  })

  it('una página menor a 1 se toma como la primera', () => {
    expect(paginar(numeros(30), 0).pagina).toBe(1)
    expect(paginar(numeros(30), -2).pagina).toBe(1)
  })

  it('sin elementos: página 1 de 1, vacía', () => {
    const p = paginar([], 1)
    expect([p.pagina, p.totalPaginas, p.desde, p.hasta, p.total]).toEqual([1, 1, 0, 0, 0])
    expect(p.items).toEqual([])
  })
})

describe('tituloDia', () => {
  const hoy = new Date(2026, 11, 11, 20, 30) // viernes 11 de diciembre de 2026, 8:30 pm

  it('hoy y ayer', () => {
    expect(tituloDia('2026-12-11', hoy)).toBe('Hoy')
    expect(tituloDia('2026-12-10', hoy)).toBe('Ayer')
  })

  it('otros días con nombre, número y mes', () => {
    expect(tituloDia('2026-12-08', hoy)).toBe('Martes 8 dic')
    expect(tituloDia('2026-12-06', hoy)).toBe('Domingo 6 dic')
  })

  it('ayer cruzando de mes y de año', () => {
    expect(tituloDia('2026-11-30', new Date(2026, 11, 1))).toBe('Ayer')
    expect(tituloDia('2026-12-31', new Date(2027, 0, 1))).toBe('Ayer')
  })
})

describe('rangoMes', () => {
  it('meses de 31, 30 y 28 dias', () => {
    expect(rangoMes(12, 2026)).toEqual({ min: '2026-12-01', max: '2026-12-31' })
    expect(rangoMes(11, 2026)).toEqual({ min: '2026-11-01', max: '2026-11-30' })
    expect(rangoMes(2, 2027)).toEqual({ min: '2027-02-01', max: '2027-02-28' })
  })

  it('febrero de año bisiesto', () => {
    expect(rangoMes(2, 2028).max).toBe('2028-02-29')
  })
})

describe('mensajeDiaSinTransacciones', () => {
  const hoy = new Date(2026, 11, 11)

  it('hoy, ayer y otros dias', () => {
    expect(mensajeDiaSinTransacciones('2026-12-11', hoy)).toBe('No tienes transacciones hoy.')
    expect(mensajeDiaSinTransacciones('2026-12-10', hoy)).toBe('No tienes transacciones ayer.')
    expect(mensajeDiaSinTransacciones('2026-12-08', hoy)).toBe('No tienes transacciones el martes 8 dic.')
  })
})

describe('agruparPorDia', () => {
  const hoy = new Date(2026, 11, 11)

  it('junta las transacciones seguidas del mismo día', () => {
    const lista = [
      { id: 'a', fechaISO: '2026-12-11' },
      { id: 'b', fechaISO: '2026-12-11' },
      { id: 'c', fechaISO: '2026-12-08' },
      { id: 'd', fechaISO: '2026-12-01' },
      { id: 'e', fechaISO: '2026-12-01' },
    ]
    const grupos = agruparPorDia(lista, hoy)
    expect(grupos.map((g) => g.titulo)).toEqual(['Hoy', 'Martes 8 dic', 'Martes 1 dic'])
    expect(grupos.map((g) => g.items.map((t) => t.id))).toEqual([['a', 'b'], ['c'], ['d', 'e']])
  })

  it('sin elementos, sin grupos', () => {
    expect(agruparPorDia([], hoy)).toEqual([])
  })
})
