// Límites diarios de IA por usuario (20 mensajes de chat, 10 facturas,
// 5 análisis de Perspectivas).
//
// El conteo y los límites viven en Supabase (supabase/migrations/0007 y 0009): la
// función consumir_uso_ia suma 1 al contador de hoy solo si queda cupo, en una
// sola operación. Las rutas la llaman justo antes de Vision o Vertex y, si no
// hay cupo, responden 429 sin llamar a Google.
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './supabase/types'

export type TipoUsoIA = 'chat' | 'factura' | 'perspectivas'

const MENSAJES: Record<TipoUsoIA, (limite: number) => string> = {
  chat: (limite) =>
    `Llegaste al límite de ${limite} mensajes del asistente por hoy. Se reinicia a medianoche.`,
  factura: (limite) =>
    `Llegaste al límite de ${limite} facturas analizadas por hoy (se reinicia a medianoche)`,
  perspectivas: (limite) =>
    `Ya usaste tus ${limite} análisis de hoy. Mañana puedes generar uno nuevo.`,
}

/**
 * Cuenta una llamada de IA del usuario de la sesión.
 *
 * Devuelve null si puede seguir, o el mensaje para responder con HTTP 429 si
 * ya llegó al límite del día.
 *
 * Si la función de Supabase falla (por ejemplo, la migración 0007 aún no está
 * aplicada en esa base) se deja pasar y se registra el error: es preferible
 * que la IA funcione sin límite un rato a que deje de funcionar para todos.
 */
export async function consumirUsoIA(
  supabase: SupabaseClient<Database>,
  tipo: TipoUsoIA,
): Promise<string | null> {
  const { data, error } = await supabase.rpc('consumir_uso_ia', { p_tipo: tipo })

  if (error) {
    console.error(JSON.stringify({
      severity: 'ERROR',
      mensaje: 'No se pudo revisar el límite diario de IA; se deja pasar',
      tipo,
      error: error.message,
    }))
    return null
  }

  const resultado = data?.[0]
  if (!resultado || resultado.permitido) return null
  return MENSAJES[tipo](resultado.limite)
}
