'use client'

import { useState } from 'react'
import { X } from 'lucide-react'
import type { Meta } from '@/lib/metas'
import type { ProgresoMeta } from '@/lib/progreso'

// avisos de progreso arriba de la lista: metas completas, al 75% y al 50%. cada
// uno se cierra con su X y vuelve a salir al entrar otra vez a la pagina
export default function AvisosMetas({ metas }: { metas: (Meta & ProgresoMeta)[] }) {
  const [cerrados, setCerrados] = useState<Set<string>>(new Set())

  function cerrar(aviso: string) {
    setCerrados((prev) => new Set(prev).add(aviso))
  }

  const completadas = metas.filter((m) => m.completada)
  const al75 = metas.filter((m) => !m.completada && m.porcentaje >= 75)
  const al50 = metas.filter((m) => !m.completada && m.porcentaje >= 50 && m.porcentaje < 75)
  if (completadas.length === 0 && al75.length === 0 && al50.length === 0) return null

  return (
    <div className="space-y-2">
      {completadas.length > 0 && !cerrados.has('completadas') && (
        <div className="flex items-center justify-between gap-3 bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 rounded-xl px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="text-lg leading-none">🎉</span>
            <p className="text-sm font-medium text-green-700 dark:text-green-400">
              {completadas.length === 1
                ? `¡Completaste tu meta "${completadas[0].nombre}"!`
                : `¡Completaste ${completadas.length} metas de ahorro!`}
            </p>
          </div>
          <button onClick={() => cerrar('completadas')} className="text-green-400 hover:text-green-600 dark:hover:text-green-300 flex-shrink-0 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {al75.length > 0 && !cerrados.has('al75') && (
        <div className="flex items-center justify-between gap-3 bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 rounded-xl px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="text-lg leading-none">📈</span>
            <p className="text-sm font-medium text-blue-700 dark:text-blue-400">
              {al75.length === 1
                ? `"${al75[0].nombre}" está al ${Math.floor(al75[0].porcentaje)}% — ¡casi lista!`
                : `${al75.length} metas superaron el 75% de su objetivo.`}
            </p>
          </div>
          <button onClick={() => cerrar('al75')} className="text-blue-400 hover:text-blue-600 dark:hover:text-blue-300 flex-shrink-0 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {al50.length > 0 && !cerrados.has('al50') && (
        <div className="flex items-center justify-between gap-3 bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800 rounded-xl px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="text-lg leading-none">💪</span>
            <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
              {al50.length === 1
                ? `"${al50[0].nombre}" está a la mitad del camino (${Math.floor(al50[0].porcentaje)}%).`
                : `${al50.length} metas superaron el 50% de su objetivo.`}
            </p>
          </div>
          <button onClick={() => cerrar('al50')} className="text-amber-400 hover:text-amber-600 dark:hover:text-amber-300 flex-shrink-0 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  )
}
