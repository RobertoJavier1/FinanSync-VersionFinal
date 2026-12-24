'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { supabase } from '@/lib/supabase/client'
import MensajeGuardado, { type PropsPestana } from './MensajeGuardado'

// cambiar la contraseña. los usuarios de Google no tienen una propia en
// Supabase: se les manda a su cuenta de Google
export default function PestanaSeguridad({ mensaje, mostrar, saving, setSaving }: PropsPestana) {
  const { user, esGoogle } = useAuth()
  const [passActual, setPassActual] = useState('')
  const [passNueva, setPassNueva] = useState('')
  const [passConfirmar, setPassConfirmar] = useState('')

  async function cambiarContrasena() {
    if (!user || !user.email) return
    if (passNueva.length < 6) {
      mostrar('error', 'La nueva contraseña debe tener al menos 6 caracteres.')
      return
    }
    if (passNueva !== passConfirmar) {
      mostrar('error', 'Las contraseñas nuevas no coinciden.')
      return
    }
    setSaving(true)

    // updateUser no pide la contrasena actual, así que se verifica a mano
    // haciendo un login con ella. Sin esto, cualquiera con la sesión abierta en
    // un equipo ajeno podría cambiar la contrasena.
    const { error: errorLogin } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: passActual,
    })

    if (errorLogin) {
      mostrar('error', 'La contraseña actual es incorrecta.')
      setSaving(false)
      return
    }

    const { error } = await supabase.auth.updateUser({ password: passNueva })

    if (error) {
      const msg = error.message.toLowerCase()
      if (msg.includes('different from the old')) {
        mostrar('error', 'La nueva contraseña debe ser distinta de la actual.')
      } else {
        mostrar('error', 'No se pudo cambiar la contraseña. Intenta de nuevo.')
      }
      setSaving(false)
      return
    }

    mostrar('ok', 'Contraseña actualizada correctamente.')
    setPassActual('')
    setPassNueva('')
    setPassConfirmar('')
    setSaving(false)
  }

  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm p-5 md:p-6 space-y-6">
      <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Seguridad</h2>

      <MensajeGuardado mensaje={mensaje} />

      {esGoogle ? (
        <div className="flex flex-col items-center justify-center py-8 text-center gap-3">
          <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center">
            <svg className="w-6 h-6" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
          </div>
          <div>
            <p className="font-medium text-slate-700 dark:text-slate-200 text-sm">Cuenta vinculada con Google</p>
            <p className="text-slate-400 dark:text-slate-500 text-xs mt-1 max-w-xs">
              Tu contraseña está administrada por Google. Para cambiarla visita myaccount.google.com.
            </p>
          </div>
          <a
            href="https://myaccount.google.com/security"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 text-xs text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800 px-4 py-2 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/30 transition-colors font-medium"
          >
            Ir a configuración de Google
          </a>
        </div>
      ) : (
        <>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Contraseña actual
              </label>
              <input
                type="password"
                value={passActual}
                onChange={(e) => setPassActual(e.target.value)}
                placeholder="Ingresa tu contraseña actual"
                className="w-full px-4 py-2.5 bg-slate-100 dark:bg-slate-700 dark:text-slate-200 dark:placeholder-slate-500 rounded-lg text-slate-700 placeholder-slate-400 outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Nueva contraseña
              </label>
              <input
                type="password"
                value={passNueva}
                onChange={(e) => setPassNueva(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="w-full px-4 py-2.5 bg-slate-100 dark:bg-slate-700 dark:text-slate-200 dark:placeholder-slate-500 rounded-lg text-slate-700 placeholder-slate-400 outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Confirmar nueva contraseña
              </label>
              <input
                type="password"
                value={passConfirmar}
                onChange={(e) => setPassConfirmar(e.target.value)}
                placeholder="Repite la nueva contraseña"
                className="w-full px-4 py-2.5 bg-slate-100 dark:bg-slate-700 dark:text-slate-200 dark:placeholder-slate-500 rounded-lg text-slate-700 placeholder-slate-400 outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              onClick={cambiarContrasena}
              disabled={saving || !passActual || !passNueva || !passConfirmar}
              className="flex items-center justify-center gap-2 w-full sm:w-auto bg-green-500 hover:bg-green-600 disabled:opacity-60 text-white text-sm font-semibold px-5 py-2.5 rounded-lg transition-colors"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Cambiar contraseña
            </button>
          </div>
        </>
      )}
    </div>
  )
}
