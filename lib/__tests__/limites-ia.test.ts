// Pruebas de consumirUsoIA (lib/limites-ia.ts). No llaman a Supabase: usan un
// cliente falso cuyo rpc devuelve lo que devolveria consumir_uso_ia.
import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/types'
import { consumirUsoIA } from '@/lib/limites-ia'

vi.spyOn(console, 'error').mockImplementation(() => {})

function clienteFalso(respuesta: { data: unknown; error: { message: string } | null }) {
  const rpc = vi.fn().mockResolvedValue(respuesta)
  return { cliente: { rpc } as unknown as SupabaseClient<Database>, rpc }
}

describe('consumirUsoIA', () => {
  it('deja pasar mientras queda cupo', async () => {
    const { cliente, rpc } = clienteFalso({ data: [{ permitido: true, usados: 5, limite: 20 }], error: null })
    expect(await consumirUsoIA(cliente, 'chat')).toBeNull()
    expect(rpc).toHaveBeenCalledWith('consumir_uso_ia', { p_tipo: 'chat' })
  })

  it('devuelve el mensaje del chat al llegar al limite', async () => {
    const { cliente } = clienteFalso({ data: [{ permitido: false, usados: 20, limite: 20 }], error: null })
    expect(await consumirUsoIA(cliente, 'chat')).toMatch(/límite de 20 mensajes/)
  })

  it('devuelve el mensaje de facturas al llegar al limite', async () => {
    const { cliente } = clienteFalso({ data: [{ permitido: false, usados: 10, limite: 10 }], error: null })
    expect(await consumirUsoIA(cliente, 'factura')).toMatch(/límite de 10 facturas/)
  })

  it('deja pasar si la funcion de Supabase falla (migracion sin aplicar)', async () => {
    const { cliente } = clienteFalso({ data: null, error: { message: 'function consumir_uso_ia does not exist' } })
    expect(await consumirUsoIA(cliente, 'factura')).toBeNull()
  })
})

describe('consumirUsoIA con perspectivas', () => {
  it('devuelve el mensaje de perspectivas al llegar al limite', async () => {
    const { cliente, rpc } = clienteFalso({ data: [{ permitido: false, usados: 5, limite: 5 }], error: null })
    expect(await consumirUsoIA(cliente, 'perspectivas')).toMatch(/tus 5 análisis de hoy/)
    expect(rpc).toHaveBeenCalledWith('consumir_uso_ia', { p_tipo: 'perspectivas' })
  })
})
