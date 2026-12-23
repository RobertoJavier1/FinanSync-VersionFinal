'use client'

import { useState, useMemo } from 'react'
import { Plus, Target } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useNotif } from '@/context/NotifContext'
import { useFinanzas } from '@/context/FinanzasContext'
import { useConfirmar } from '@/context/ConfirmContext'
import { eliminarMeta, type Meta } from '@/lib/metas'
import { progresoMetas, totalMetas } from '@/lib/progreso'
import { sumarPorTipo } from '@/lib/resumenes'
import { useTransaccionesPorMes } from '@/hooks/useTransacciones'
import { useMetas } from '@/hooks/useMetas'
import AvisosMetas from '@/components/metas/AvisosMetas'
import TarjetaMeta from '@/components/metas/TarjetaMeta'
import VentanaContribucion from '@/components/metas/VentanaContribucion'
import VentanaCrearMeta from '@/components/metas/VentanaCrearMeta'
import TarjetaResumen from '@/components/TarjetaResumen'
import EstadoVacio from '@/components/EstadoVacio'
import AvisoError from '@/components/AvisoError'
import { useQueryClient } from '@tanstack/react-query'

export default function MetasPage() {
  const { user } = useAuth()
  const { notif } = useNotif()
  const { formatear, convertir } = useFinanzas()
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

  const [creando, setCreando] = useState(false)
  // a que meta se aporta. se guarda el id y no la meta, para que la ventana
  // muestre siempre el monto mas reciente
  const [contribucionId, setContribucionId] = useState<string | null>(null)
  const contribucionMeta = metas.find((m) => m.id === contribucionId) ?? null
  // error al eliminar desde la lista (fuera de las ventanas)
  const [errorEliminar, setErrorEliminar] = useState('')

  const { ingresos: ingresosMes, gastos: gastosMes } = useMemo(() =>
    sumarPorTipo(
      transactions.map((t) => ({ tipo: t.tipo, monedaOrigen: t.monedaOrigen, total: t.monto })),
      convertir,
    ),
    [transactions, convertir])

  const saldoDisponible = Math.max(0, ingresosMes - gastosMes)

  // totales para la tarjeta de resumen superior
  const total = totalMetas(metas)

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
            onClick={() => setCreando(true)}
            className="flex items-center justify-center sm:justify-start gap-2 w-full sm:w-auto shrink-0 bg-green-500 hover:bg-green-600 text-white px-4 py-2.5 rounded-lg font-medium transition-colors text-sm whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Crear Meta
          </button>
        )}
      </div>

      <AvisoError mensaje={errorEliminar} onCerrar={() => setErrorEliminar('')} />

      {/* avisos de progreso de metas: 100%, 75% y 50% */}
      {notif.metas && !loading && <AvisosMetas metas={metas} />}

      {/* totales reales; mientras carga o sin metas no se muestran, para no
          enseñar todo en Q0.00 */}
      {loading && <div className="bg-white dark:bg-slate-800 rounded-xl animate-pulse h-40" />}
      {!loading && !vacio && (
        <TarjetaResumen
          montos={[
            { etiqueta: 'Monto Total de Metas', monto: total.objetivo },
            { etiqueta: 'Total Ahorrado', monto: total.ahorrado },
            { etiqueta: 'Restante', monto: total.restante },
          ]}
          porcentaje={total.porcentaje}
        />
      )}

      {/* lista de metas */}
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
          accion={{ texto: 'Crear meta', onClick: () => setCreando(true) }}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {metas.map((meta) => (
            <TarjetaMeta
              key={meta.id}
              meta={meta}
              onAportar={() => setContribucionId(meta.id)}
              onEliminar={() => handleEliminar(meta)}
            />
          ))}
        </div>
      )}

      {creando && <VentanaCrearMeta onCerrar={() => setCreando(false)} />}

      {contribucionMeta && (
        <VentanaContribucion
          meta={contribucionMeta}
          ingresosMes={ingresosMes}
          saldoDisponible={saldoDisponible}
          onCerrar={() => setContribucionId(null)}
        />
      )}
    </div>
  )
}
