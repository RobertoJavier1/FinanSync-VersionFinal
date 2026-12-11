import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { extraerTextoVertex, llamarVertexConRespaldo } from '@/lib/vertex'

const TIPOS_PERSPECTIVA = ['alerta', 'positivo', 'sugerencia'] as const

interface Perspectiva {
  titulo: string
  descripcion: string
  tipo: (typeof TIPOS_PERSPECTIVA)[number]
  ahorro?: number
}

// el modelo no siempre respeta el formato pedido: se aceptan solo las
// perspectivas con titulo, descripcion y un tipo valido, y "ahorro" solo si es
// un numero positivo
function validarPerspectivas(valor: unknown): Perspectiva[] | null {
  const lista = (valor as { perspectivas?: unknown } | null)?.perspectivas
  if (!Array.isArray(lista)) return null

  const validas: Perspectiva[] = []
  for (const item of lista) {
    const p = item as Partial<Record<keyof Perspectiva, unknown>> | null
    if (
      !p ||
      typeof p.titulo !== 'string' || !p.titulo.trim() ||
      typeof p.descripcion !== 'string' || !p.descripcion.trim() ||
      !TIPOS_PERSPECTIVA.includes(p.tipo as Perspectiva['tipo'])
    ) continue

    validas.push({
      titulo: p.titulo,
      descripcion: p.descripcion,
      tipo: p.tipo as Perspectiva['tipo'],
      ...(typeof p.ahorro === 'number' && Number.isFinite(p.ahorro) && p.ahorro > 0 ? { ahorro: p.ahorro } : {}),
    })
  }
  return validas.length > 0 ? validas : null
}

// se llama por Vertex AI y no por la API key de AI Studio: la autenticacion es
// con la cuenta de servicio finansync-runtime, controlada por IAM

export async function POST(req: Request) {
  try {
    // el middleware ya exige sesion, pero se valida tambien aqui para que la
    // ruta no dependa de una sola barrera (gasta cuota de Vertex AI)
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
    }

    // recibe los datos financieros del mes enviados desde components/asistente/PanelPerspectivas.tsx
    const { ingresos, gastos, categorias, presupuestos, metas, moneda = 'GTQ' } = await req.json()

    // construye la seccion de presupuestos solo si hay datos, para no confundir a gemini con texto vacio
    const seccionPresupuestos = presupuestos?.length > 0
      ? `\nPresupuestos del mes:\n${presupuestos.map((p: { categoria: string; limite: number; gastado: number; porcentaje: number }) =>
          `- ${p.categoria}: ${p.gastado} ${moneda} gastado de ${p.limite} ${moneda} (${p.porcentaje}%)`
        ).join('\n')}`
      : ''

    // construye la seccion de metas solo si hay datos, igual que presupuestos
    const seccionMetas = metas?.length > 0
      ? `\nMetas de ahorro:\n${metas.map((m: { nombre: string; objetivo: number; actual: number; porcentaje: number; diasRestantes: number; completada: boolean }) =>
          m.completada
            ? `- ${m.nombre}: ¡Completada! (${m.actual} ${moneda} de ${m.objetivo} ${moneda})`
            : `- ${m.nombre}: ${m.actual} ${moneda} de ${m.objetivo} ${moneda} (${m.porcentaje}%) — ${m.diasRestantes} días restantes`
        ).join('\n')}`
      : ''

    // prompt de una sola vuelta, no hay historial — gemini responde con exactamente 5 perspectivas en JSON
    const prompt = `
Eres un asesor financiero personal. Analiza los siguientes datos del usuario y genera exactamente 5 perspectivas útiles y específicas basadas en su situación real.

Datos del mes actual (moneda: ${moneda}):
- Ingresos: ${ingresos} ${moneda}
- Gastos: ${gastos} ${moneda}
- Categorías de gasto: ${categorias.length > 0 ? categorias.join(', ') : 'ninguna'}
${seccionPresupuestos}
${seccionMetas}

Instrucciones:
- Mezcla observaciones, alertas y recomendaciones accionables en una sola lista.
- Si hay presupuestos cerca del límite o superados, menciónalos específicamente.
- Si hay metas con poco progreso o poco tiempo restante, menciónalas específicamente.
- El campo "ahorro" es opcional: inclúyelo solo cuando la perspectiva sea una recomendación que permita estimar un ahorro mensual concreto en ${moneda}. Si no aplica, omite el campo o ponlo en 0.

Responde ÚNICAMENTE con este JSON, sin texto adicional:
{
  "perspectivas": [
    { "titulo": "...", "descripcion": "...", "tipo": "alerta" | "positivo" | "sugerencia", "ahorro": 0 },
    { "titulo": "...", "descripcion": "...", "tipo": "alerta" | "positivo" | "sugerencia", "ahorro": 0 },
    { "titulo": "...", "descripcion": "...", "tipo": "alerta" | "positivo" | "sugerencia", "ahorro": 0 },
    { "titulo": "...", "descripcion": "...", "tipo": "alerta" | "positivo" | "sugerencia", "ahorro": 0 },
    { "titulo": "...", "descripcion": "...", "tipo": "alerta" | "positivo" | "sugerencia", "ahorro": 0 }
  ]
}
`

    const res = await llamarVertexConRespaldo({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
    })

    if (!res.ok) {
      const err = await res.text()
      console.error('Error de Vertex AI:', err)
      return NextResponse.json({ error: 'Error al generar perspectivas' }, { status: 500 })
    }

    const data = await res.json().catch(() => null)
    const text = extraerTextoVertex(data)
    if (!text) {
      return NextResponse.json({ error: 'No se pudieron generar las perspectivas, intenta de nuevo' }, { status: 502 })
    }

    // gemini a veces envuelve el JSON en bloques ```json ... ```, se limpian antes de parsear
    let parsed: unknown
    try {
      parsed = JSON.parse(text.replace(/```json|```/g, '').trim())
    } catch {
      console.error('Perspectivas: el modelo no devolvio JSON valido:', text.slice(0, 500))
      return NextResponse.json({ error: 'No se pudieron generar las perspectivas, intenta de nuevo' }, { status: 502 })
    }

    const perspectivas = validarPerspectivas(parsed)
    if (!perspectivas) {
      console.error('Perspectivas: el JSON no trae perspectivas validas:', text.slice(0, 500))
      return NextResponse.json({ error: 'No se pudieron generar las perspectivas, intenta de nuevo' }, { status: 502 })
    }

    return NextResponse.json({ perspectivas })
  } catch (error) {
    console.error('Error llamando a Vertex AI:', error)
    return NextResponse.json({ error: 'Error al generar perspectivas' }, { status: 500 })
  }
}
