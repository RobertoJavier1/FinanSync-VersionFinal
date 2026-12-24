'use client'

import { X } from 'lucide-react'
import { useFinanzas } from '@/context/FinanzasContext'
import type { EstadoNuevaCategoria } from '@/hooks/useNuevaCategoria'

// boton "+ Nueva categoría" y la fila para escribirla, debajo del selector de
// categoria de un formulario. recibe lo que devuelve useNuevaCategoria.
// con oculta no se ven ni el boton ni la fila, pero el error si: pudo fallar
// mientras aparecia otra cosa en su lugar
export default function NuevaCategoria({ estado, oculta = false }: { estado: EstadoNuevaCategoria; oculta?: boolean }) {
  const { finanzasLoaded } = useFinanzas()
  const { abierta, nombre, setNombre, agregando, error, abrir, cancelar, agregar } = estado

  return (
    <>
      {oculta ? null : abierta ? (
        <div className="mt-2 flex items-center gap-2">
          <input
            type="text"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                agregar()
              }
            }}
            placeholder="Nombre de la categoría"
            autoFocus
            className="flex-1 min-w-0 px-3 py-2 bg-slate-100 dark:bg-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-green-500"
          />
          <button
            type="button"
            onClick={agregar}
            disabled={agregando || !finanzasLoaded || !nombre.trim()}
            className="shrink-0 text-xs font-medium text-green-600 dark:text-green-400 underline disabled:opacity-50"
          >
            {agregando ? 'Agregando...' : 'Agregar'}
          </button>
          <button
            type="button"
            onClick={cancelar}
            aria-label="Cancelar"
            className="shrink-0 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={abrir}
          className="mt-2 text-xs font-medium text-green-600 dark:text-green-400 hover:underline"
        >
          + Nueva categoría
        </button>
      )}
      {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
    </>
  )
}
