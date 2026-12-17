'use client'

import { AlertTriangle, RotateCw } from 'lucide-react'
import { useFinanzas } from '@/context/FinanzasContext'

// Aviso de todo el área privada cuando no cargó la configuración (moneda y
// categorías). Mientras tanto no se puede guardar nada que dependa de ella, así
// que se dice por qué y se ofrece reintentar en vez de dejar "Cargando..." sin fin.
export default function AvisoFinanzas() {
  const { finanzasError, recargarFinanzas } = useFinanzas()
  if (!finanzasError) return null

  return (
    <div className="px-4 pt-4 md:px-6 md:pt-6">
      <div
        role="alert"
        className="flex flex-col sm:flex-row sm:items-center gap-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl px-4 py-3"
      >
        <div className="flex items-start gap-2 flex-1 text-sm text-amber-700 dark:text-amber-300">
          <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden />
          <p>
            No se pudieron cargar tus preferencias (moneda y categorías). Hasta que carguen no
            se pueden guardar transacciones, presupuestos ni metas.
          </p>
        </div>
        <button
          onClick={recargarFinanzas}
          className="flex items-center justify-center gap-2 bg-green-500 hover:bg-green-600 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors whitespace-nowrap"
        >
          <RotateCw className="w-4 h-4" aria-hidden />
          Reintentar
        </button>
      </div>
    </div>
  )
}
