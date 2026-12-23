'use client'

import { useState, useMemo } from 'react'
import { Plus, Trash2, X, TrendingDown, AlertTriangle, Wallet } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useNotif } from '@/context/NotifContext'
import { useFinanzas } from '@/context/FinanzasContext'
import { useConfirmar } from '@/context/ConfirmContext'
import { usePeriodo } from '@/context/PeriodoContext'
import { SIMBOLOS } from '@/lib/monedas'
import { agregarPresupuesto, eliminarPresupuesto, Presupuesto, PresupuestoDuplicadoError, COLORES_PRESUPUESTO, ICONOS_PRESUPUESTO } from '@/lib/presupuestos'
import { progresoPresupuestos, totalPresupuestos } from '@/lib/progreso'
import { ERROR_MONTO, leerMonto } from '@/lib/monto'
import { useGastoPorCategoria } from '@/hooks/useTransacciones'
import { usePresupuestos } from '@/hooks/usePresupuestos'
import { useQueryClient } from '@tanstack/react-query'
import SelectorMes from '@/components/SelectorMes'
import SelectorIcono from '@/components/SelectorIcono'
import Icono from '@/components/Icono'
import EstadoVacio from '@/components/EstadoVacio'
import AvisoError from '@/components/AvisoError'
import Ventana from '@/components/Ventana'

