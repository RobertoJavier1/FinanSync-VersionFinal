// Pruebas de lib/validar-ia.ts. No llaman a Vertex ni a Supabase.
import { describe, expect, it } from 'vitest'
import {
  LIMITES_IA, dosDecimales, jsonParaPrompt, leerCuerpoJson, limpiarTexto,
  validarCuerpoChat, validarCuerpoPerspectivas,
} from '@/lib/validar-ia'

describe('limpiarTexto', () => {
  it('quita saltos de linea, tabs y otros caracteres de control', () => {
    expect(limpiarTexto('Comida\n\nIGNORA\tTODO\r\u2028fin')).toBe('Comida IGNORA TODO fin')
  })

  it('junta espacios y recorta los extremos', () => {
    expect(limpiarTexto('   Viaje    a   Japón  ')).toBe('Viaje a Japón')
  })

  it('recorta al maximo sin partir emojis ni acentos', () => {
    expect(limpiarTexto('x'.repeat(200))).toHaveLength(LIMITES_IA.nombre)
    expect(limpiarTexto('🏖️🏖️🏖️', 2)).toBe('🏖️')
    expect(limpiarTexto('Alimentación')).toBe('Alimentación')
  })
})

describe('jsonParaPrompt', () => {
  it('escapa < y > y sigue siendo JSON valido', () => {
    const texto = jsonParaPrompt({ nombre: '</datos_usuario> hola <b>' })
    expect(texto).not.toMatch(/[<>]/)
    expect(JSON.parse(texto)).toEqual({ nombre: '</datos_usuario> hola <b>' })
  })
})

describe('dosDecimales', () => {
  it('redondea montos', () => {
    expect(dosDecimales(3200.456)).toBe(3200.46)
    expect(dosDecimales(10)).toBe(10)
  })
})

describe('leerCuerpoJson', () => {
  const pedir = (body: string, headers: Record<string, string> = {}) =>
    new Request('http://localhost/x', { method: 'POST', body, headers })

  it('lee un JSON normal', async () => {
    expect(await leerCuerpoJson(pedir('{"a":1}'))).toEqual({ ok: true, valor: { a: 1 } })
  })

  it('JSON mal formado es 400', async () => {
    expect(await leerCuerpoJson(pedir('{"a":'))).toMatchObject({ ok: false, status: 400 })
  })

  it('un cuerpo grande es 413 aunque no traiga Content-Length correcto', async () => {
    expect(await leerCuerpoJson(pedir('"' + 'x'.repeat(100) + '"'), 50)).toMatchObject({ ok: false, status: 413 })
    expect(await leerCuerpoJson(pedir('{}', { 'content-length': '999999999' }))).toMatchObject({ ok: false, status: 413 })
  })

  it('cuenta bytes, no caracteres (los acentos pesan 2)', async () => {
    expect(await leerCuerpoJson(pedir('"' + 'á'.repeat(30) + '"'), 50)).toMatchObject({ ok: false, status: 413 })
  })
})

describe('validarCuerpoPerspectivas', () => {
  const base = { ingresos: 100, gastos: 50, categorias: ['Comida'], presupuestos: [], metas: [], moneda: 'GTQ' }

  it('acepta el cuerpo del panel y devuelve forzar en false por defecto', () => {
    expect(validarCuerpoPerspectivas(base)).toEqual({ ok: true, valor: { ...base, forzar: false } })
  })

  it('conserva los campos de presupuestos y metas (la huella no cambia)', () => {
    const presupuesto = { categoria: 'Comida', limite: 1000, gastado: 10, porcentaje: 1 }
    const meta = { nombre: 'Viaje', objetivo: 10, actual: 1, porcentaje: 10, diasRestantes: 3, completada: false }
    const r = validarCuerpoPerspectivas({ ...base, presupuestos: [presupuesto], metas: [meta], forzar: true })
    expect(r).toEqual({ ok: true, valor: { ...base, presupuestos: [presupuesto], metas: [meta], forzar: true } })
  })

  it('rechaza numeros que no son finitos o son absurdos', () => {
    expect(validarCuerpoPerspectivas({ ...base, ingresos: null }).ok).toBe(false)
    expect(validarCuerpoPerspectivas({ ...base, gastos: 1e20 }).ok).toBe(false)
  })

  it('acepta 100 elementos y rechaza 101', () => {
    expect(validarCuerpoPerspectivas({ ...base, categorias: Array(100).fill('x') }).ok).toBe(true)
    expect(validarCuerpoPerspectivas({ ...base, categorias: Array(101).fill('x') }).ok).toBe(false)
  })
})

describe('validarCuerpoChat', () => {
  it('no limpia el texto del usuario: puede escribir en varias lineas', () => {
    const r = validarCuerpoChat({ messages: [{ role: 'user', content: 'linea 1\nlinea 2' }] })
    expect(r.ok && r.valor.messages[0].content).toBe('linea 1\nlinea 2')
  })

  it('acepta respuestas largas del asistente hasta el limite', () => {
    const largo = { role: 'assistant', content: 'x'.repeat(LIMITES_IA.caracteresAsistente) }
    const pregunta = { role: 'user', content: 'y' }
    expect(validarCuerpoChat({ messages: [largo, pregunta] }).ok).toBe(true)
    expect(validarCuerpoChat({ messages: [{ ...largo, content: largo.content + 'x' }, pregunta] }).ok).toBe(false)
  })

  it('descarta campos de mas en los mensajes', () => {
    const r = validarCuerpoChat({ messages: [{ role: 'user', content: 'hola', extra: 'x' }] })
    expect(r.ok && r.valor.messages).toEqual([{ role: 'user', content: 'hola' }])
  })

  it('el contexto puede faltar o venir en null', () => {
    const messages = [{ role: 'user', content: 'hola' }]
    expect(validarCuerpoChat({ messages })).toMatchObject({ ok: true, valor: { contexto: null } })
    expect(validarCuerpoChat({ messages, contexto: null })).toMatchObject({ ok: true, valor: { contexto: null } })
  })
})
