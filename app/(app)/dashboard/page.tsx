'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import {
  TrendingUp, TrendingDown, Plus, ArrowUpRight, ArrowDownLeft,
  ArrowLeftRight, CalendarDays, ChevronRight, Target, Wallet,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useFinanzas } from '@/context/FinanzasContext'
import { usePeriodo } from '@/context/PeriodoContext'
import { useSaldoTotal, useTransaccionesPorMes } from '@/hooks/useTransacciones'
import { SIN_CATEGORIA, type Transaccion } from '@/lib/transacciones'
import { sumarPorTipo } from '@/lib/resumenes'
import SelectorMes from '@/components/SelectorMes'
import EstadoVacio from '@/components/EstadoVacio'

// lo que se puede hacer despues del primer movimiento, en una cuenta nueva
const SIGUIENTES_PASOS = [
  { href: '/presupuesto', icono: Wallet, titulo: 'Crear un presupuesto', descripcion: 'Pon un límite de gasto a una categoría' },
  { href: '/metas', icono: Target, titulo: 'Crear una meta', descripcion: 'Ahorra para algo que quieres lograr' },
]

// colores de las 8 categorias que se crean al registrarse (handle_new_user en
// 0001). los nombres tienen que coincidir exacto, acentos incluidos: antes
// decia "Comida" y "Educacion" y esas categorias salian grises
const PIE_COLORS: Record<string, string> = {
  Vivienda: '#3b82f6', 'Alimentación': '#22c55e', Transporte: '#94a3b8',
  Entretenimiento: '#a855f7', Salud: '#06b6d4', 'Educación': '#8b5cf6',
  Ropa: '#ef4444', Ahorro: '#f59e0b',
}

// las categorias que agrega el usuario toman un color de esta lista segun su
// nombre, para que dos categorias propias no salgan del mismo gris
const COLORES_EXTRA = ['#f97316', '#ec4899', '#14b8a6', '#84cc16', '#6366f1', '#eab308']

function colorCategoria(nombre: string): string {
  if (PIE_COLORS[nombre]) return PIE_COLORS[nombre]
  if (nombre === SIN_CATEGORIA) return '#64748b'
  let suma = 0
  for (const letra of nombre) suma += letra.charCodeAt(0)
  return COLORES_EXTRA[suma % COLORES_EXTRA.length]
}

// calcula el monto de cada categoria y su porcentaje sobre el total de gastos
function buildCategoryData(transactions: Transaccion[], convertir: (monto: number, monedaOrigen: string) => number) {
  const filtered = transactions.filter((t) => t.tipo === 'expense')
  const total = filtered.reduce((s, t) => s + convertir(t.monto, t.monedaOrigen), 0)
  if (total === 0) return []
  const grouped: Record<string, number> = {}
  filtered.forEach((t) => {
    grouped[t.categoria] = (grouped[t.categoria] || 0) + convertir(t.monto, t.monedaOrigen)
  })
  return Object.entries(grouped)
    .map(([name, monto]) => ({
      name,
      monto,
      value: Math.round((monto / total) * 100),
      color: colorCategoria(name),
    }))
    .sort((a, b) => b.monto - a.monto)
    .slice(0, 5)
}

