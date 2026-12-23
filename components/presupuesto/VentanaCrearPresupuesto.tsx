'use client'

import { useState } from 'react'
import { X } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/context/AuthContext'
import { useFinanzas } from '@/context/FinanzasContext'
import { usePeriodo } from '@/context/PeriodoContext'
import { useNuevaCategoria } from '@/hooks/useNuevaCategoria'
import { SIMBOLOS } from '@/lib/monedas'
import { ERROR_MONTO, leerMonto } from '@/lib/monto'
import {
  agregarPresupuesto, COLORES_PRESUPUESTO, ICONOS_PRESUPUESTO, PresupuestoDuplicadoError,
} from '@/lib/presupuestos'
import NuevaCategoria from '@/components/NuevaCategoria'
import SelectorIcono from '@/components/SelectorIcono'
import Ventana from '@/components/Ventana'

// ventana para crear un presupuesto del mes elegido. la pagina solo la monta
// mientras esta abierta, por eso el formulario siempre empieza vacio
export default function VentanaCrearPresupuesto({ onCerrar }: { onCerrar: () => void }) {
  const { user } = useAuth()
  // finanzasLoaded: hasta que es true, finanzas tiene los valores por defecto
  // (GTQ y las categorias iniciales), no los del usuario. no se guarda nada antes
  const { finanzas, finanzasLoaded } = useFinanzas()
  const { mes, anio } = usePeriodo()
  const queryClient = useQueryClient()

  const [categoria, setCategoria] = useState('')
  const nuevaCategoria = useNuevaCategoria(setCategoria)
  const [limiteEscrito, setLimiteEscrito] = useState('')
  const [colorElegido, setColorElegido] = useState(COLORES_PRESUPUESTO[0])
  const [icono, setIcono] = useState(ICONOS_PRESUPUESTO[0])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // la X y Cancelar. mientras se guarda el presupuesto o una categoria nueva no
  // cierra, para que se vea el error si falla
  function cerrar() {
    if (!saving && !nuevaCategoria.agregando) onCerrar()
  }

  // Escape con la categoria nueva abierta cancela solo eso, este el foco donde
  // este (el campo, sus botones u otro lado): si no, cerraria toda la ventana y
  // se perderia lo escrito
  function alPresionarEscape() {
    if (nuevaCategoria.abierta && !saving) nuevaCategoria.cancelar()
    else cerrar()
  }

  async function handleCrear() {
    if (!user) return
    if (!finanzasLoaded) {
      setError('Espera a que carguen tus preferencias e intenta de nuevo')
      return
    }
    if (!categoria || !limiteEscrito) {
      setError('Completa todos los campos')
      return
    }
    const limite = leerMonto(limiteEscrito)
    if (limite === null) {
      setError(ERROR_MONTO)
      return
    }
    setSaving(true)
    setError('')
    try {
      await agregarPresupuesto(user.id, {
        categoria,
        limiteMonthly: limite,
        mes,
        anio,
        colorHex: colorElegido,
        icono,
        monedaOrigen: finanzas.moneda,
      })
      queryClient.invalidateQueries({ queryKey: ['presupuestos', user.id, mes, anio] })
      onCerrar()
    } catch (e) {
      // el presupuesto repetido trae su propio mensaje, que dice que hacer
      setError(
        e instanceof PresupuestoDuplicadoError
          ? e.message
          : 'Error al crear el presupuesto. Intenta de nuevo.',
      )
    } finally {
      setSaving(false)
    }
  }

  // !mt-0 quita el margen que le pone el space-y-5 de la pagina: sin eso el
  // fondo oscuro no cubre el borde de arriba
  return (
    <div className="fixed inset-0 !mt-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Ventana
        idTitulo="titulo-crear-presupuesto"
        onCerrar={alPresionarEscape}
        className="bg-white dark:bg-slate-800 rounded-xl p-5 sm:p-6 w-full max-w-md shadow-xl max-h-[90vh] overflow-y-auto"
      >
        <div className="flex justify-between items-center mb-5">
          <h3 id="titulo-crear-presupuesto" className="text-lg font-semibold text-slate-800 dark:text-slate-100">Crear Nuevo Presupuesto</h3>
          <button onClick={cerrar} aria-label="Cerrar" className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Categoría</label>
            <select
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
              className="w-full px-4 py-3 bg-slate-100 dark:bg-slate-700 dark:text-slate-200 rounded-lg text-slate-600 outline-none focus:ring-2 focus:ring-green-500 text-sm cursor-pointer"
            >
              <option value="">Selecciona una categoría</option>
              {finanzas.categorias.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <NuevaCategoria estado={nuevaCategoria} />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Límite Mensual</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-medium select-none">
                {SIMBOLOS[finanzas.moneda] || '$'}
              </span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={limiteEscrito}
                onChange={(e) => setLimiteEscrito(e.target.value)}
                placeholder="0.00"
                className="w-full pl-8 pr-16 py-3 bg-slate-100 dark:bg-slate-700 dark:text-slate-200 dark:placeholder-slate-500 rounded-lg text-slate-700 placeholder-slate-400 outline-none focus:ring-2 focus:ring-green-500 text-sm"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-semibold select-none">
                {finanzas.moneda}
              </span>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Ícono</label>
            <SelectorIcono opciones={ICONOS_PRESUPUESTO} valor={icono} color={colorElegido} onChange={setIcono} />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Color</label>
            <div className="flex gap-2 flex-wrap">
              {COLORES_PRESUPUESTO.map((color) => (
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
              {saving ? 'Creando...' : 'Crear Presupuesto'}
            </button>
          </div>
        </div>
      </Ventana>
    </div>
  )
}
