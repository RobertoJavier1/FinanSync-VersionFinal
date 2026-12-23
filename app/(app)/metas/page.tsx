'use client'

import { useState, useMemo } from 'react'
import { Plus, Calendar, X, Trash2, Target } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useNotif } from '@/context/NotifContext'
import { useFinanzas } from '@/context/FinanzasContext'
import { useConfirmar } from '@/context/ConfirmContext'
import { SIMBOLOS } from '@/lib/monedas'
import {
  agregarMeta, eliminarMeta, aportarAMeta,
  Meta, COLORES_META, ICONOS_META, formatearFechaMeta, diasRestantes,
} from '@/lib/metas'
import { aporteMensual, progresoMetas, totalMetas } from '@/lib/progreso'
import { sumarPorTipo } from '@/lib/resumenes'
import { isoLocal } from '@/lib/fecha-local'
import { ERROR_MONTO, leerMonto } from '@/lib/monto'
import { useTransaccionesPorMes } from '@/hooks/useTransacciones'
import { useMetas } from '@/hooks/useMetas'
import SelectorIcono from '@/components/SelectorIcono'
import Icono from '@/components/Icono'
import EstadoVacio from '@/components/EstadoVacio'
import AvisoError from '@/components/AvisoError'
import Ventana from '@/components/Ventana'
import { useQueryClient } from '@tanstack/react-query'

