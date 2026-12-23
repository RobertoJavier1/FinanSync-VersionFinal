'use client'

import { useState } from 'react'
import { X } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/context/AuthContext'
import { useFinanzas } from '@/context/FinanzasContext'
import { isoLocal } from '@/lib/fecha-local'
import { aportarAMeta, type Meta } from '@/lib/metas'
import { SIMBOLOS } from '@/lib/monedas'
import { ERROR_MONTO, leerMonto } from '@/lib/monto'
import type { ProgresoMeta } from '@/lib/progreso'
import Ventana from '@/components/Ventana'

interface Props {
  meta: Meta & ProgresoMeta
  // del mes actual y en la moneda activa
  ingresosMes: number
  saldoDisponible: number
  onCerrar: () => void
}

// ventana para aportar a una meta. la pagina solo la monta mientras esta
// abierta, por eso el monto siempre empieza vacio
export default function VentanaContribucion({ meta, ingresosMes, saldoDisponible, onCerrar }: Props) {
  const { user } = useAuth()
  // finanzasLoaded: hasta que es true, finanzas.moneda es GTQ por defecto y no
  // la del usuario; aportar antes guardaria el monto en la moneda equivocada
  const { finanzas, finanzasLoaded, tasasLoaded, tasasError, formatear, convertirEntre } = useFinanzas()
  const queryClient = useQueryClient()

  const [montoEscrito, setMontoEscrito] = useState('')
  const [error, setError] = useState('')
  const [aportando, setAportando] = useState(false)

  // Escape, la X y Cancelar. mientras se guarda no cierra, para que se vea el
  // error si falla
  function cerrar() {
    if (!aportando) onCerrar()
  }

  async function handleContribucion() {
    if (!user || !montoEscrito) return
    if (!finanzasLoaded) {
      setError('Espera a que carguen tus preferencias e intenta de nuevo')
      return
    }
    const monto = leerMonto(montoEscrito)
    if (monto === null) {
      setError(ERROR_MONTO)
      return
    }
    const { restante, monedaOrigen } = meta
    if (ingresosMes <= 0) {
      setError('No tienes ingresos este mes. Registra un ingreso antes de aportar.')
      return
    }
    if (saldoDisponible <= 0) {
      setError('Tus gastos ya superan tus ingresos este mes. No hay saldo disponible.')
      return
    }
    if (Math.round(monto * 100) > Math.round(restante * 100)) {
      setError(`Solo faltan ${formatear(restante)} para completar la meta`)
      return
    }
    if (Math.round(monto * 100) > Math.round(saldoDisponible * 100)) {
      setError(`El aporte excede tu saldo disponible este mes (${formatear(saldoDisponible)})`)
      return
    }
    // sin tasas de cambio, convertirEntre devuelve el monto sin convertir: entre
    // monedas distintas se guardaria un aporte equivocado
    if (finanzas.moneda !== monedaOrigen) {
      if (tasasError) {
        setError('No se pudo obtener el tipo de cambio. Recarga la página e intenta de nuevo.')
        return
      }
      if (!tasasLoaded) {
        setError('Todavía se está cargando el tipo de cambio. Intenta de nuevo en un momento.')
        return
      }
      // las tasas cargaron pero falta una de las dos monedas: convertirEntre
      // tambien devuelve el monto sin convertir
      if (convertirEntre(1, finanzas.moneda, monedaOrigen) === 1) {
        setError('No hay tipo de cambio para esta moneda. Recarga la página e intenta de nuevo.')
        return
      }
    }

    setAportando(true)
    setError('')
    try {
      await aportarAMeta(meta.id, {
        monto,
        moneda: finanzas.moneda,
        // el objetivo esta en la moneda en que se creo la meta
        montoMeta: convertirEntre(monto, finanzas.moneda, monedaOrigen),
        fechaISO: isoLocal(new Date()),
      })
      onCerrar()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar el aporte. Intenta de nuevo.')
    } finally {
      setAportando(false)
      // tambien si fallo: la meta pudo cambiar en otra pestaña
      queryClient.invalidateQueries({ queryKey: ['metas', user.id] })
      queryClient.invalidateQueries({ queryKey: ['transacciones', user.id] })
    }
  }

  // !mt-0 quita el margen que le pone el space-y-5 de la pagina: sin eso el
  // fondo oscuro no cubre el borde de arriba
  return (
    <div className="fixed inset-0 !mt-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Ventana
        idTitulo="titulo-contribucion"
        onCerrar={cerrar}
        className="bg-white dark:bg-slate-800 rounded-xl p-5 sm:p-6 w-full max-w-sm shadow-xl max-h-[90vh] overflow-y-auto"
      >
        <div className="flex justify-between items-center mb-5">
          <h3 id="titulo-contribucion" className="text-lg font-semibold text-slate-800 dark:text-slate-100">Agregar Contribución</h3>
          <button onClick={cerrar} aria-label="Cerrar" className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-slate-500 dark:text-slate-400 text-sm mb-3">
          Meta: <span className="font-semibold text-slate-700 dark:text-slate-200">{meta.nombre}</span>
          <br />
          Ahorrado: <span className="font-semibold text-slate-700 dark:text-slate-200">{formatear(meta.actual, meta.monedaOrigen)}</span> / {formatear(meta.objetivo, meta.monedaOrigen)}
        </p>
        <p className={`text-xs font-semibold mb-4 ${ingresosMes > 0 && saldoDisponible > 0 ? 'text-green-600 dark:text-green-400' : 'text-red-500'}`}>
          {ingresosMes <= 0
            ? '⚠️ Sin ingresos este mes. Registra un ingreso para poder aportar.'
            : `💰 Disponible este mes: ${formatear(saldoDisponible)}`}
        </p>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Monto a aportar</span>
          {ingresosMes > 0 && saldoDisponible > 0 && (() => {
            const { restante } = meta
            if (restante <= 0) return null
            const autoMonto = Math.min(restante, saldoDisponible)
            return (
              <button
                type="button"
                onClick={() => { setMontoEscrito(parseFloat(autoMonto.toFixed(2)).toString()); setError('') }}
                className="text-xs font-semibold text-green-600 dark:text-green-400 hover:underline"
              >
                Completar {formatear(autoMonto)}
              </button>
            )
          })()}
        </div>
        <div className="relative mb-4">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-medium select-none">
            {SIMBOLOS[finanzas.moneda] || '$'}
          </span>
          <input
            type="number"
            min="0"
            step="0.01"
            value={montoEscrito}
            onChange={(e) => { setMontoEscrito(e.target.value); setError('') }}
            placeholder="0.00"
            disabled={ingresosMes <= 0}
            className="w-full pl-8 pr-16 py-3 bg-slate-100 dark:bg-slate-700 dark:text-slate-200 dark:placeholder-slate-500 rounded-lg text-slate-700 placeholder-slate-400 outline-none focus:ring-2 focus:ring-green-500 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
          />
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-semibold select-none">
            {finanzas.moneda}
          </span>
        </div>
        {error && (
          <p className="text-red-500 text-xs font-semibold mb-3">⚠️ {error}</p>
        )}
        <div className="flex gap-3">
          <button
            onClick={cerrar}
            className="flex-1 py-2.5 border border-slate-200 dark:border-slate-600 rounded-lg text-slate-600 dark:text-slate-300 font-medium hover:bg-slate-50 dark:hover:bg-slate-700 text-sm"
          >
            Cancelar
          </button>
          <button
            onClick={handleContribucion}
            disabled={aportando || !finanzasLoaded || ingresosMes <= 0 || saldoDisponible <= 0}
            className="flex-1 py-2.5 text-white rounded-lg font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ backgroundColor: meta.colorHex }}
          >
            {aportando ? 'Guardando...' : 'Confirmar'}
          </button>
        </div>
      </Ventana>
    </div>
  )
}
