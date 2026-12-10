import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { borrarFactura } from '@/lib/gcs'

// elimina una transaccion y la imagen de su factura en el bucket.
//
// antes el borrado se hacia directo desde el navegador contra Supabase, y la
// imagen se quedaba huerfana en GCS: el navegador no tiene acceso al bucket.
// por eso pasa por el servidor, que si puede borrar el objeto.
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
    }

    // se lee el path antes de borrar la fila, porque despues ya no hay de donde
    // sacarlo. RLS ya limita a las transacciones del usuario; el filtro por
    // id_usuario es una segunda barrera
    const { data: transaccion, error: errorBuscar } = await supabase
      .from('transacciones')
      .select('id_transaccion, factura_path')
      .eq('id_transaccion', id)
      .eq('id_usuario', user.id)
      .maybeSingle()

    if (errorBuscar) throw errorBuscar
    if (!transaccion) {
      return NextResponse.json({ error: 'Transacción no encontrada' }, { status: 404 })
    }

    const { error: errorBorrar } = await supabase
      .from('transacciones')
      .delete()
      .eq('id_transaccion', id)
      .eq('id_usuario', user.id)

    if (errorBorrar) throw errorBorrar

    // la fila ya no existe, asi que /api/facturas/ver responde 404 aunque el
    // borrado del objeto falle. si falla se registra para limpiarlo a mano,
    // pero no se le reporta error al usuario: su transaccion si se elimino
    if (transaccion.factura_path) {
      try {
        await borrarFactura(transaccion.factura_path)
      } catch (error) {
        console.error(JSON.stringify({
          severity: 'ERROR',
          mensaje: 'No se pudo borrar la imagen de la factura en GCS',
          path: transaccion.factura_path,
          error: error instanceof Error ? error.message : String(error),
        }))
      }
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Error al eliminar transacción:', error)
    return NextResponse.json({ error: 'Error al eliminar la transacción' }, { status: 500 })
  }
}
