'use client'

// Pestaña "Perspectivas" de la página Asistente (app/(app)/asistente): health
// score y recomendaciones de Gemini. Antes era la página /perspectivas-ia; cada
// tarjeta ahora puede abrir el chat con una pregunta sobre esa recomendación.
// Las gráficas están en el Panel (gastos del mes) y en Reportes (por meses).
import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { TrendingUp, RefreshCw, BellOff, MessageSquare, Sparkles } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/context/ThemeContext'
import { useNotif } from '@/context/NotifContext'
import { useFinanzas } from '@/context/FinanzasContext'
import { fechaGuatemala, msHastaMedianocheGuatemala } from '@/lib/fecha-guatemala'
import { useGastoPorCategoria, useTransaccionesPorMes } from '@/hooks/useTransacciones'
import { progresoMetas, progresoPresupuestos } from '@/lib/progreso'
import EstadoVacio from '@/components/EstadoVacio'
import { usePresupuestos } from '@/hooks/usePresupuestos'
import { useMetas } from '@/hooks/useMetas'
import { diasRestantes } from '@/lib/metas'

// mapea cada tipo de perspectiva a su icono, colores y texto del badge
const tipoConfig: Record<string, { icon: string; iconBg: string; iconBgDark: string; badgeColor: string; badgeLabel: string }> = {
  alerta:     { icon: '⚠️', iconBg: '#fef2f2', iconBgDark: '#450a0a40', badgeColor: 'bg-red-500 text-white',   badgeLabel: 'Alerta' },
  positivo:   { icon: '📈', iconBg: '#f0fdf4', iconBgDark: '#052e1640', badgeColor: 'bg-green-500 text-white', badgeLabel: 'Positivo' },
  sugerencia: { icon: '💡', iconBg: '#fefce8', iconBgDark: '#42240040', badgeColor: 'bg-blue-500 text-white',  badgeLabel: 'Sugerencia' },
}

interface Perspectiva {
  titulo: string
  descripcion: string
  tipo: 'alerta' | 'positivo' | 'sugerencia'
  ahorro?: number
}

// lo que devuelve /api/perspectivas (ver la ruta)
interface RespuestaPerspectivas {
  perspectivas: Perspectiva[]
  generadoEn?: string
  guardado?: boolean
  limiteAlcanzado?: string
  diaLimite?: string
}

async function pedirPerspectivas(payload: object, forzar: boolean): Promise<RespuestaPerspectivas> {
  const res = await fetch('/api/perspectivas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...payload, forzar }),
  })
  // si el servidor falla con algo que no es JSON (una pagina de error), se
  // muestra un mensaje claro en vez del error tecnico del parseo
  const data = await res.json().catch(() => null)
  if (!res.ok || !data || data.error || !Array.isArray(data.perspectivas)) {
    throw new Error(data?.error ?? 'No se pudieron cargar las perspectivas. Intenta de nuevo.')
  }
  return data as RespuestaPerspectivas
}

