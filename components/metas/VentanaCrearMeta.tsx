'use client'

import { useState } from 'react'
import { X } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/context/AuthContext'
import { useFinanzas } from '@/context/FinanzasContext'
import { agregarMeta, COLORES_META, ICONOS_META } from '@/lib/metas'
import { SIMBOLOS } from '@/lib/monedas'
import { ERROR_MONTO, leerMonto } from '@/lib/monto'
import SelectorIcono from '@/components/SelectorIcono'
import Ventana from '@/components/Ventana'

// ventana para crear una meta. la pagina solo la monta mientras esta abierta,
// por eso el formulario siempre empieza vacio
export default function VentanaCrearMeta({ onCerrar }: { onCerrar: () => void }) {
  const { user } = useAuth()
  // finanzasLoaded: hasta que es true, finanzas.moneda es GTQ por defecto y no
  // la del usuario; crear antes guardaria el monto en la moneda equivocada
  const { finanzas, finanzasLoaded } = useFinanzas()
  const queryClient = useQueryClient()

  const [nombre, setNombre] = useState('')
  const [montoObjetivo, setMontoObjetivo] = useState('')
  const [fecha, setFecha] = useState('')
  const [colorElegido, setColorElegido] = useState(COLORES_META[0])
  const [icono, setIcono] = useState(ICONOS_META[0])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // Escape, la X y Cancelar. mientras se guarda no cierra, para que se vea el
  // error si falla
  function cerrar() {
    if (!saving) onCerrar()
  }

  async function handleCrear() {
    if (!user) return
    if (!finanzasLoaded) {
      setError('Espera a que carguen tus preferencias e intenta de nuevo')
      return
    }
    if (!nombre || !montoObjetivo) {
      setError('Completa los campos obligatorios')
      return
    }
    const objetivo = leerMonto(montoObjetivo)
    if (objetivo === null) {
      setError(ERROR_MONTO)
      return
    }
    setSaving(true)
    setError('')
    try {
      await agregarMeta(user.id, {
        nombre,
        objetivo,
        actual: 0,
        fechaLimite: fecha,
        colorHex: colorElegido,
        icono,
        monedaOrigen: finanzas.moneda,
      })
      queryClient.invalidateQueries({ queryKey: ['metas', user.id] })
      onCerrar()
    } catch {
      setError('Error al crear la meta. Intenta de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  // !mt-0 quita el margen que le pone el space-y-5 de la pagina: sin eso el
  // fondo oscuro no cubre el borde de arriba
  return (
    <div className="fixed inset-0 !mt-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Ventana
        idTitulo="titulo-crear-meta"
        onCerrar={cerrar}
        className="bg-white dark:bg-slate-800 rounded-xl p-5 sm:p-6 w-full max-w-md shadow-xl max-h-[90vh] overflow-y-auto"
      >
        <div className="flex justify-between items-center mb-5">
          <h3 id="titulo-crear-meta" className="text-lg font-semibold text-slate-800 dark:text-slate-100">Crear Meta de Ahorro</h3>
          <button onClick={cerrar} aria-label="Cerrar" className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Nombre de la Meta *</label>
            <input
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="ej., Vacaciones, Auto Nuevo"
              className="w-full px-4 py-3 bg-slate-100 dark:bg-slate-700 dark:text-slate-200 dark:placeholder-slate-500 rounded-lg text-slate-700 placeholder-slate-400 outline-none focus:ring-2 focus:ring-green-500 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Monto Objetivo *</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-medium select-none">
                {SIMBOLOS[finanzas.moneda] || '$'}
              </span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={montoObjetivo}
                onChange={(e) => setMontoObjetivo(e.target.value)}
                placeholder="0.00"
                className="w-full pl-8 pr-16 py-3 bg-slate-100 dark:bg-slate-700 dark:text-slate-200 dark:placeholder-slate-500 rounded-lg text-slate-700 placeholder-slate-400 outline-none focus:ring-2 focus:ring-green-500 text-sm"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-semibold select-none">
                {finanzas.moneda}
              </span>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Fecha Límite</label>
            <input
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className="w-full px-4 py-3 bg-slate-100 dark:bg-slate-700 dark:text-slate-200 rounded-lg text-slate-700 outline-none focus:ring-2 focus:ring-green-500 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Ícono</label>
            <SelectorIcono opciones={ICONOS_META} valor={icono} color={colorElegido} onChange={setIcono} />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Color</label>
            <div className="flex gap-2 flex-wrap">
              {COLORES_META.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setColorElegido(color)}
                  className={`w-7 h-7 rounded-full transition-transform ${colorElegido === color ? 'ring-2 ring-offset-2 ring-slate-400 scale-110' : ''}`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>

          {error && <p className="text-red-500 text-sm text-center">{error}</p>}

          <div className="flex gap-3 pt-2">
            <button
              onClick={cerrar}
              className="flex-1 py-2.5 border border-slate-200 dark:border-slate-600 rounded-lg text-slate-600 dark:text-slate-300 font-medium hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors text-sm"
            >
              Cancelar
            </button>
            <button
              onClick={handleCrear}
              disabled={saving || !finanzasLoaded}
              className="flex-1 py-2.5 bg-green-500 hover:bg-green-600 disabled:opacity-50 text-white rounded-lg font-medium transition-colors text-sm"
            >
              {saving ? 'Creando...' : 'Crear Meta'}
            </button>
          </div>
        </div>
      </Ventana>
    </div>
  )
}