export default function PresupuestoPage() {
  const { user } = useAuth()
  const { notif } = useNotif()
  // finanzasLoaded: hasta que es true, finanzas tiene los valores por defecto
  // (GTQ y las categorias iniciales), no los del usuario. no se guarda nada antes
  const { finanzas, finanzasLoaded, formatear, convertir, guardar } = useFinanzas()
  const confirmar = useConfirmar()
  const { mes, anio, mesNombre } = usePeriodo()

  const { data: presupuestos = [], isPending: loadingPresupuestos } = usePresupuestos(user?.id, mes, anio)
  // gasto del mes ya sumado en Postgres por categoria y moneda
  const { data: gastos = [], isPending: loadingGastos } = useGastoPorCategoria(user?.id, mes, anio)
  // se esperan los dos para no mostrar por un momento los presupuestos en 0
  const loading = loadingPresupuestos || loadingGastos
  const vacio = !loading && presupuestos.length === 0
  const queryClient = useQueryClient()
  const [bannerCerrado, setBannerCerrado] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  // error al eliminar desde la lista (fuera del modal)
  const [errorEliminar, setErrorEliminar] = useState('')

  // campos del formulario del modal
  const [newCategoria, setNewCategoria] = useState('')
  const [mostrarNuevaCategoria, setMostrarNuevaCategoria] = useState(false)
  const [nuevaCategoriaInput, setNuevaCategoriaInput] = useState('')
  const [agregandoCategoria, setAgregandoCategoria] = useState(false)
  const [errorCategoria, setErrorCategoria] = useState('')
  const [newLimite, setNewLimite] = useState('')
  const [newColor, setNewColor] = useState(COLORES_PRESUPUESTO[0])
  const [newIcono, setNewIcono] = useState(ICONOS_PRESUPUESTO[0])

  // limite, gastado, restante y porcentaje de cada presupuesto, en la moneda actual
  const presupuestosConGasto = useMemo(
    () => progresoPresupuestos(presupuestos, gastos, convertir),
    [presupuestos, gastos, convertir],
  )

  // totales para la tarjeta de resumen superior
  const total = totalPresupuestos(presupuestosConGasto)

  // agrega una categoria escrita a mano (boton "+ Nueva categoria"), sin salir
  // del modal ni pasar por Configuracion. mismo flujo que en Transacciones
  async function handleAgregarCategoria() {
    const nombre = nuevaCategoriaInput.trim()
    if (!nombre) return
    setErrorCategoria('')

    // ya existe: solo la selecciona, no hace falta llamar a guardar()
    if (finanzas.categorias.includes(nombre)) {
      setNewCategoria(nombre)
      setMostrarNuevaCategoria(false)
      setNuevaCategoriaInput('')
      return
    }

    setAgregandoCategoria(true)
    try {
      await guardar({ moneda: finanzas.moneda, categorias: [...finanzas.categorias, nombre] })
      setNewCategoria(nombre)
      setMostrarNuevaCategoria(false)
      setNuevaCategoriaInput('')
    } catch {
      setErrorCategoria('No se pudo agregar la categoría')
    } finally {
      setAgregandoCategoria(false)
    }
  }

  function resetModal() {
    setNewCategoria('')
    setMostrarNuevaCategoria(false)
    setNuevaCategoriaInput('')
    setErrorCategoria('')
    setNewLimite('')
    setNewColor(COLORES_PRESUPUESTO[0])
    setNewIcono(ICONOS_PRESUPUESTO[0])
    setError('')
  }

  function cerrarCrear() {
    setShowModal(false)
    resetModal()
  }

  function cancelarNuevaCategoria() {
    setMostrarNuevaCategoria(false)
    setNuevaCategoriaInput('')
    setErrorCategoria('')
  }

  // Escape con la categoria nueva abierta cancela solo eso, este el foco donde
  // este (el campo, sus botones u otro lado): si no, cerraria toda la ventana y
  // se perderia lo escrito. mientras se guarda no cierra, para que se vea el
  // error si falla
  function alPresionarEscape() {
    if (saving) return
    if (mostrarNuevaCategoria) cancelarNuevaCategoria()
    else cerrarCrear()
  }

  async function handleCrear() {
    if (!user) return
    if (!finanzasLoaded) {
      setError('Espera a que carguen tus preferencias e intenta de nuevo')
      return
    }
    if (!newCategoria || !newLimite) {
      setError('Completa todos los campos')
      return
    }
    const limite = leerMonto(newLimite)
    if (limite === null) {
      setError(ERROR_MONTO)
      return
    }
    setSaving(true)
    setError('')
    try {
      await agregarPresupuesto(user.id, {
        categoria: newCategoria,
        limiteMonthly: limite,
        mes,
        anio,
        colorHex: newColor,
        icono: newIcono,
        monedaOrigen: finanzas.moneda,
      })
      queryClient.invalidateQueries({ queryKey: ['presupuestos', user.id, mes, anio] })
      cerrarCrear()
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

  // se borra de la base sin forma de deshacer, por eso se confirma antes
  async function handleEliminar(budget: Presupuesto) {
    if (!user) return
    const ok = await confirmar({
      titulo: '¿Eliminar presupuesto?',
      mensaje: `Se eliminará el presupuesto de "${budget.categoria}". Esta acción no se puede deshacer.`,
    })
    if (!ok) return
    setErrorEliminar('')
    try {
      await eliminarPresupuesto(budget.id)
      queryClient.invalidateQueries({ queryKey: ['presupuestos', user.id, mes, anio] })
    } catch (e) {
      console.error(e)
      setErrorEliminar(`No se pudo eliminar el presupuesto de "${budget.categoria}". Intenta de nuevo.`)
    }
  }

  return (
    <div className="p-4 md:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Gestión de Presupuestos</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-0.5">Rastrea y administra tus presupuestos de {mesNombre}</p>
        </div>
        {/* flex-wrap: en telefono el boton baja debajo del selector de mes, como en Panel y Transacciones */}
        <div className="flex items-center gap-3 flex-wrap">
          <SelectorMes />
          {/* sin presupuestos, el boton esta en el aviso del centro */}
          {!vacio && (
            <button
              onClick={() => setShowModal(true)}
              className="flex items-center gap-2 bg-green-500 hover:bg-green-600 text-white px-4 py-2.5 rounded-lg font-medium transition-colors text-sm whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Crear Presupuesto
            </button>
          )}
        </div>
      </div>

      <AvisoError mensaje={errorEliminar} onCerrar={() => setErrorEliminar('')} />

      {/* Banner de alerta cuando hay presupuestos en riesgo (≥80%) */}
      {notif.presupuesto && !loading && !bannerCerrado && (() => {
        const enRiesgo = presupuestosConGasto.filter((p) => p.porcentaje >= 80)
        if (enRiesgo.length === 0) return null
        const msg = enRiesgo.length === 1
          ? `Tu presupuesto de ${enRiesgo[0].categoria} está al ${enRiesgo[0].porcentaje.toFixed(0)}% del límite.`
          : `${enRiesgo.length} presupuestos están cerca o sobre el límite este mes.`
        return (
          <div className="flex items-center justify-between gap-3 bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800 rounded-xl px-4 py-3">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0" />
              <p className="text-sm font-medium text-amber-700 dark:text-amber-400">{msg}</p>
            </div>
            <button onClick={() => setBannerCerrado(true)} className="text-amber-400 hover:text-amber-600 dark:hover:text-amber-300 flex-shrink-0 transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>
        )
      })()}

      {/* Summary Card con totales reales; mientras carga o sin presupuestos no se
          muestra, para no enseñar todo en Q0.00 */}
      {loading && <div className="bg-white dark:bg-slate-800 rounded-xl animate-pulse h-40" />}
      {!loading && !vacio && (
      <div className="bg-green-600 text-white rounded-xl p-5 md:p-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-2 lg:gap-4 mb-5">
          <div className="tarjeta-monto flex items-baseline justify-between gap-2 lg:block">
            <p className="text-green-200 text-xs lg:mb-1">Presupuesto Total</p>
            <p className="monto-tarjeta [--monto-max:1.125rem] lg:[--monto-max:1.5rem] text-right lg:text-left">{formatear(total.limite)}</p>
          </div>
          <div className="tarjeta-monto flex items-baseline justify-between gap-2 lg:block">
            <p className="text-green-200 text-xs lg:mb-1">Total Gastado</p>
            <p className="monto-tarjeta [--monto-max:1.125rem] lg:[--monto-max:1.5rem] text-right lg:text-left">{formatear(total.gastado)}</p>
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

      {/* Budget Grid */}
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-white dark:bg-slate-800 rounded-xl p-5 animate-pulse h-36" />
          ))}
        </div>
      ) : vacio ? (
        <EstadoVacio
          icono={Wallet}
          titulo={`Sin presupuestos en ${mesNombre} ${anio}`}
          descripcion="Elige una categoría y cuánto quieres gastar como máximo en el mes. Aquí verás cuánto llevas y cuánto te queda."
          accion={{ texto: 'Crear presupuesto', onClick: () => setShowModal(true) }}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {presupuestosConGasto.map((budget) => {
            const { gastado, restante, porcentaje } = budget
            const isOver = porcentaje > 100
            const isWarning = porcentaje >= 80 && !isOver

            return (
              <div key={budget.id} className="bg-white dark:bg-slate-800 rounded-xl p-5 border-l-4" style={{ borderLeftColor: budget.colorHex }}>
                <div className="flex justify-between items-start mb-3">
                  <div className="flex items-center gap-3">
                    {/* icono del color del presupuesto sobre un fondo tenue del mismo color (33 = 20% de opacidad) */}
                    <div
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-lg flex-shrink-0"
                      style={{ backgroundColor: `${budget.colorHex}33` }}
                    >
                      <Icono valor={budget.icono} className="w-5 h-5" color={budget.colorHex} />
                    </div>
                    <div>
                      <span className="font-semibold text-slate-800 dark:text-slate-100 text-sm">{budget.categoria}</span>
                      <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">
                        {formatear(gastado)} / {formatear(budget.limiteMonthly, budget.monedaOrigen)}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => handleEliminar(budget)}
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
                      backgroundColor: isOver ? '#ef4444' : isWarning ? '#f59e0b' : budget.colorHex,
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
          })}
        </div>
      )}

      {/* modal para crear un nuevo presupuesto. !mt-0 quita el margen que le pone
          space-y-5: sin eso el fondo oscuro no cubre el borde de arriba */}
      {showModal && (
        <div className="fixed inset-0 !mt-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Ventana
            idTitulo="titulo-crear-presupuesto"
            onCerrar={alPresionarEscape}
            className="bg-white dark:bg-slate-800 rounded-xl p-5 sm:p-6 w-full max-w-md shadow-xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex justify-between items-center mb-5">
              <h3 id="titulo-crear-presupuesto" className="text-lg font-semibold text-slate-800 dark:text-slate-100">Crear Nuevo Presupuesto</h3>
              <button onClick={cerrarCrear} aria-label="Cerrar" className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Categoría</label>
                <select
                  value={newCategoria}
                  onChange={(e) => setNewCategoria(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-100 dark:bg-slate-700 dark:text-slate-200 rounded-lg text-slate-600 outline-none focus:ring-2 focus:ring-green-500 text-sm cursor-pointer"
                >
                  <option value="">Selecciona una categoría</option>
                  {finanzas.categorias.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                {/* agregar una categoria nueva sin salir del modal ni ir a Configuracion */}
                {mostrarNuevaCategoria ? (
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      type="text"
                      value={nuevaCategoriaInput}
                      onChange={(e) => setNuevaCategoriaInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          handleAgregarCategoria()
                        }
                      }}
                      placeholder="Nombre de la categoría"
                      autoFocus
                      className="flex-1 min-w-0 px-3 py-2 bg-slate-100 dark:bg-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-green-500"
                    />
                    <button
                      type="button"
                      onClick={handleAgregarCategoria}
                      disabled={agregandoCategoria || !finanzasLoaded || !nuevaCategoriaInput.trim()}
                      className="shrink-0 text-xs font-medium text-green-600 dark:text-green-400 underline disabled:opacity-50"
                    >
                      {agregandoCategoria ? 'Agregando...' : 'Agregar'}
                    </button>
                    <button
                      type="button"
                      onClick={cancelarNuevaCategoria}
                      aria-label="Cancelar"
                      className="shrink-0 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setMostrarNuevaCategoria(true)}
                    className="mt-2 text-xs font-medium text-green-600 dark:text-green-400 hover:underline"
                  >
                    + Nueva categoría
                  </button>
                )}
                {errorCategoria && <p className="text-xs text-red-500 mt-1">{errorCategoria}</p>}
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
                    value={newLimite}
                    onChange={(e) => setNewLimite(e.target.value)}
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
                <SelectorIcono opciones={ICONOS_PRESUPUESTO} valor={newIcono} color={newColor} onChange={setNewIcono} />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Color</label>
                <div className="flex gap-2 flex-wrap">
                  {COLORES_PRESUPUESTO.map((color) => (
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
                  {saving ? 'Creando...' : 'Crear Presupuesto'}
                </button>
              </div>
            </div>
          </Ventana>
        </div>
      )}
    </div>
  )
}
