'use client'

import { Calendar, Trash2 } from 'lucide-react'
import { useFinanzas } from '@/context/FinanzasContext'
import { diasRestantes, formatearFechaMeta, type Meta } from '@/lib/metas'
import { aporteMensual, type ProgresoMeta } from '@/lib/progreso'
import Icono from '@/components/Icono'

interface Props {
  meta: Meta & ProgresoMeta
  onAportar: () => void
  onEliminar: () => void
}

// una meta de la lista: progreso, montos, dias que faltan y boton para aportar
export default function TarjetaMeta({ meta, onAportar, onEliminar }: Props) {
  const { formatear } = useFinanzas()
  const dias = diasRestantes(meta.fechaLimite)
  const monthlyNeeded = aporteMensual(meta.restante, dias)

  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl p-5">
      {/* encabezado con icono, nombre y fecha limite */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center text-xl flex-shrink-0"
            style={{ backgroundColor: `${meta.colorHex}33` }}
          >
            {/* icono del color de la meta sobre un fondo tenue del mismo color (33 = 20% de opacidad) */}
            <Icono valor={meta.icono} className="w-5 h-5" color={meta.colorHex} />
          </div>
          <div>
            <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-sm">{meta.nombre}</h3>
            <div className="flex items-center gap-1 text-slate-400 dark:text-slate-500 text-xs mt-0.5">
              <Calendar className="w-3 h-3" />
              {formatearFechaMeta(meta.fechaLimite)}
            </div>
          </div>
        </div>
        <button
          onClick={onEliminar}
          className="text-red-400 hover:text-red-600 transition-colors flex-shrink-0"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {/* barra de progreso con el color de la meta */}
      <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
        <span>Progreso</span>
        <span>{Math.min(meta.porcentaje, 100).toFixed(1)}%</span>
      </div>
      <div className="h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden mb-4">
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${Math.min(meta.porcentaje, 100)}%`, backgroundColor: meta.colorHex }}
        />
      </div>

      {/* montos actual y objetivo */}
      <div className="grid grid-cols-2 gap-4 mb-3">
        <div>
          <p className="text-slate-400 dark:text-slate-500 text-xs">Actual</p>
          <p className="font-bold text-slate-800 dark:text-slate-100 text-sm">{formatear(meta.actual, meta.monedaOrigen)}</p>
        </div>
        <div>
          <p className="text-slate-400 dark:text-slate-500 text-xs">Meta</p>
          <p className="font-bold text-slate-800 dark:text-slate-100 text-sm">{formatear(meta.objetivo, meta.monedaOrigen)}</p>
        </div>
      </div>

      {/* detalles: restante, dias y promedio mensual necesario */}
      <div className="space-y-1.5 text-xs border-t border-slate-100 dark:border-slate-700 pt-3 mb-4">
        <div className="flex justify-between">
          <span className="text-slate-500 dark:text-slate-400">Restante</span>
          <span className="text-slate-700 dark:text-slate-200 font-medium">{formatear(meta.restante)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500 dark:text-slate-400">Días hasta la fecha límite</span>
          <span className="font-medium" style={{ color: meta.colorHex }}>{dias} días</span>
        </div>
        {monthlyNeeded > 0 && (
          <div className="flex justify-between">
            <span className="text-slate-500 dark:text-slate-400">Promedio mensual necesario</span>
            <span className="text-slate-700 dark:text-slate-200 font-medium">{formatear(monthlyNeeded)}</span>
          </div>
        )}
      </div>

      {/* boton para agregar contribucion o badge de completada */}
      {meta.completada ? (
        <div className="w-full py-2.5 bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400 rounded-lg font-medium text-sm text-center">
          ¡Meta completada! 🎉
        </div>
      ) : (
        <button
          onClick={onAportar}
          className="w-full py-2.5 text-white rounded-lg font-medium text-sm transition-opacity hover:opacity-90"
          style={{ backgroundColor: meta.colorHex }}
        >
          Agregar Contribución
        </button>
      )}
    </div>
  )
}
