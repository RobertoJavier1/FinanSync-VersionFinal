import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { extraerTextoVertex, llamarVertexConRespaldo } from '@/lib/vertex'
import { consumirUsoIA } from '@/lib/limites-ia'
import { huellaPerspectivas, validarPerspectivas } from '@/lib/perspectivas'
import type { Json } from '@/lib/supabase/types'
import { fechaGuatemala } from '@/lib/fecha-guatemala'

// Respuesta de la ruta:
//   perspectivas     las 5 tarjetas
//   generadoEn       cuando se genero ese analisis (ISO)
//   guardado         true si se devolvio el ultimo guardado en vez de uno nuevo
//   limiteAlcanzado  mensaje si ya no quedan analisis hoy (se devuelve el guardado)
//   diaLimite        dia de Guatemala ("YYYY-MM-DD") al que aplica ese limite:
//                    pasada la medianoche el navegador vuelve a habilitar Regenerar
//
// Flujo:
//   1. si los datos son los mismos del ultimo analisis guardado y no se pidio
//      regenerar, se devuelve el guardado: no llama a Vertex ni gasta cupo
//   2. si no, se gasta 1 de los 5 analisis del dia (migracion 0009)
//   3. sin cupo, se devuelve el ultimo guardado con el aviso; si no hay ninguno, 429
//   4. con cupo, se genera uno nuevo con Vertex y se guarda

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

    // recibe los datos financieros del mes enviados desde components/asistente/PanelPerspectivas.tsx;
    // forzar = true cuando el usuario le da "Regenerar"
    const cuerpo = await req.json()
    const ingresos: number = Number(cuerpo.ingresos) || 0
    const gastos: number = Number(cuerpo.gastos) || 0
    const categorias: string[] = Array.isArray(cuerpo.categorias) ? cuerpo.categorias : []
    const presupuestos = Array.isArray(cuerpo.presupuestos) ? cuerpo.presupuestos : []
    const metas = Array.isArray(cuerpo.metas) ? cuerpo.metas : []
    const moneda: string = typeof cuerpo.moneda === 'string' ? cuerpo.moneda : 'GTQ'
    const forzar = cuerpo.forzar === true

    const huella = huellaPerspectivas({ ingresos, gastos, categorias, presupuestos, metas, moneda })

    const { data: guardada, error: errorGuardada } = await supabase
      .from('perspectivas_guardadas')
      .select('huella, perspectivas, generado_en')
      .eq('id_usuario', user.id)
      .maybeSingle()
    // si la tabla no existe todavia (migracion 0009 sin aplicar) se sigue como antes
    if (errorGuardada) console.error('No se pudo leer el ultimo analisis guardado:', errorGuardada.message)
    const perspectivasGuardadas = guardada ? validarPerspectivas(guardada.perspectivas) : null

    // 1. mismos datos que el ultimo analisis: se reutiliza
    if (perspectivasGuardadas && guardada?.huella === huella && !forzar) {
      return NextResponse.json({ perspectivas: perspectivasGuardadas, generadoEn: guardada.generado_en, guardado: true })
    }

    // 2 y 3. hace falta uno nuevo: se gasta cupo antes de llamar a Vertex
    const limiteAlcanzado = await consumirUsoIA(supabase, 'perspectivas')
    if (limiteAlcanzado) {
      if (perspectivasGuardadas && guardada) {
        return NextResponse.json({
          perspectivas: perspectivasGuardadas,
          generadoEn: guardada.generado_en,
          guardado: true,
          limiteAlcanzado,
          diaLimite: fechaGuatemala(new Date()),
        })
      }
      return NextResponse.json({ error: limiteAlcanzado }, { status: 429 })
    }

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

    // 4. se guarda como el ultimo analisis. si falla no se pierde la respuesta:
    // solo se generara otro la proxima vez
    const generadoEn = new Date().toISOString()
    const { error: errorGuardar } = await supabase
      .from('perspectivas_guardadas')
      .upsert({ id_usuario: user.id, huella, perspectivas: perspectivas as unknown as Json, generado_en: generadoEn })
    if (errorGuardar) console.error('No se pudo guardar el analisis:', errorGuardar.message)

    return NextResponse.json({ perspectivas, generadoEn, guardado: false })
  } catch (error) {
    console.error('Error llamando a Vertex AI:', error)
    return NextResponse.json({ error: 'Error al generar perspectivas' }, { status: 500 })
  }
}
