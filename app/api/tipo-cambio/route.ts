import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { leerTasas, URL_TASAS } from '@/lib/tasas-cambio'

// si la API de tasas no contesta en este tiempo se responde 502 en vez de
// dejar la peticion colgada
const TIEMPO_LIMITE_MS = 10_000

function errorTasas(mensaje: string, detalle: unknown) {
  console.error(JSON.stringify({
    severity: 'ERROR',
    mensaje,
    detalle: detalle instanceof Error ? detalle.message : detalle,
  }))
  return NextResponse.json({ error: 'No se pudo obtener el tipo de cambio' }, { status: 502 })
}

// proxy hacia la API publica de tipos de cambio — evita exponer la URL externa al cliente
export async function GET() {
  // el middleware ya exige sesion, pero se valida tambien aqui para que la
  // ruta no dependa de una sola barrera
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
  }

  try {
    // revalidate: 86400 = Next.js cachea la respuesta 24 horas para no llamar la API en cada request
    const res = await fetch(URL_TASAS, {
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(TIEMPO_LIMITE_MS),
    })
    if (!res.ok) return errorTasas('La API de tipos de cambio respondio con error', res.status)

    // data.usd es un objeto con todas las monedas relativas al dolar, ej: { gtq: 7.76, mxn: 17.2, ... }.
    // si cambia de formato se responde error, no un objeto vacio que el
    // cliente tomaria como tasas validas
    const data: unknown = await res.json()
    const tasas = leerTasas((data as { usd?: unknown } | null)?.usd)
    if (!tasas) return errorTasas('La API de tipos de cambio devolvio un formato inesperado', null)

    return NextResponse.json(tasas)
  } catch (error) {
    // falla de red, tiempo agotado o JSON invalido
    return errorTasas('No se pudo consultar la API de tipos de cambio', error)
  }
}
