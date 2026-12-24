'use client'

import { useState, useMemo } from 'react'
import { Plus, X, AlertTriangle, Wallet } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useNotif } from '@/context/NotifContext'
import { useFinanzas } from '@/context/FinanzasContext'
import { useConfirmar } from '@/context/ConfirmContext'
import { usePeriodo } from '@/context/PeriodoContext'
import { eliminarPresupuesto, type Presupuesto } from '@/lib/presupuestos'
import { progresoPresupuestos, totalPresupuestos } from '@/lib/progreso'
import { useGastoPorCategoria } from '@/hooks/useTransacciones'
import { usePresupuestos } from '@/hooks/usePresupuestos'
import { useQueryClient } from '@tanstack/react-query'
import TarjetaPresupuesto from '@/components/presupuesto/TarjetaPresupuesto'
import VentanaCrearPresupuesto from '@/components/presupuesto/VentanaCrearPresupuesto'
import TarjetaResumen from '@/components/TarjetaResumen'
import SelectorMes from '@/components/SelectorMes'
import EstadoVacio from '@/components/EstadoVacio'
import AvisoError from '@/components/AvisoError'

export default function PresupuestoPage() {
  const { user } = useAuth()
  const { notif } = useNotif()
  const { convertir } = useFinanzas()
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
  const [creando, setCreando] = useState(false)
  // error al eliminar desde la lista (fuera de la ventana)
  const [errorEliminar, setErrorEliminar] = useState('')

  // limite, gastado, restante y porcentaje de cada presupuesto, en la moneda actual
  const presupuestosConGasto = useMemo(
    () => progresoPresupuestos(presupuestos, gastos, convertir),
    [presupuestos, gastos, convertir],
  )

  // totales para la tarjeta de resumen superior
  const total = totalPresupuestos(presupuestosConGasto)

  // se borra de la base sin forma de deshacer, por eso se confirma antes
  async function handleEliminar(presupuesto: Presupuesto) {
    if (!user) return
    const ok = await confirmar({
      titulo: '¿Eliminar presupuesto?',
      mensaje: `Se eliminará el presupuesto de "${presupuesto.categoria}". Esta acción no se puede deshacer.`,
    })
    if (!ok) return
    setErrorEliminar('')
    try {
      await eliminarPresupuesto(presupuesto.id)
      queryClient.invalidateQueries({ queryKey: ['presupuestos', user.id, mes, anio] })
    } catch (e) {
      console.error(e)
      setErrorEliminar(`No se pudo eliminar el presupuesto de "${presupuesto.categoria}". Intenta de nuevo.`)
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
              onClick={() => setCreando(true)}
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

      {/* totales reales; mientras carga o sin presupuestos no se muestran, para
          no enseñar todo en Q0.00 */}
      {loading && <div className="bg-white dark:bg-slate-800 rounded-xl animate-pulse h-40" />}
      {!loading && !vacio && (
        <TarjetaResumen
          montos={[
            { etiqueta: 'Presupuesto Total', monto: total.limite },
            { etiqueta: 'Total Gastado', monto: total.gastado },
            { etiqueta: 'Restante', monto: total.restante },
          ]}
          porcentaje={total.porcentaje}
        />
      )}

      {/* lista de presupuestos */}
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
          accion={{ texto: 'Crear presupuesto', onClick: () => setCreando(true) }}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {presupuestosConGasto.map((presupuesto) => (
            <TarjetaPresupuesto
              key={presupuesto.id}
              presupuesto={presupuesto}
              onEliminar={() => handleEliminar(presupuesto)}
            />
          ))}
        </div>
      )}

      {creando && <VentanaCrearPresupuesto onCerrar={() => setCreando(false)} />}
    </div>
  )
}
