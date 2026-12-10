// Pruebas de extraerTextoVertex (lib/vertex.ts).
//
// No llaman a Vertex: usan respuestas inventadas con la misma forma que las de
// generateContent, incluidas las que traen 200 sin texto (prompt bloqueado,
// finishReason SAFETY, solo razonamiento). Se corren con `npm test`.
import { describe, expect, it, vi } from 'vitest'
import { extraerTextoVertex } from '@/lib/vertex'

// extraerTextoVertex registra con console.error cuando no hay texto; se
// silencia para que la salida de las pruebas quede limpia
vi.spyOn(console, 'error').mockImplementation(() => {})

describe('extraerTextoVertex', () => {
  it('devuelve el texto de una respuesta normal', () => {
    const data = { candidates: [{ content: { parts: [{ text: 'Hola' }] } }] }
    expect(extraerTextoVertex(data)).toBe('Hola')
  })

  it('junta varias partes de texto y quita espacios de los extremos', () => {
    const data = { candidates: [{ content: { parts: [{ text: ' Hola, ' }, { text: 'Roberto ' }] } }] }
    expect(extraerTextoVertex(data)).toBe('Hola, Roberto')
  })

  it('ignora las partes de razonamiento del modelo (thought)', () => {
    const data = {
      candidates: [{ content: { parts: [{ text: 'pensando...', thought: true }, { text: 'Respuesta' }] } }],
    }
    expect(extraerTextoVertex(data)).toBe('Respuesta')
  })

  it('devuelve null si solo hay razonamiento', () => {
    const data = { candidates: [{ content: { parts: [{ text: 'pensando...', thought: true }] } }] }
    expect(extraerTextoVertex(data)).toBeNull()
  })

  it('devuelve null con el prompt bloqueado (candidates vacio)', () => {
    expect(extraerTextoVertex({ candidates: [] })).toBeNull()
  })

  it('devuelve null si el candidato no trae content (finishReason SAFETY)', () => {
    expect(extraerTextoVertex({ candidates: [{ finishReason: 'SAFETY' }] })).toBeNull()
  })

  it('devuelve null con respuestas que no son objetos', () => {
    expect(extraerTextoVertex(null)).toBeNull()
    expect(extraerTextoVertex(undefined)).toBeNull()
    expect(extraerTextoVertex('texto suelto')).toBeNull()
    expect(extraerTextoVertex({})).toBeNull()
  })

  it('ignora partes sin texto o con un text que no es string', () => {
    const data = { candidates: [{ content: { parts: [null, { inline_data: {} }, { text: 42 }, { text: 'ok' }] } }] }
    expect(extraerTextoVertex(data)).toBe('ok')
  })
})
