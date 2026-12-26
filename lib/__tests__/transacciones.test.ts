// Pruebas de lib/transacciones.ts con fetch simulado: no salen a internet ni a
// Supabase.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ERROR_CONEXION } from '@/lib/pedir'
import { subirFacturaTransaccion } from '@/lib/transacciones'

vi.mock('@/lib/supabase/client', () => ({ supabase: {} }))

const imagen = new File(['x'], 'factura.png', { type: 'image/png' })

afterEach(() => vi.unstubAllGlobals())

describe('subirFacturaTransaccion', () => {
  it('manda la imagen y el id de la transaccion', async () => {
    const fetchFalso = vi.fn().mockResolvedValue(new Response('{}'))
    vi.stubGlobal('fetch', fetchFalso)
    await subirFacturaTransaccion('t1', imagen)

    const [ruta, { body }] = fetchFalso.mock.calls[0]
    expect(ruta).toBe('/api/facturas/subir')
    expect(body.get('idTransaccion')).toBe('t1')
    expect(body.get('imagen').name).toBe('factura.png')
  })

  it('sin conexion da un mensaje claro y no el error del navegador', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(subirFacturaTransaccion('t1', imagen)).rejects.toThrow(ERROR_CONEXION)
  })

  it('si el servidor explica el error, usa su mensaje; si no, uno general', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"error":"Imagen muy grande"}', { status: 400 })))
    await expect(subirFacturaTransaccion('t1', imagen)).rejects.toThrow('Imagen muy grande')

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>', { status: 500 })))
    await expect(subirFacturaTransaccion('t1', imagen)).rejects.toThrow('Error al guardar la imagen de la factura')
  })
})
