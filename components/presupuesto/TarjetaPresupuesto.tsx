'use client'

import { AlertTriangle, Trash2, TrendingDown } from 'lucide-react'
import { useFinanzas } from '@/context/FinanzasContext'
import type { Presupuesto } from '@/lib/presupuestos'
import type { ProgresoPresupuesto } from '@/lib/progreso'
import Icono from '@/components/Icono'

interface Props {
  presupuesto: Presupuesto & ProgresoPresupuesto
  onEliminar: () => void
}

// un presupuesto de la lista: cuanto se lleva gastado y cuanto queda
export default function TarjetaPresupuesto({ presupuesto, onEliminar }: Props) {
  const { formatear } = useFinanzas()
  const { gastado, restante, porcentaje } = presupuesto
  const isOver = porcentaje > 100
  const isWarning = porcentaje >= 80 && !isOver

  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl p-5 border-l-4" style={{ borderLeftColor: presupuesto.colorHex }}>
      <div className="flex justify-between items-start mb-3">
        <div className="flex items-center gap-3">
          {/* icono del color del presupuesto sobre un fondo tenue del mismo color (33 = 20% de opacidad) */}
          <div
            className="w-9 h-9 rounded-lg flex items-center justify-center text-lg flex-shrink-0"
            style={{ backgroundColor: `${presupuesto.colorHex}33` }}
          >
            <Icono valor={presupuesto.icono} className="w-5 h-5" color={presupuesto.colorHex} />
          </div>
          <div>
            <span className="font-semibold text-slate-800 dark:text-slate-100 text-sm">{presupuesto.categoria}</span>
            <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">
              {formatear(gastado)} / {formatear(presupuesto.limiteMonthly, presupuesto.monedaOrigen)}
            </p>
          </div>
        </div>
        <button
          onClick={onEliminar}
          className="text-red-400 hover:text-red-600 transition-colors"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {/* barra de progreso: verde / amarilla / roja segun el estado */}
      <div className="h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden mb-2">
        <div
          className="h-full rounded-full transition-all"
          style={{
            width: `${Math.min(porcentaje, 100)}%`,
            backgroundColor: isOver ? '#ef4444' : isWarning ? '#f59e0b' : presupuesto.colorHex,
          }}
        />
      </div>

      {/* badge de estado segun cuanto se ha gastado */}
      <div className={`flex items-center gap-1.5 text-xs px-2 py-1.5 rounded-lg mb-2 ${
        isOver ? 'bg-red-50 dark:bg-red-900/30 text-red-500' : isWarning ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-600' : 'bg-green-50 dark:bg-green-900/30 text-green-600'
      }`}>
        {isOver ? (
          <><AlertTriangle className="w-3 h-3" />Sobre presupuesto por {formatear(Math.abs(restante))}</>
        ) : isWarning ? (
          <><AlertTriangle className="w-3 h-3" />{(100 - porcentaje).toFixed(0)}% restante ({formatear(restante)})</>
        ) : (
          <><TrendingDown className="w-3 h-3" />En camino • {formatear(restante)} restante</>
        )}
      </div>

      <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
        <span>Progreso</span>
        <span className={isOver ? 'text-red-500 font-semibold' : isWarning ? 'text-amber-500 font-semibold' : 'text-green-600 font-semibold'}>
          {porcentaje.toFixed(1)}%
        </span>
      </div>
    </div>
  )
}
