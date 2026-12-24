'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, Trash2 } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useConfirmar } from '@/context/ConfirmContext'
import { supabase } from '@/lib/supabase/client'
import MensajeGuardado, { type PropsPestana } from './MensajeGuardado'

// nombre del usuario y eliminar la cuenta
export default function PestanaPerfil({ mensaje, mostrar, saving, setSaving }: PropsPestana) {
  const { user, nombre: nombreSesion } = useAuth()
  const router = useRouter()
  const confirmar = useConfirmar()
  const [nombre, setNombre] = useState(nombreSesion)

  // carga el nombre real del usuario desde la sesion de Supabase
  useEffect(() => {
    setNombre(nombreSesion)
  }, [nombreSesion])

  async function guardarPerfil() {
    if (!user || !nombre.trim()) return
    setSaving(true)
    const limpio = nombre.trim()

    // el nombre se guarda en dos sitios: en user_metadata de la sesion (para
    // mostrarlo sin consultar la base) y en la tabla usuarios
    const { error: errorAuth } = await supabase.auth.updateUser({ data: { nombre: limpio } })
    if (errorAuth) {
      mostrar('error', 'No se pudo actualizar el perfil.')
      setSaving(false)
      return
    }

    const { error: errorPerfil } = await supabase
      .from('usuarios')
      .update({ nombre: limpio })
      .eq('id_usuario', user.id)

    // el estado de cuenta mensual lee el nombre de esta tabla: si falla aqui no
    // se puede decir que se guardo. no se revierte user_metadata; al reintentar
    // se guardan los dos
    if (errorPerfil) {
      console.error(errorPerfil)
      mostrar('error', 'No se pudo guardar el nombre. Intenta de nuevo.')
      setSaving(false)
      return
    }

    mostrar('ok', 'Perfil actualizado correctamente.')
    setSaving(false)
  }

  async function eliminarCuenta() {
    if (!user) return
    const ok = await confirmar({
      titulo: '¿Eliminar tu cuenta?',
      mensaje: 'Se borrarán tu perfil, transacciones, presupuestos y metas. Esta acción no se puede deshacer.',
      textoConfirmar: 'Eliminar cuenta',
    })
    if (!ok) return
    setSaving(true)

    // borrar de auth.users exige permisos de servicio, así que se delega en la
    // función eliminar_mi_cuenta() de Postgres, que solo puede borrar al usuario
    // que la invoca. Las transacciones, metas, presupuestos y el perfil se van
    // con ella por el ON DELETE CASCADE del schema.
    const { error } = await supabase.rpc('eliminar_mi_cuenta')

    if (error) {
      mostrar('error', 'No se pudo eliminar la cuenta.')
      setSaving(false)
      return
    }

    await supabase.auth.signOut()
    router.refresh()
    router.push('/')
  }

  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm p-5 md:p-6 space-y-5">
      <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Información personal</h2>

      <MensajeGuardado mensaje={mensaje} />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Nombre completo</label>
          <input
            type="text"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            className="w-full px-4 py-2.5 bg-slate-100 dark:bg-slate-700 dark:text-slate-200 rounded-lg text-slate-700 outline-none focus:ring-2 focus:ring-green-400 text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Correo electrónico</label>
          <input
            type="email"
            value={user?.email || ''}
            disabled
            className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-700/50 rounded-lg text-slate-400 dark:text-slate-500 outline-none text-sm cursor-not-allowed"
          />
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">El correo no se puede cambiar.</p>
        </div>
      </div>

      <div className="pt-2 border-t border-slate-100 dark:border-slate-700 flex justify-end">
        <button
          onClick={guardarPerfil}
          disabled={saving}
          className="flex items-center justify-center gap-2 w-full sm:w-auto bg-green-500 hover:bg-green-600 disabled:opacity-60 text-white text-sm font-semibold px-5 py-2.5 rounded-lg transition-colors"
        >
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          Guardar cambios
        </button>
      </div>

      {/* Zona peligrosa */}
      <div className="pt-2 border-t border-slate-100 dark:border-slate-700">
        <h3 className="text-sm font-semibold text-red-500 mb-3">Zona peligrosa</h3>
        <button
          onClick={eliminarCuenta}
          disabled={saving}
          className="flex items-center gap-2 text-sm text-red-500 border border-red-200 dark:border-red-800 hover:bg-red-50 dark:hover:bg-red-900/30 disabled:opacity-60 px-4 py-2 rounded-lg transition-colors"
        >
          <Trash2 className="w-4 h-4" />
          Eliminar cuenta permanentemente
        </button>
      </div>
    </div>
  )
}