// "11 dic, 14:32"
function formatearGenerado(iso: string): string {
  return new Date(iso).toLocaleString('es-GT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

// simbolo de cada moneda para mostrar el ahorro sugerido en las perspectivas
const SIMBOLOS: Record<string, string> = { MXN: '$', USD: '$', EUR: '€', GTQ: 'Q', COP: '$', ARS: '$' }

// puntaje entre 40 y 100 basado en la tasa de ahorro del mes
function calcularHealthScore(ingresos: number, gastos: number): number {
  if (ingresos === 0) return 50
  const tasaAhorro = (ingresos - gastos) / ingresos
  return Math.min(100, Math.max(40, Math.round(40 + tasaAhorro * 100)))
}

interface Props {
  // abre la pestaña de chat y manda esta pregunta
  onPreguntar: (pregunta: string) => void
}

export default function PanelPerspectivas({ onPreguntar }: Props) {
  const { user } = useAuth()
  const { tema } = useTheme()
  const { notif, notifLoaded } = useNotif()
  const { finanzas, finanzasLoaded, tasasLoaded, convertir, formatear } = useFinanzas()
  const isDark = tema === 'oscuro'

  const now = new Date()
  const mes = now.getMonth() + 1
  const anio = now.getFullYear()
  const mesActual = `${anio}-${String(mes).padStart(2, '0')}`

  // transacciones del mes actual (tarjeta y categorias) y gasto del mes por
  // categoria ya sumado en Postgres (presupuestos)
  const { data: transactions = [], isLoading: loadingTransacciones, isFetching: refrescandoTransacciones } = useTransaccionesPorMes(user?.id, mes, anio)
  const { data: gastos = [], isLoading: loadingGastos, isFetching: refrescandoGastos, isError: errorGastos } = useGastoPorCategoria(user?.id, mes, anio)
  const { data: presupuestos = [], isLoading: loadingPresupuestos, isFetching: refrescandoPresupuestos } = usePresupuestos(user?.id, mes, anio)
  const { data: metas = [], isLoading: loadingMetas, isFetching: refrescandoMetas } = useMetas(user?.id)
  // combina la carga de todas las fuentes, cada una con su propia cache
  const cargando = loadingTransacciones || loadingGastos || loadingPresupuestos || loadingMetas
  // true cuando los datos del analisis estan completos y al dia. se espera a que
  // terminen de refrescarse todos: al agregar un gasto, las transacciones y la
  // suma por categoria llegan por separado, y pedirlo entre una y otra gastaria
  // dos analisis. tambien se espera a la moneda del usuario y a las tasas de
  // cambio, porque antes de que lleguen los montos van en GTQ sin convertir
  const datosListos = !cargando && !refrescandoTransacciones && !refrescandoGastos &&
    !refrescandoPresupuestos && !refrescandoMetas && !errorGastos && finanzasLoaded && tasasLoaded

  // totales del mes actual convertidos a la moneda preferida del usuario
  const ingresosMes = useMemo(() =>
    transactions.filter((t) => t.tipo === 'income' && t.fechaISO?.startsWith(mesActual))
      .reduce((s, t) => s + convertir(t.monto, t.monedaOrigen), 0),
    [transactions, mesActual, convertir])

  const gastosMes = useMemo(() =>
    transactions.filter((t) => t.tipo === 'expense' && t.fechaISO?.startsWith(mesActual))
      .reduce((s, t) => s + convertir(t.monto, t.monedaOrigen), 0),
    [transactions, mesActual, convertir])

  // lista unica de categorias con gastos en el mes, se envia a la IA como contexto
  const categoriasMes = useMemo(() => {
    const cats = new Set(
      transactions
        .filter((t) => t.tipo === 'expense' && t.fechaISO?.startsWith(mesActual))
        .map((t) => t.categoria)
    )
    return Array.from(cats)
  }, [transactions, mesActual])

  // avance de cada presupuesto, se envia a la IA
  const presupuestosConGasto = useMemo(() =>
    progresoPresupuestos(presupuestos, gastos, convertir).map((p) => ({
      categoria: p.categoria,
      limite: p.limite,
      gastado: p.gastado,
      porcentaje: Math.round(p.porcentaje),
    })),
    [presupuestos, gastos, convertir])

  // resumen de cada meta con porcentaje y dias restantes, se envia a la IA
  const metasResumen = useMemo(() =>
    progresoMetas(metas, convertir).map((m) => ({
      nombre: m.nombre,
      objetivo: m.objetivoConvertido,
      actual: m.actualConvertido,
      porcentaje: Math.round(m.porcentaje),
      diasRestantes: diasRestantes(m.fechaLimite),
      completada: m.completada,
    })),
    [metas, convertir])

  const healthScore = useMemo(() => calcularHealthScore(ingresosMes, gastosMes), [ingresosMes, gastosMes])
  const healthLabel = healthScore >= 80 ? 'Excelente' : healthScore >= 65 ? 'Bueno' : healthScore >= 50 ? 'Regular' : 'Atención'

  // sin transacciones este mes, presupuestos ni metas no hay nada que analizar, y
  // pedirlo gastaria uno de los analisis del dia
  const sinDatos = !cargando && transactions.length === 0 && presupuestos.length === 0 && metas.length === 0

  // payload que se le manda a gemini; su contenido serializado es la "huella" que identifica si algo cambio
  const payloadIA = useMemo(() => ({
    ingresos: ingresosMes,
    gastos: gastosMes,
    categorias: categoriasMes,
    presupuestos: presupuestosConGasto,
    metas: metasResumen,
    moneda: finanzas.moneda,
  }), [ingresosMes, gastosMes, categoriasMes, presupuestosConGasto, metasResumen, finanzas.moneda])

  // la query se vuelve a pedir cuando cambian los datos (la llave incluye el
  // payload). el servidor guarda el ultimo analisis: si los datos son los mismos
  // lo devuelve sin llamar a gemini, asi que recargar la pagina no gasta cupo
  const queryClient = useQueryClient()
  const payloadTexto = JSON.stringify(payloadIA)
  const llavePerspectivas = ['perspectivas', user?.id, payloadTexto]
  const {
    data: respuesta,
    isFetching: cargandoQuery,
    error: errorQuery,
  } = useQuery({
    queryKey: llavePerspectivas,
    queryFn: () => pedirPerspectivas(payloadIA, false),
    enabled: datosListos && !sinDatos && notifLoaded && notif.ia,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  })

  // "Regenerar" pide uno nuevo aunque los datos no cambiaron (gasta 1 de los 5 del dia)
  const regenerar = useMutation({
    mutationFn: () => pedirPerspectivas(payloadIA, true),
    onSuccess: (data) => queryClient.setQueryData(llavePerspectivas, data),
  })

  // un error de "Regenerar" se borra cuando cambian los datos y se pide otro
  // analisis automatico; si no, se quedaria en pantalla junto al analisis nuevo
  const { reset: limpiarRegenerar } = regenerar
  useEffect(() => {
    limpiarRegenerar()
  }, [payloadTexto, limpiarRegenerar])

  // dia de hoy en Guatemala; se actualiza solo a la medianoche para que, si la
  // pestaña queda abierta, el limite de ayer deje de bloquear "Regenerar".
  // el temporizador se vuelve a programar cada vez que se cumple: si la compu
  // se suspendio o el reloj se ajusto y se cumple antes de tiempo, el dia no
  // cambia pero se programa de nuevo hasta la siguiente medianoche
  const [hoy, setHoy] = useState(() => fechaGuatemala(new Date()))
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const programar = () => {
      timer = setTimeout(() => {
        setHoy(fechaGuatemala(new Date()))
        programar()
      }, msHastaMedianocheGuatemala(new Date()) + 1000)
    }
    programar()
    return () => clearTimeout(timer)
  }, [])

  const perspectivas = respuesta?.perspectivas ?? []
  const loadingIA = cargandoQuery || regenerar.isPending
  // sin el gasto por categoria los presupuestos irian en 0: se avisa en vez de
  // pedir un analisis equivocado
  const errorIA = errorGastos
    ? 'No se pudieron cargar tus gastos. Recarga la página para intentar de nuevo.'
    : regenerar.error?.message ?? errorQuery?.message ?? ''
  // el aviso de limite solo vale para el dia en que llego
  const limiteAlcanzado = respuesta?.limiteAlcanzado && respuesta.diaLimite === hoy
    ? respuesta.limiteAlcanzado
    : undefined

  return (
    <div className="p-4 md:p-6 space-y-5">
      {/* Health Score: sale de cuanto de los ingresos se ahorra, asi que sin
          ingresos este mes no hay puntaje que mostrar */}
      {cargando && <div className="bg-white dark:bg-slate-800 rounded-xl animate-pulse h-48" />}
      {!cargando && ingresosMes > 0 && (
      <div className="bg-green-600 text-white rounded-xl p-5 md:p-6">
        <p className="text-green-200 text-xs mb-2">Puntuación de Salud Financiera</p>
        <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-end sm:justify-between mb-4">
          <div>
            <div className="flex items-baseline gap-1">
              <span className="text-4xl sm:text-5xl font-bold">{healthScore}</span>
              <span className="text-green-200 text-lg">/100</span>
            </div>
            <p className="text-green-100 text-sm mt-1">{healthLabel} • Basado en tu actividad del mes</p>
          </div>
          <div className="text-left sm:text-right">
            <div className="flex items-center gap-1 text-green-200 text-sm justify-start sm:justify-end">
              <TrendingUp className="w-4 h-4" />
              {`${Math.round(((ingresosMes - gastosMes) / ingresosMes) * 100)}% tasa de ahorro`}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4 pt-4 border-t border-green-500">
          <div className="flex items-baseline justify-between gap-2 sm:block sm:text-center">
            <p className="text-green-200 text-xs sm:mb-0.5">Ingresos</p>
            <p className="font-bold text-base sm:text-lg whitespace-nowrap">{formatear(ingresosMes)}</p>
          </div>
          <div className="flex items-baseline justify-between gap-2 sm:block sm:text-center">
            <p className="text-green-200 text-xs sm:mb-0.5">Gastos</p>
            <p className="font-bold text-base sm:text-lg whitespace-nowrap">{formatear(gastosMes)}</p>
          </div>
          <div className="flex items-baseline justify-between gap-2 sm:block sm:text-center">
            <p className="text-green-200 text-xs sm:mb-0.5">Balance</p>
            <p className="font-bold text-base sm:text-lg whitespace-nowrap">{formatear(ingresosMes - gastosMes)}</p>
          </div>
        </div>
      </div>

      )}

      {/* Estado vacío */}
      {sinDatos && (
        <EstadoVacio
          icono={Sparkles}
          titulo="Aún no hay nada que analizar este mes"
          descripcion="Con tus ingresos y gastos del mes, el asistente te dice en qué vas bien, qué revisar y cuánto podrías ahorrar."
          accion={{ texto: 'Agregar transacción', href: '/transacciones/agregar' }}
        />
      )}

      {/* Perspectivas unificadas */}
      {!sinDatos && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-slate-800 dark:text-slate-100">Perspectivas Personalizadas</h2>
            {notif.ia && (
              <button
                onClick={() => regenerar.mutate()}
                disabled={loadingIA || !datosListos || !!limiteAlcanzado}
                title={limiteAlcanzado ? 'Ya usaste tus análisis de hoy' : 'Generar un análisis nuevo'}
                className="flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800 px-3 py-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/30 disabled:opacity-50 transition-colors"
              >
                <RefreshCw className={`w-3 h-3 ${loadingIA ? 'animate-spin' : ''}`} />
                {loadingIA ? 'Analizando...' : 'Regenerar'}
              </button>
            )}
          </div>

          {!notif.ia && (
            <div className="bg-white dark:bg-slate-800 rounded-xl p-10 flex flex-col items-center text-center gap-3">
              <div className="w-12 h-12 bg-slate-100 dark:bg-slate-700 rounded-full flex items-center justify-center">
                <BellOff className="w-5 h-5 text-slate-400 dark:text-slate-500" />
              </div>
              <p className="font-medium text-slate-600 dark:text-slate-300">Recomendaciones IA desactivadas</p>
              <p className="text-xs text-slate-400 dark:text-slate-500 max-w-xs">
                Actívalas en{' '}
                <a href="/configuracion" className="text-blue-500 dark:text-blue-400 underline">
                  Configuración → Notificaciones
                </a>{' '}
                para ver análisis personalizados de tu situación financiera.
              </p>
            </div>
          )}

          {notif.ia && (
            <>
              {/* skeleton mientras gemini responde */}
              {loadingIA && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="bg-white dark:bg-slate-800 rounded-xl p-4 animate-pulse">
                      <div className="flex gap-3 mb-2">
                        <div className="w-8 h-8 bg-slate-100 dark:bg-slate-700 rounded-lg flex-shrink-0" />
                        <div className="h-4 bg-slate-100 dark:bg-slate-700 rounded w-3/4 mt-1" />
                      </div>
                      <div className="h-3 bg-slate-100 dark:bg-slate-700 rounded w-full ml-11 mb-1" />
                      <div className="h-3 bg-slate-100 dark:bg-slate-700 rounded w-5/6 ml-11" />
                    </div>
                  ))}
                </div>
              )}

              {errorIA && !loadingIA && (
                <div className="bg-red-50 dark:bg-red-900/30 text-red-500 dark:text-red-400 text-sm rounded-xl p-4 text-center">
                  {errorIA}
                </div>
              )}

              {/* sin cupo: se sigue viendo el ultimo analisis, con el aviso */}
              {limiteAlcanzado && !loadingIA && (
                <div className="bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 text-sm rounded-xl p-3 mb-3 text-center">
                  {limiteAlcanzado}
                </div>
              )}
            </>
          )}

          {notif.ia && !loadingIA && respuesta?.generadoEn && perspectivas.length > 0 && (
            <p className="text-xs text-slate-400 dark:text-slate-500 mb-2">
              Análisis del {formatearGenerado(respuesta.generadoEn)}
            </p>
          )}

          {notif.ia && !loadingIA && perspectivas.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {perspectivas.map((p, i) => {
                const config = tipoConfig[p.tipo] ?? tipoConfig.sugerencia
                const tieneAhorro = !!p.ahorro && p.ahorro > 0
                return (
                  <div key={i} className="bg-white dark:bg-slate-800 rounded-xl p-4">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-start gap-3">
                        <div
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-base flex-shrink-0"
                          style={{ backgroundColor: isDark ? config.iconBgDark : config.iconBg }}
                        >
                          {config.icon}
                        </div>
                        <p className="font-semibold text-slate-800 dark:text-slate-100 text-xs leading-tight pt-1">{p.titulo}</p>
                      </div>
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0 ${config.badgeColor}`}>
                        {config.badgeLabel}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed ml-11">{p.descripcion}</p>
                    <div className="ml-11 mt-2 flex flex-wrap items-center gap-2">
                      {tieneAhorro && (
                        <span className="text-xs font-semibold text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/30 px-2 py-0.5 rounded-full">
                          Ahorra ~{SIMBOLOS[finanzas.moneda] || '$'}{p.ahorro}/mes
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => onPreguntar(`Explícame más sobre esta recomendación y qué puedo hacer: "${p.titulo}". ${p.descripcion}`)}
                        className="flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        <MessageSquare className="w-3 h-3" />
                        Preguntar al asistente
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