export default function DashboardPage() {
  const { user, nombre } = useAuth()
  const { convertir, formatear } = useFinanzas()

  const { mes, anio, mesNombre, esMesActual } = usePeriodo()

  // Saldo Total: llega ya sumado por tipo y moneda desde Postgres, sin descargar
  // el historial completo
  const { data: filasSaldo = [], isPending: loadingSaldo, isSuccess: saldoCargado } = useSaldoTotal(user?.id)
  // transacciones del mes que se esta viendo: tarjetas, grafica y ultimos movimientos
  const { data: transactionsMes = [], isPending: loadingMes } = useTransaccionesPorMes(user?.id, mes, anio)
  const loading = loadingSaldo || loadingMes

  // sin ninguna transaccion en todo el historial. se exige que la consulta haya
  // salido bien: si falla, no se le dice a alguien con datos que empiece de cero
  const cuentaNueva = !loading && saldoCargado && filasSaldo.length === 0 && transactionsMes.length === 0

  const ingresosMes = useMemo(() =>
    transactionsMes
      .filter((t) => t.tipo === 'income')
      .reduce((s, t) => s + convertir(t.monto, t.monedaOrigen), 0),
    [transactionsMes, convertir])

  const gastosMes = useMemo(() =>
    transactionsMes
      .filter((t) => t.tipo === 'expense')
      .reduce((s, t) => s + convertir(t.monto, t.monedaOrigen), 0),
    [transactionsMes, convertir])

  // balance del mes que se esta viendo (a diferencia del saldo total, este si cambia con el selector)
  const saldoMes = ingresosMes - gastosMes

  // saldo = suma de todos los ingresos menos todos los gastos historicos
  const saldoTotal = useMemo(() => {
    const { ingresos, gastos } = sumarPorTipo(filasSaldo, convertir)
    return ingresos - gastos
  }, [filasSaldo, convertir])

  const gastoData = useMemo(() => buildCategoryData(transactionsMes, convertir), [transactionsMes, convertir])

  // muestra el primer nombre si existe, si no un saludo generico
  const nombreUsuario = nombre.split(' ')[0] || 'de nuevo'

  return (
    <div className="p-4 md:p-6 space-y-5 dark:bg-slate-900 min-h-screen">
      {/* encabezado con nombre real del usuario y selector de mes */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-white">¡Bienvenido, {nombreUsuario}! 👋</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-0.5">
            {cuentaNueva ? 'Tu cuenta está lista para empezar' : `Aquí está tu resumen financiero de ${mesNombre} ${anio}`}
          </p>
        </div>
        {/* en una cuenta nueva no hay meses que ver, y el boton ya esta en el centro */}
        {!cuentaNueva && (
          <div className="flex items-center gap-3 flex-wrap">
            <SelectorMes />
            <Link href="/transacciones/agregar">
              <button className="flex items-center gap-2 bg-green-500 hover:bg-green-600 text-white px-4 py-2.5 rounded-lg font-medium transition-colors text-sm">
                <Plus className="w-4 h-4" />
                Agregar Transacción
              </button>
            </Link>
          </div>
        )}
      </div>

      {/* tarjetas de resumen: muestra skeleton mientras carga */}
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-white dark:bg-slate-800 rounded-xl p-5 animate-pulse h-28" />
          ))}
        </div>
      ) : cuentaNueva ? (
        <>
          <EstadoVacio
            icono={ArrowLeftRight}
            titulo="Empieza con tu primer movimiento"
            descripcion="Registra un ingreso o un gasto y aquí verás tu saldo, en qué se va tu dinero y tus últimos movimientos."
            accion={{ texto: 'Agregar transacción', href: '/transacciones/agregar' }}
          />
          <div>
            <h2 className="text-sm font-semibold text-slate-600 dark:text-slate-300 mb-3">También puedes</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {SIGUIENTES_PASOS.map(({ href, icono: Icono, titulo, descripcion }) => (
                <Link
                  key={href}
                  href={href}
                  className="bg-white dark:bg-slate-800 rounded-xl p-4 flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                >
                  <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center flex-shrink-0">
                    <Icono className="w-5 h-5 text-slate-600 dark:text-slate-300" aria-hidden />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{titulo}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{descripcion}</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 flex-shrink-0" aria-hidden />
                </Link>
              ))}
            </div>
          </div>
        </>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="tarjeta-monto bg-green-600 text-white rounded-xl p-5">
            <p className="text-green-100 text-xs mb-1">Saldo Total</p>
            <p className="monto-tarjeta [--monto-max:1.875rem]">
              {formatear(saldoTotal)}
            </p>
            <p className="text-green-200 text-xs mt-2 flex items-center gap-1">
              <TrendingUp className="w-3 h-3" />
              Ingresos - Gastos acumulados
            </p>
            <div className="w-8 h-8 bg-green-500 rounded-lg mt-3 flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-white" />
            </div>
          </div>

          <div className="tarjeta-monto bg-blue-600 text-white rounded-xl p-5">
            <p className="text-blue-100 text-xs mb-1">Saldo del Mes</p>
            <p className="monto-tarjeta [--monto-max:1.875rem]">
              {formatear(saldoMes)}
            </p>
            <p className="text-blue-200 text-xs mt-2 flex items-center gap-1">
              {saldoMes >= 0
                ? <TrendingUp className="w-3 h-3" />
                : <TrendingDown className="w-3 h-3" />}
              {esMesActual ? 'Este mes' : mesNombre}
            </p>
            <div className="w-8 h-8 bg-blue-500 rounded-lg mt-3 flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-white" />
            </div>
          </div>

          {/* titulo e icono arriba y el monto debajo, a todo el ancho de la tarjeta */}
          <div className="tarjeta-monto bg-white dark:bg-slate-800 rounded-xl p-5">
            <div className="flex justify-between items-start gap-2 mb-1">
              <p className="text-slate-500 text-xs">Ingresos</p>
              <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <ArrowUpRight className="w-4 h-4 text-green-600" />
              </div>
            </div>
            <p className="monto-tarjeta text-slate-800 dark:text-white">
              {formatear(ingresosMes)}
            </p>
            <p className="text-slate-400 text-xs mt-1">{esMesActual ? 'Este mes' : mesNombre}</p>
          </div>

          <div className="tarjeta-monto bg-white dark:bg-slate-800 rounded-xl p-5">
            <div className="flex justify-between items-start gap-2 mb-1">
              <p className="text-slate-500 text-xs">Gastos</p>
              <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <ArrowDownLeft className="w-4 h-4 text-red-500" />
              </div>
            </div>
            <p className="monto-tarjeta text-slate-800 dark:text-white">
              {formatear(gastosMes)}
            </p>
            <p className="text-slate-400 text-xs mt-1">{esMesActual ? 'Este mes' : mesNombre}</p>
          </div>
        </div>
      )}

      {/* con historial pero sin movimientos en el mes elegido: un solo aviso en
          vez de una grafica y una lista en blanco */}
      {!loading && !cuentaNueva && transactionsMes.length === 0 && (
        <EstadoVacio
          icono={CalendarDays}
          titulo={`Sin movimientos en ${mesNombre} ${anio}`}
          descripcion="Elige otro mes con las flechas de arriba o agrega una transacción."
        />
      )}

      {/* en que se fue el dinero del mes y los ultimos movimientos. la comparacion
          por meses esta en Reportes */}
      {!loading && transactionsMes.length > 0 && (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
      <div className="bg-white dark:bg-slate-800 rounded-xl p-5">
        <h2 className="font-semibold text-slate-800 dark:text-slate-100 mb-4 text-sm">Gastos por categoría</h2>
        {gastoData.length === 0 ? (
          <div className="text-slate-400 text-sm text-center py-4">No hay gastos en este mes</div>
        ) : (
          <div className="flex items-center gap-4 sm:gap-6">
            <div className="w-32 sm:w-44 flex-shrink-0">
              <ResponsiveContainer width="100%" height={176}>
                <PieChart>
                  <Pie data={gastoData} cx="50%" cy="50%" innerRadius="55%" outerRadius="95%" dataKey="value" paddingAngle={2} stroke="none">
                    {gastoData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                  </Pie>
                  <Tooltip formatter={(value) => `${value}%`} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex-1 min-w-0 space-y-2.5">
              {gastoData.map((item) => (
                <div key={item.name} className="flex items-start gap-2 text-sm">
                  <span className="w-2.5 h-2.5 mt-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: item.color }} />
                  <div className="flex-1 min-w-0">
                    <p className="text-slate-700 dark:text-slate-200 truncate">{item.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">{formatear(item.monto)}</p>
                  </div>
                  <span className="text-slate-500 dark:text-slate-400 font-medium">{item.value}%</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ultimas 4 transacciones como vista rapida antes de ir a la pagina completa */}
      <div className="bg-white dark:bg-slate-800 rounded-xl p-5">
        <div className="flex justify-between items-center mb-4">
          <h2 className="font-semibold text-slate-800 dark:text-slate-100 text-sm">
            {esMesActual ? 'Últimas Transacciones' : `Transacciones de ${mesNombre}`}
          </h2>
          <Link href="/transacciones">
            <button className="text-xs text-blue-600 border border-blue-600 px-3 py-1.5 rounded-lg hover:bg-blue-50 transition-colors font-medium">
              Ver Todo
            </button>
          </Link>
        </div>
          <div className="space-y-3">
            {transactionsMes.slice(0, 4).map((t) => (
              <div key={t.id} className="flex items-center gap-3">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${t.tipo === 'income' ? 'bg-green-100' : 'bg-red-100'}`}>
                  {t.tipo === 'income'
                    ? <ArrowUpRight className="w-4 h-4 text-green-600" />
                    : <TrendingDown className="w-4 h-4 text-red-500" />
                  }
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-slate-700 dark:text-slate-200 text-sm truncate">{t.descripcion}</p>
                  <p className="text-xs text-slate-400 dark:text-slate-500">{t.categoria} • {t.fecha}</p>
                </div>
                <span className={`font-semibold text-sm ${t.tipo === 'income' ? 'text-green-600' : 'text-red-500'}`}>
                  {t.tipo === 'income' ? '+' : '-'}{formatear(t.monto, t.monedaOrigen)}
                </span>
              </div>
            ))}
          </div>
      </div>
      </div>
      )}
    </div>
  )
}
