// Pruebas de la ruta /api/facturas con Supabase, Vision y Vertex simulados: que
// la fecha que devuelve Gemini solo pase al cliente si es una fecha
// YYYY-MM-DD que existe.
import { beforeEach, describe, expect, it, vi } from 'vitest'

// ---- simulaciones ----------------------------------------------------------
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'u1' } } }) },
  }),
}))

// con cupo disponible consumirUsoIA devuelve null
vi.mock('@/lib/limites-ia', () => ({ consumirUsoIA: async () => null }))

// texto suficiente para que la ruta use el OCR y no mande la imagen
vi.mock('@/lib/vision', () => ({
  leerTextoFactura: async () => 'SUPERMERCADO LA COLONIA  TOTAL Q 125.50  20/12/2026',
}))

const llamarVertex = vi.fn()
vi.mock('@/lib/vertex', async () => {
  const real = await vi.importActual<typeof import('@/lib/vertex')>('@/lib/vertex')
  return { ...real, llamarVertexConRespaldo: (...args: unknown[]) => llamarVertex(...args) }
})

vi.spyOn(console, 'log').mockImplementation(() => {})
vi.spyOn(console, 'error').mockImplementation(() => {})

const { POST } = await import('@/app/api/facturas/route')

// ---- ayudas ----------------------------------------------------------------
function respuestaModelo(factura: Record<string, unknown>) {
  const texto = JSON.stringify(factura)
  llamarVertex.mockResolvedValue({
    ok: true,
    json: async () => ({ candidates: [{ content: { parts: [{ text: texto }] } }] }),
    text: async () => texto,
  })
}

function pedir() {
  const formData = new FormData()
  formData.append('imagen', new File([new Uint8Array([1, 2, 3])], 'factura.jpg', { type: 'image/jpeg' }))
  formData.append('categorias', JSON.stringify(['Alimentación']))
  return POST(new Request('http://localhost/api/facturas', { method: 'POST', body: formData }))
}

const factura = {
  es_factura: true,
  monto: 125.5,
  comercio: 'La Colonia',
  categoria: 'Alimentación',
  descripcion: 'Supermercado',
}

beforeEach(() => {
  llamarVertex.mockReset()
})

describe('POST /api/facturas — fecha de la factura', () => {
  it('deja pasar una fecha YYYY-MM-DD válida', async () => {
    respuestaModelo({ ...factura, fecha: '2026-12-20' })
    const res = await pedir()
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ monto: 125.5, fecha: '2026-12-20' })
  })

  it('cambia por null una fecha en otro formato y conserva el resto', async () => {
    for (const fecha of ['20/12/2026', '2026-12-20T10:00:00Z', 'diciembre 2026', 20261220]) {
      respuestaModelo({ ...factura, fecha })
      const res = await pedir()
      expect(res.status).toBe(200)
      expect(await res.json()).toMatchObject({ monto: 125.5, comercio: 'La Colonia', fecha: null })
    }
  })

  it('cambia por null una fecha que no existe', async () => {
    respuestaModelo({ ...factura, fecha: '2026-02-30' })
    const res = await pedir()
    expect((await res.json()).fecha).toBeNull()
  })

  it('sin fecha responde null', async () => {
    respuestaModelo({ ...factura, fecha: null })
    const res = await pedir()
    expect((await res.json()).fecha).toBeNull()
  })

  it('si el modelo no responde un objeto, contesta 422 en vez de fallar', async () => {
    const texto = 'null'
    llamarVertex.mockResolvedValue({
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [{ text: texto }] } }] }),
      text: async () => texto,
    })
    const res = await pedir()
    expect(res.status).toBe(422)
  })
})
