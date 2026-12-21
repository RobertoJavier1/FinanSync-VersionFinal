import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { consumirUsoIA } from '@/lib/limites-ia'
import { leerTextoFactura } from '@/lib/vision'
import { extraerTextoVertex, llamarVertexConRespaldo } from '@/lib/vertex'
import { MENSAJE_IMAGEN_GRANDE, peticionDemasiadoGrande, validarImagenFactura } from '@/lib/validar-imagen'
import { esFechaISO } from '@/lib/fecha-local'

// umbral para confiar en el OCR. por debajo de esto lo que saco Vision no da
// para interpretar una factura, asi que se prefiere mandarle la imagen al
// modelo en vez de trabajar con texto incompleto
const MINIMO_CARACTERES_OCR = 25

interface FacturaExtraida {
  es_factura: boolean
  monto: number | null
  fecha: string | null
  comercio: string | null
  categoria: string | null
  descripcion: string | null
}

// gemini a veces envuelve el JSON en ```json ... ``` aunque se le pida que no lo haga
function limpiarJSON(texto: string): string {
  return texto.replace(/```json\s*|```\s*/g, '').trim()
}

export async function POST(req: Request) {
  try {
    // el middleware ya exige sesion, pero se valida tambien aqui para que la
    // ruta no dependa de una sola barrera (cada llamada a Vision y a Vertex se cobra)
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
    }

    // con un archivo enorme formData() falla antes de poder revisarlo, asi
    // que el tamaño se valida primero con el encabezado
    if (peticionDemasiadoGrande(req)) {
      return NextResponse.json({ error: MENSAJE_IMAGEN_GRANDE }, { status: 400 })
    }

    const formData = await req.formData()
    const imagen = formData.get('imagen')
    const categoriasRaw = formData.get('categorias') as string | null

    // se rechaza antes de llamar a Vision o a Vertex, que se cobran por uso
    const errorImagen = validarImagenFactura(imagen)
    if (errorImagen || !(imagen instanceof File)) {
      return NextResponse.json({ error: errorImagen ?? 'No se recibió ninguna imagen' }, { status: 400 })
    }

    // 10 facturas por dia: se cuenta despues de validar la imagen (una imagen
    // rechazada no gasta cupo) y antes de llamar a Vision y a Vertex
    const limiteAlcanzado = await consumirUsoIA(supabase, 'factura')
    if (limiteAlcanzado) {
      return NextResponse.json({ error: limiteAlcanzado }, { status: 429 })
    }

    let categorias: string[] = []
    try {
      const lista: unknown = categoriasRaw ? JSON.parse(categoriasRaw) : []
      if (Array.isArray(lista)) categorias = lista.filter((c): c is string => typeof c === 'string')
    } catch {
      // categorias mal formadas: se sigue sin sugerir categoria
    }
    const bytes = Buffer.from(await imagen.arrayBuffer())

    // paso 1: OCR con Cloud Vision.
    //
    // Vision no siempre saca texto util: una factura arrugada, con poca luz o
    // impresa en termico descolorido puede darle muy poco. Eso NO significa que
    // la imagen no sirva, porque el modelo multimodal muchas veces si la lee.
    // Por eso el OCR es solo un atajo barato: si devuelve texto suficiente se
    // usa, y si no (texto corto, vacio, o Vision caido) se manda la imagen
    // completa al modelo como antes. Nunca se rechaza una imagen aqui: quien
    // decide si es factura o no es el modelo, mas abajo.
    let textoFactura: string | null = null
    try {
      const texto = await leerTextoFactura(bytes)
      console.log(`Vision: ${texto.length} caracteres extraidos`)

      if (texto.length >= MINIMO_CARACTERES_OCR) {
        textoFactura = texto
      } else {
        console.log('Vision saco poco texto, se manda la imagen completa al modelo')
      }
    } catch (error) {
      console.error('Vision fallo, se manda la imagen completa al modelo:', error)
    }

    const instruccionCategoria = categorias.length
      ? `Elige la categoría más adecuada de esta lista exacta (usa el texto tal cual aparece): ${categorias.join(', ')}. Si ninguna encaja bien, usa null.`
      : 'No hay categorías disponibles, deja "categoria" en null.'

    const formatoRespuesta = `Responde ÚNICAMENTE con un objeto JSON válido, sin texto adicional ni markdown, con esta forma exacta:
{
  "es_factura": true o false (false si no parece un recibo/factura o está demasiado incompleto/ilegible),
  "monto": número (el total pagado, sin símbolo de moneda) o null,
  "fecha": "YYYY-MM-DD" o null si no se distingue,
  "comercio": "nombre del comercio/tienda" o null,
  "categoria": string o null,
  "descripcion": "breve descripción, ej. nombre del comercio o tipo de compra" o null
}

${instruccionCategoria}`

    // paso 2: interpretacion. con texto se manda solo texto (mucho mas barato
    // en tokens); sin texto se manda la imagen igual que antes
    const partes = textoFactura
      ? [{
          text: `Analiza el siguiente texto, extraído por OCR de una factura o recibo de compra, y extrae los datos.

--- TEXTO DE LA FACTURA ---
${textoFactura}
--- FIN DEL TEXTO ---

${formatoRespuesta}
Si el texto no corresponde a una factura o está demasiado incompleto, responde con "es_factura": false y el resto de campos en null.`,
        }]
      : [
          {
            text: `Analiza esta imagen de una factura o recibo de compra y extrae los datos.

${formatoRespuesta}
Si la imagen está borrosa, incompleta o no es una factura, responde con "es_factura": false y el resto de campos en null.`,
          },
          { inline_data: { mime_type: imagen.type, data: bytes.toString('base64') } },
        ]

    const res = await llamarVertexConRespaldo({
      contents: [{ role: 'user', parts: partes }],
    })

    if (!res.ok) {
      const err = await res.text()
      console.error('Error de Vertex AI:', err)
      return NextResponse.json({ error: 'Error al analizar la factura' }, { status: 500 })
    }

    const data = await res.json().catch(() => null)
    const textoRespuesta = extraerTextoVertex(data) ?? ''

    let resultado: FacturaExtraida
    try {
      resultado = JSON.parse(limpiarJSON(textoRespuesta))
    } catch {
      console.error('No se pudo parsear la respuesta del modelo:', textoRespuesta)
      return NextResponse.json({ error: 'No se pudo leer la factura, intenta con otra imagen' }, { status: 422 })
    }

    if (!resultado || typeof resultado !== 'object' || !resultado.es_factura) {
      return NextResponse.json({ error: 'La imagen no parece ser una factura legible' }, { status: 422 })
    }

    // se le pide "YYYY-MM-DD", pero el modelo a veces responde "20/12/2026",
    // con hora o una fecha que no existe. en ese caso se manda null y el
    // formulario se queda con la fecha que ya tenia (hoy, o la del usuario)
    const fecha = esFechaISO(resultado.fecha) ? resultado.fecha : null
    if (resultado.fecha != null && fecha === null) {
      console.error('Fecha de factura con formato invalido, se descarta:', resultado.fecha)
    }

    return NextResponse.json({ ...resultado, fecha })
  } catch (error) {
    console.error('Factura OCR error:', error)
    return NextResponse.json({ error: 'Error al procesar la imagen' }, { status: 500 })
  }
}
