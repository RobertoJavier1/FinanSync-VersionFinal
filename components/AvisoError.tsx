'use client'

import { AlertTriangle, X } from 'lucide-react'

// Aviso de error de una acción hecha fuera de un modal (por ejemplo, eliminar
// desde la lista). Sin él, la falla solo quedaba en la consola y el elemento
// seguía en pantalla sin explicación. Se cierra con la X.
export default function AvisoError({ mensaje, onCerrar }: { mensaje: string; onCerrar: () => void }) {
  if (!mensaje) return null

  return (
    <div
      role="alert"
      className="flex items-start gap-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl px-4 py-3 text-sm text-red-700 dark:text-red-300"
    >
      <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden />
      <p className="flex-1">{mensaje}</p>
      <button
        onClick={onCerrar}
        aria-label="Cerrar aviso"
        className="text-red-400 hover:text-red-600 dark:hover:text-red-200"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  )
}
