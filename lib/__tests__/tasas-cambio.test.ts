// Pruebas de lib/tasas-cambio.ts con fetch simulado: no salen a internet.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { leerTipoCambio, obtenerTipoCambio } from '@/lib/tasas-cambio'

const valido = { date: '2026-12-18', usd: { usd: 1, gtq: 7.63 } }
const responder = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status })

afterEach(() => vi.unstubAllGlobals())

describe('leerTipoCambio', () => {
  it('lee la fecha y las tasas', () => {
    expect(leerTipoCambio(valido)).toEqual({ fecha: '2026-12-18', tasas: { usd: 1, gtq: 7.63 } })
  })

  it('descarta las tasas que no son numeros positivos', () => {
    expect(leerTipoCambio({ ...valido, usd: { usd: 1, gtq: 0, mxn: '19', eur: -1 } })?.tasas).toEqual({ usd: 1 })
  })

  it('con otro formato devuelve null', () => {
    for (const malo of [null, {}, 'hola', { date: 'hoy', usd: { gtq: 7 } }, { date: '2026-12-18' }, { ...valido, usd: {} }]) {
      expect(leerTipoCambio(malo)).toBeNull()
    }
  })
})

describe('obtenerTipoCambio', () => {
  it('si el primer intento falla, usa el segundo', async () => {
    const fetchFalso = vi.fn().mockRejectedValueOnce(new Error('red')).mockResolvedValueOnce(responder(valido))
    vi.stubGlobal('fetch', fetchFalso)
    expect((await obtenerTipoCambio())?.tasas.gtq).toBe(7.63)
    expect(fetchFalso).toHaveBeenCalledTimes(2)
  })

  it('si fallan los dos devuelve null, sin lanzar', async () => {
    const fetchFalso = vi.fn().mockImplementation(async () => responder({}, 503))
    vi.stubGlobal('fetch', fetchFalso)
    expect(await obtenerTipoCambio()).toBeNull()
    expect(fetchFalso).toHaveBeenCalledTimes(2)
  })
})
