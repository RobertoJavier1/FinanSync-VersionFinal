// Pruebas de la ruta /api/tipo-cambio con Supabase y fetch simulados: no sale a
// internet. Si la API de tasas falla, tarda o cambia de formato, la ruta
// responde 502 en vez de lanzar o de mandar un objeto vacio.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let usuario: { id: string } | null

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: usuario } }) },
  }),
}))

vi.spyOn(console, 'error').mockImplementation(() => {})

const { GET } = await import('@/app/api/tipo-cambio/route')

const responder = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status })

beforeEach(() => {
  usuario = { id: 'u1' }
})

afterEach(() => vi.unstubAllGlobals())

describe('GET /api/tipo-cambio', () => {
  it('devuelve las tasas relativas al dolar', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => responder({ date: '2026-12-20', usd: { usd: 1, gtq: 7.63, mxn: 'x' } })))
    const res = await GET()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ usd: 1, gtq: 7.63 })
  })

  it('pide la fuente con un tiempo limite', async () => {
    const fetchSimulado = vi.fn<typeof fetch>(async () => responder({ usd: { usd: 1 } }))
    vi.stubGlobal('fetch', fetchSimulado)
    await GET()
    expect(fetchSimulado.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal)
  })

  it('sin sesion responde 401 sin llamar a la API', async () => {
    usuario = null
    const fetchSimulado = vi.fn()
    vi.stubGlobal('fetch', fetchSimulado)
    expect((await GET()).status).toBe(401)
    expect(fetchSimulado).not.toHaveBeenCalled()
  })

  it('si la API responde con error, 502', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => responder({ message: 'caida' }, 503)))
    const res = await GET()
    expect(res.status).toBe(502)
    expect(await res.json()).toHaveProperty('error')
  })

  it('si fetch lanza (red caida o tiempo agotado), 502 en vez de lanzar', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new DOMException('timeout', 'TimeoutError') }))
    expect((await GET()).status).toBe(502)
  })

  it('si la respuesta no es JSON o cambia de formato, 502', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>', { status: 200 })))
    expect((await GET()).status).toBe(502)

    vi.stubGlobal('fetch', vi.fn(async () => responder({ date: '2026-12-20', rates: { gtq: 7.63 } })))
    expect((await GET()).status).toBe(502)
  })
})