export default function MetasPage() {
  const { user } = useAuth()
  const { notif } = useNotif()
  // finanzasLoaded: hasta que es true, finanzas.moneda es GTQ por defecto y no
  // la del usuario; crear o aportar antes guardaria el monto en la moneda equivocada
  const { finanzas, finanzasLoaded, tasasLoaded, tasasError, formatear, convertir, convertirEntre } = useFinanzas()
  const confirmar = useConfirmar()
  const { data: metasGuardadas = [], isPending: loading } = useMetas(user?.id)
  const vacio = !loading && metasGuardadas.length === 0
  // cada meta con sus montos en la moneda actual, lo que falta y el porcentaje
  const metas = useMemo(() => progresoMetas(metasGuardadas, convertir), [metasGuardadas, convertir])
  // el saldo disponible para aportar es el del mes actual (no el que se ve en
  // el selector de mes): solo hacen falta las transacciones de este mes
  const [hoy] = useState(() => new Date())
  const { data: transactions = [] } = useTransaccionesPorMes(user?.id, hoy.getMonth() + 1, hoy.getFullYear())
  const queryClient = useQueryClient()
  const [bannersCerrados, setBannersCerrados] = useState<Set<string>>(new Set())

  function cerrarBanner(key: string) {
    setBannersCerrados((prev) => new Set(prev).add(key))
  }
  const [showModal, setShowModal] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  // error al eliminar desde la lista (fuera del modal)
  const [errorEliminar, setErrorEliminar] = useState('')

  // campos del formulario para crear meta
  const [newNombre, setNewNombre] = useState('')
  const [newObjetivo, setNewObjetivo] = useState('')
  const [newFecha, setNewFecha] = useState('')
  const [newColor, setNewColor] = useState(COLORES_META[0])
  const [newIcono, setNewIcono] = useState(ICONOS_META[0])

  // estado del modal de contribucion: a que meta se aporta y cuanto. se guarda el
  // id y no la meta, para que el modal muestre siempre el monto mas reciente
  const [contribucionId, setContribucionId] = useState<string | null>(null)
  const contribucionMeta = metas.find((m) => m.id === contribucionId) ?? null
  const [contribucionMonto, setContribucionMonto] = useState('')
  const [errorContribucion, setErrorContribucion] = useState('')
  const [aportando, setAportando] = useState(false)

  const { ingresos: ingresosMes, gastos: gastosMes } = useMemo(() =>
    sumarPorTipo(
      transactions.map((t) => ({ tipo: t.tipo, monedaOrigen: t.monedaOrigen, total: t.monto })),
      convertir,
    ),
    [transactions, convertir])

  const saldoDisponible = Math.max(0, ingresosMes - gastosMes)

  // totales para la tarjeta de resumen superior
  const total = totalMetas(metas)

  function resetModal() {
    setNewNombre('')
    setNewObjetivo('')
    setNewFecha('')
    setNewColor(COLORES_META[0])
    setNewIcono(ICONOS_META[0])
    setError('')
  }

  function cerrarCrear() {
    setShowModal(false)
    resetModal()
  }

  function cerrarContribucion() {
    setContribucionId(null)
    setErrorContribucion('')
  }

  async function handleCrear() {
    if (!user) return
    if (!finanzasLoaded) {
      setError('Espera a que carguen tus preferencias e intenta de nuevo')
      return
    }
    if (!newNombre || !newObjetivo) {
      setError('Completa los campos obligatorios')
      return
    }
    const objetivo = leerMonto(newObjetivo)
    if (objetivo === null) {
      setError(ERROR_MONTO)
      return
    }
    setSaving(true)
    setError('')
    try {
      await agregarMeta(user.id, {
        nombre: newNombre,
        objetivo,
        actual: 0,
        fechaLimite: newFecha,
        colorHex: newColor,
        icono: newIcono,
        monedaOrigen: finanzas.moneda,
      })
      queryClient.invalidateQueries({ queryKey: ['metas', user.id] })
      cerrarCrear()
    } catch {
      setError('Error al crear la meta. Intenta de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  // se borra de la base sin forma de deshacer y con ella el progreso ahorrado,
  // por eso se confirma antes mostrando cuanto se lleva
  async function handleEliminar(meta: Meta) {
    if (!user) return
    const ok = await confirmar({
      titulo: '¿Eliminar meta?',
      mensaje: `"${meta.nombre}" se eliminará junto con su progreso ahorrado (${formatear(meta.actual, meta.monedaOrigen)} de ${formatear(meta.objetivo, meta.monedaOrigen)}). Esta acción no se puede deshacer.`,
    })
    if (!ok) return
    setErrorEliminar('')
    try {
      await eliminarMeta(meta.id)
      queryClient.invalidateQueries({ queryKey: ['metas', user.id] })
    } catch (e) {
      console.error(e)
      setErrorEliminar(`No se pudo eliminar la meta "${meta.nombre}". Intenta de nuevo.`)
    }
  }

  async function handleContribucion() {
    if (!contribucionMeta || !contribucionMonto) return
    if (!finanzasLoaded) {
      setErrorContribucion('Espera a que carguen tus preferencias e intenta de nuevo')
      return
    }
    const monto = leerMonto(contribucionMonto)
    if (monto === null) {
      setErrorContribucion(ERROR_MONTO)
      return
    }
    const { restante, monedaOrigen } = contribucionMeta
    if (ingresosMes <= 0) {
      setErrorContribucion('No tienes ingresos este mes. Registra un ingreso antes de aportar.')
      return
    }
    if (saldoDisponible <= 0) {
      setErrorContribucion('Tus gastos ya superan tus ingresos este mes. No hay saldo disponible.')
      return
    }
    if (Math.round(monto * 100) > Math.round(restante * 100)) {
      setErrorContribucion(`Solo faltan ${formatear(restante)} para completar la meta`)
      return
    }
    if (Math.round(monto * 100) > Math.round(saldoDisponible * 100)) {
      setErrorContribucion(`El aporte excede tu saldo disponible este mes (${formatear(saldoDisponible)})`)
      return
    }
    // sin tasas de cambio, convertirEntre devuelve el monto sin convertir: entre
    // monedas distintas se guardaria un aporte equivocado
    if (finanzas.moneda !== monedaOrigen) {
      if (tasasError) {
        setErrorContribucion('No se pudo obtener el tipo de cambio. Recarga la página e intenta de nuevo.')
        return
      }
      if (!tasasLoaded) {
        setErrorContribucion('Todavía se está cargando el tipo de cambio. Intenta de nuevo en un momento.')
        return
      }
      // las tasas cargaron pero falta una de las dos monedas: convertirEntre
      // tambien devuelve el monto sin convertir
      if (convertirEntre(1, finanzas.moneda, monedaOrigen) === 1) {
        setErrorContribucion('No hay tipo de cambio para esta moneda. Recarga la página e intenta de nuevo.')
        return
      }
    }

    setAportando(true)
    setErrorContribucion('')
    try {
      await aportarAMeta(contribucionMeta.id, {
        monto,
        moneda: finanzas.moneda,
        // el objetivo esta en la moneda en que se creo la meta
        montoMeta: convertirEntre(monto, finanzas.moneda, monedaOrigen),
        fechaISO: isoLocal(new Date()),
      })
      setContribucionId(null)
      setContribucionMonto('')
    } catch (e) {
      setErrorContribucion(e instanceof Error ? e.message : 'No se pudo guardar el aporte. Intenta de nuevo.')
    } finally {
      setAportando(false)
      // tambien si fallo: la meta pudo cambiar en otra pestaña
      queryClient.invalidateQueries({ queryKey: ['metas', user!.id] })
      queryClient.invalidateQueries({ queryKey: ['transacciones', user!.id] })
    }
  }

  return (
    <div className="p-4 md:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Metas de Ahorro</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-0.5">Rastrea tu progreso hacia tus metas financieras</p>
        </div>
        {/* sin metas, el boton esta en el aviso del centro */}
        {!vacio && (
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center justify-center sm:justify-start gap-2 w-full sm:w-auto shrink-0 bg-green-500 hover:bg-green-600 text-white px-4 py-2.5 rounded-lg font-medium transition-colors text-sm whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Crear Meta
          </button>
        )}
      </div>

      <AvisoError mensaje={errorEliminar} onCerrar={() => setErrorEliminar('')} />

      {/* Banners de progreso de metas: 100%, 75% y 50% */}
      {notif.metas && !loading && (() => {
        const completadas = metas.filter((m) => m.completada)
        const al75 = metas.filter((m) => !m.completada && m.porcentaje >= 75)
        const al50 = metas.filter((m) => !m.completada && m.porcentaje >= 50 && m.porcentaje < 75)
        if (completadas.length === 0 && al75.length === 0 && al50.length === 0) return null
        return (
          <div className="space-y-2">
            {completadas.length > 0 && !bannersCerrados.has('completadas') && (
              <div className="flex items-center justify-between gap-3 bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 rounded-xl px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="text-lg leading-none">🎉</span>
                  <p className="text-sm font-medium text-green-700 dark:text-green-400">
                    {completadas.length === 1
                      ? `¡Completaste tu meta "${completadas[0].nombre}"!`
                      : `¡Completaste ${completadas.length} metas de ahorro!`}
                  </p>
                </div>
                <button onClick={() => cerrarBanner('completadas')} className="text-green-400 hover:text-green-600 dark:hover:text-green-300 flex-shrink-0 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
            {al75.length > 0 && !bannersCerrados.has('al75') && (
              <div className="flex items-center justify-between gap-3 bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 rounded-xl px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="text-lg leading-none">📈</span>
                  <p className="text-sm font-medium text-blue-700 dark:text-blue-400">
                    {al75.length === 1
                      ? `"${al75[0].nombre}" está al ${Math.floor(al75[0].porcentaje)}% — ¡casi lista!`
                      : `${al75.length} metas superaron el 75% de su objetivo.`}
                  </p>
                </div>
                <button onClick={() => cerrarBanner('al75')} className="text-blue-400 hover:text-blue-600 dark:hover:text-blue-300 flex-shrink-0 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
            {al50.length > 0 && !bannersCerrados.has('al50') && (
              <div className="flex items-center justify-between gap-3 bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800 rounded-xl px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="text-lg leading-none">💪</span>
                  <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
                    {al50.length === 1
                      ? `"${al50[0].nombre}" está a la mitad del camino (${Math.floor(al50[0].porcentaje)}%).`
                      : `${al50.length} metas superaron el 50% de su objetivo.`}
                  </p>
                </div>
                <button onClick={() => cerrarBanner('al50')} className="text-amber-400 hover:text-amber-600 dark:hover:text-amber-300 flex-shrink-0 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )
      })()}

      {/* Summary Card con totales reales; mientras carga o sin metas no se muestra,
          para no enseñar todo en Q0.00 */}
      {loading && <div className="bg-white dark:bg-slate-800 rounded-xl animate-pulse h-40" />}
      {!loading && !vacio && (
      <div className="bg-green-600 text-white rounded-xl p-5 md:p-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-2 lg:gap-4 mb-5">
          <div className="tarjeta-monto flex items-baseline justify-between gap-2 lg:block">
            <p className="text-green-200 text-xs lg:mb-1">Monto Total de Metas</p>
            <p className="monto-tarjeta [--monto-max:1.125rem] lg:[--monto-max:1.5rem] text-right lg:text-left">{formatear(total.objetivo)}</p>
          </div>
          <div className="tarjeta-monto flex items-baseline justify-between gap-2 lg:block">
            <p className="text-green-200 text-xs lg:mb-1">Total Ahorrado</p>
            <p className="monto-tarjeta [--monto-max:1.125rem] lg:[--monto-max:1.5rem] text-right lg:text-left">{formatear(total.ahorrado)}</p>
          </div>
          <div className="tarjeta-monto flex items-baseline justify-between gap-2 lg:block">
            <p className="text-green-200 text-xs lg:mb-1">Restante</p>
            <p className="monto-tarjeta [--monto-max:1.125rem] lg:[--monto-max:1.5rem] text-right lg:text-left">{formatear(total.restante)}</p>
          </div>
        </div>
        <div>
          <div className="flex justify-between text-xs text-green-200 mb-1.5">
            <span>Progreso General</span>
            <span>{total.porcentaje.toFixed(1)}%</span>
          </div>
          <div className="h-2 bg-green-500 rounded-full overflow-hidden">
            <div
              className="h-full bg-white rounded-full transition-all"
              style={{ width: `${Math.min(total.porcentaje, 100)}%` }}
            />
          </div>
        </div>
      </div>
      )}

      {/* Goals Grid */}
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-white dark:bg-slate-800 rounded-xl p-5 animate-pulse h-52" />
          ))}
        </div>
      ) : vacio ? (
        <EstadoVacio
          icono={Target}
          titulo="¿Para qué quieres ahorrar?"
          descripcion="Un viaje, un fondo de emergencia o una compra grande. Define el monto y aquí verás cuánto llevas y cuánto te falta."
          accion={{ texto: 'Crear meta', onClick: () => setShowModal(true) }}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {metas.map((meta) => {
            const dias = diasRestantes(meta.fechaLimite)
            const monthlyNeeded = aporteMensual(meta.restante, dias)

            return (
              <div key={meta.id} className="bg-white dark:bg-slate-800 rounded-xl p-5">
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
                    onClick={() => handleEliminar(meta)}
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
                    onClick={() => { setContribucionId(meta.id); setContribucionMonto(''); setErrorContribucion('') }}
                    className="w-full py-2.5 text-white rounded-lg font-medium text-sm transition-opacity hover:opacity-90"
                    style={{ backgroundColor: meta.colorHex }}
                  >
                    Agregar Contribución
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* modal para crear una nueva meta. !mt-0 quita el margen que le pone
          space-y-5: sin eso el fondo oscuro no cubre el borde de arriba */}
      {showModal && (
        <div className="fixed inset-0 !mt-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Ventana
            idTitulo="titulo-crear-meta"
            // mientras se guarda no cierra, para que se vea el error si falla
            onCerrar={() => { if (!saving) cerrarCrear() }}
            className="bg-white dark:bg-slate-800 rounded-xl p-5 sm:p-6 w-full max-w-md shadow-xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex justify-between items-center mb-5">
              <h3 id="titulo-crear-meta" className="text-lg font-semibold text-slate-800 dark:text-slate-100">Crear Meta de Ahorro</h3>
              <button onClick={cerrarCrear} aria-label="Cerrar" className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Nombre de la Meta *</label>
                <input
                  type="text"
                  value={newNombre}
                  onChange={(e) => setNewNombre(e.target.value)}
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
                    value={newObjetivo}
                    onChange={(e) => setNewObjetivo(e.target.value)}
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
                  value={newFecha}
                  onChange={(e) => setNewFecha(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-100 dark:bg-slate-700 dark:text-slate-200 rounded-lg text-slate-700 outline-none focus:ring-2 focus:ring-green-500 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Ícono</label>
                <SelectorIcono opciones={ICONOS_META} valor={newIcono} color={newColor} onChange={setNewIcono} />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Color</label>
                <div className="flex gap-2 flex-wrap">
                  {COLORES_META.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setNewColor(color)}
                      className={`w-7 h-7 rounded-full transition-transform ${newColor === color ? 'ring-2 ring-offset-2 ring-slate-400 scale-110' : ''}`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>

              {error && <p className="text-red-500 text-sm text-center">{error}</p>}

              <div className="flex gap-3 pt-2">
                <button
                  onClick={cerrarCrear}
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
      )}

      {/* modal para agregar una contribucion a una meta existente */}
      {contribucionMeta && (
        <div className="fixed inset-0 !mt-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Ventana
            idTitulo="titulo-contribucion"
            onCerrar={() => { if (!aportando) cerrarContribucion() }}
            className="bg-white dark:bg-slate-800 rounded-xl p-5 sm:p-6 w-full max-w-sm shadow-xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex justify-between items-center mb-5">
              <h3 id="titulo-contribucion" className="text-lg font-semibold text-slate-800 dark:text-slate-100">Agregar Contribución</h3>
              <button onClick={cerrarContribucion} aria-label="Cerrar" className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-slate-500 dark:text-slate-400 text-sm mb-3">
              Meta: <span className="font-semibold text-slate-700 dark:text-slate-200">{contribucionMeta.nombre}</span>
              <br />
              Ahorrado: <span className="font-semibold text-slate-700 dark:text-slate-200">{formatear(contribucionMeta.actual, contribucionMeta.monedaOrigen)}</span> / {formatear(contribucionMeta.objetivo, contribucionMeta.monedaOrigen)}
            </p>
            <p className={`text-xs font-semibold mb-4 ${ingresosMes > 0 && saldoDisponible > 0 ? 'text-green-600 dark:text-green-400' : 'text-red-500'}`}>
              {ingresosMes <= 0
                ? '⚠️ Sin ingresos este mes. Registra un ingreso para poder aportar.'
                : `💰 Disponible este mes: ${formatear(saldoDisponible)}`}
            </p>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Monto a aportar</span>
              {ingresosMes > 0 && saldoDisponible > 0 && (() => {
                const { restante } = contribucionMeta
                if (restante <= 0) return null
                const autoMonto = Math.min(restante, saldoDisponible)
                return (
                  <button
                    type="button"
                    onClick={() => { setContribucionMonto(parseFloat(autoMonto.toFixed(2)).toString()); setErrorContribucion('') }}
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
                value={contribucionMonto}
                onChange={(e) => { setContribucionMonto(e.target.value); setErrorContribucion('') }}
                placeholder="0.00"
                disabled={ingresosMes <= 0}
                className="w-full pl-8 pr-16 py-3 bg-slate-100 dark:bg-slate-700 dark:text-slate-200 dark:placeholder-slate-500 rounded-lg text-slate-700 placeholder-slate-400 outline-none focus:ring-2 focus:ring-green-500 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-semibold select-none">
                {finanzas.moneda}
              </span>
            </div>
            {errorContribucion && (
              <p className="text-red-500 text-xs font-semibold mb-3">⚠️ {errorContribucion}</p>
            )}
            <div className="flex gap-3">
              <button
                onClick={cerrarContribucion}
                className="flex-1 py-2.5 border border-slate-200 dark:border-slate-600 rounded-lg text-slate-600 dark:text-slate-300 font-medium hover:bg-slate-50 dark:hover:bg-slate-700 text-sm"
              >
                Cancelar
              </button>
              <button
                onClick={handleContribucion}
                disabled={aportando || !finanzasLoaded || ingresosMes <= 0 || saldoDisponible <= 0}
                className="flex-1 py-2.5 text-white rounded-lg font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ backgroundColor: contribucionMeta.colorHex }}
              >
                {aportando ? 'Guardando...' : 'Confirmar'}
              </button>
            </div>
          </Ventana>
        </div>
      )}
    </div>
  )
}
