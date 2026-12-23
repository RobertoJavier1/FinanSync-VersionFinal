'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { Search, Trash2, Plus, ArrowUpRight, ArrowDownRight, ArrowLeftRight, Receipt, X, ChevronLeft, ChevronRight } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useFinanzas } from '@/context/FinanzasContext'
import { useConfirmar } from '@/context/ConfirmContext'
import { usePeriodo } from '@/context/PeriodoContext'
import { useTransaccionesPorMes } from '@/hooks/useTransacciones'
import { useQueryClient } from '@tanstack/react-query'
import { eliminarTransaccion, obtenerUrlFactura, Transaccion } from '@/lib/transacciones'
import { sumarTransacciones } from '@/lib/resumenes'
import SelectorMes from '@/components/SelectorMes'
import EstadoVacio from '@/components/EstadoVacio'
import AvisoError from '@/components/AvisoError'
import Ventana from '@/components/Ventana'
import {
  agruparPorDia, mensajeDiaSinTransacciones, paginar, rangoMes,
} from '@/lib/lista-transacciones'

export default function TransaccionesPage() {
  const { user } = useAuth()
  const { formatear, convertir } = useFinanzas()
  const confirmar = useConfirmar()
  const { mes, anio, mesNombre } = usePeriodo()
  const { data: transactions = [], isPending: loading, isSuccess: cargadas } = useTransaccionesPorMes(user?.id, mes, anio)
  // sin movimientos en el mes no hay nada que filtrar ni que sumar
  const vacio = cargadas && transactions.length === 0
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [diaFilter, setDiaFilter] = useState('') // "YYYY-MM-DD" o '' para todos los dias
  const [cargandoFacturaId, setCargandoFacturaId] = useState<string | null>(null)
  const [facturaUrl, setFacturaUrl] = useState<string | null>(null)
  const [errorFactura, setErrorFactura] = useState('')
  const [errorEliminar, setErrorEliminar] = useState('')
  const inicioListaRef = useRef<HTMLDivElement>(null)

  // estos reinicios se ajustan durante el render, sin useEffect (patron de
  // React para "reiniciar estado cuando cambia un valor")

  // el dia elegido es de un mes: al cambiar de mes se quita el filtro de dia
  const claveMesActual = `${mes}|${anio}`
  const [claveMes, setClaveMes] = useState(claveMesActual)
  if (claveMes !== claveMesActual) {
    setClaveMes(claveMesActual)
    setDiaFilter('')
  }

  // cualquier cambio en la busqueda, un filtro o el mes regresa a la pagina 1,
  // tambien al quitar un filtro
  const claveFiltros = `${search}|${typeFilter}|${categoryFilter}|${diaFilter}|${mes}|${anio}`
  const [paginaPedida, setPaginaPedida] = useState(1)
  const [claveAnterior, setClaveAnterior] = useState(claveFiltros)
  if (claveAnterior !== claveFiltros) {
    setClaveAnterior(claveFiltros)
    setPaginaPedida(1)
  }

  function irAPagina(pagina: number) {
    setPaginaPedida(pagina)
    // en el telefono la lista es larga: se sube al inicio para no quedar al fondo
    inicioListaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // elimina en la base de datos y le avisa al cache que ese usuario debe refrescar sus transacciones.
  // el prefijo ['transacciones', user.id] invalida tambien la version por mes (['transacciones', user.id, mes, anio])
  // se borra de la base sin forma de deshacer, por eso se confirma antes
  async function handleEliminar(t: Transaccion) {
    if (!user) return
    const ok = await confirmar({
      titulo: '¿Eliminar transacción?',
      mensaje: `"${t.descripcion}" por ${formatear(t.monto, t.monedaOrigen)}. Esta acción no se puede deshacer.`,
    })
    if (!ok) return
    setErrorEliminar('')
    try {
      await eliminarTransaccion(t.id)
      queryClient.invalidateQueries({ queryKey: ['transacciones', user.id] })
    } catch (e) {
      console.error(e)
      setErrorEliminar(`No se pudo eliminar "${t.descripcion}". Intenta de nuevo.`)
    }
  }

  // pide una URL firmada nueva cada vez (expira a los 15 min, no tiene caso guardarla)
  async function handleVerFactura(id: string) {
    if (cargandoFacturaId === id) return
    setCargandoFacturaId(id)
    setErrorFactura('')
    try {
      const url = await obtenerUrlFactura(id)
      setFacturaUrl(url)
    } catch {
      setErrorFactura('No se pudo cargar la factura')
    } finally {
      setCargandoFacturaId(null)
    }
  }

  // aplica los cuatro filtros en simultaneo sobre la lista cargada desde Supabase
  const filtered = transactions.filter((t) => {
    const matchSearch = t.descripcion.toLowerCase().includes(search.toLowerCase())
    const matchType = typeFilter === 'all' || t.tipo === typeFilter
    const matchCategory = categoryFilter === 'all' || t.categoria.toLowerCase() === categoryFilter.toLowerCase()
    const matchDia = !diaFilter || t.fechaISO === diaFilter
    return matchSearch && matchType && matchCategory && matchDia
  })

  // el calendario del filtro de dia solo deja elegir dias del mes seleccionado
  const rango = rangoMes(mes, anio)
  const diaSinTransacciones = !!diaFilter && !transactions.some((t) => t.fechaISO === diaFilter)

  // de 20 en 20 sobre la lista ya filtrada, y agrupadas por dia
  const pagina = paginar(filtered, paginaPedida)
  const grupos = agruparPorDia(pagina.items, new Date())

  // categorias unicas presentes en las transacciones cargadas
  const categoriasUnicas = [...new Set(transactions.map((t) => t.categoria))].sort()

  // totales calculados sobre TODAS las transacciones, no solo las filtradas
  const { ingresos: totalIncome, gastos: totalExpenses } = sumarTransacciones(transactions, convertir)

  return (
    <div className="p-4 md:p-6 space-y-4 dark:bg-slate-900 min-h-screen">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-white">Transacciones</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-0.5">Visualiza y administra tus transacciones de {mesNombre}</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <SelectorMes />
          {/* sin movimientos, el boton esta en el aviso del centro */}
          {!vacio && (
            <Link
              href="/transacciones/agregar"
              className="flex items-center gap-2 bg-green-500 hover:bg-green-600 text-white px-4 py-2.5 rounded-lg font-medium transition-colors text-sm"
            >
              <Plus className="w-4 h-4" aria-hidden />
              Agregar Transacción
            </Link>
          )}
        </div>
      </div>

      <AvisoError mensaje={errorEliminar} onCerrar={() => setErrorEliminar('')} />

      {/* Filters */}
      {!vacio && (
      <div className="bg-white dark:bg-slate-800 rounded-xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar transacciones..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 bg-slate-100 dark:bg-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder-slate-400 outline-none focus:ring-2 focus:ring-green-500"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="w-full sm:w-auto px-3 py-2.5 bg-slate-100 dark:bg-slate-700 rounded-lg text-sm text-slate-600 dark:text-slate-200 outline-none cursor-pointer"
        >
          <option value="all">Todos los Tipos</option>
          <option value="income">Ingresos</option>
          <option value="expense">Gastos</option>
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="w-full sm:w-auto px-3 py-2.5 bg-slate-100 dark:bg-slate-700 rounded-lg text-sm text-slate-600 dark:text-slate-200 outline-none cursor-pointer"
        >
          <option value="all">Todas las Categorías</option>
          {categoriasUnicas.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        {/* calendario del navegador limitado al mes elegido arriba (min/max): no
            deja cambiar de mes, eso se hace con el selector de mes */}
        <div className="relative w-full sm:w-auto">
          <input
            type="date"
            aria-label="Filtrar por día"
            value={diaFilter}
            min={rango.min}
            max={rango.max}
            onChange={(e) => {
              // min/max limitan el calendario, pero en Chrome se puede escribir
              // una fecha a mano: una de otro mes se ignora
              const valor = e.target.value
              if (!valor || (valor >= rango.min && valor <= rango.max)) setDiaFilter(valor)
            }}
            className={`w-full sm:w-auto pl-3 ${diaFilter ? 'pr-9' : 'pr-3'} py-2.5 bg-slate-100 dark:bg-slate-700 rounded-lg text-sm text-slate-600 dark:text-slate-200 outline-none cursor-pointer dark:[color-scheme:dark]`}
          />
          {diaFilter && (
            <button
              type="button"
              onClick={() => setDiaFilter('')}
              aria-label="Quitar filtro de día"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
      )}

      {/* Transaction List */}
      {loading ? (
        <div className="text-center py-12 text-slate-400 text-sm">Cargando transacciones...</div>
      ) : vacio ? (
        <EstadoVacio
          icono={ArrowLeftRight}
          titulo={`Sin movimientos en ${mesNombre} ${anio}`}
          descripcion="Agrega un ingreso o un gasto, o elige otro mes con las flechas de arriba."
          accion={{ texto: 'Agregar transacción', href: '/transacciones/agregar' }}
        />
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-slate-400 text-sm">
          {transactions.length === 0
            ? `No tienes transacciones en ${mesNombre}.`
            : diaSinTransacciones
              ? mensajeDiaSinTransacciones(diaFilter, new Date())
              : 'No hay transacciones que coincidan con los filtros.'}
        </div>
      ) : (
        <div ref={inicioListaRef} className="space-y-4 scroll-mt-4">
          {grupos.map((grupo) => (
            <section key={grupo.fechaISO} className="space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 px-1">
                {grupo.titulo}
              </h2>
              {grupo.items.map((t) => (
                <div key={t.id} className="bg-white dark:bg-slate-800 rounded-xl px-5 py-4 flex items-center gap-4">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${t.tipo === 'income' ? 'bg-green-100' : 'bg-red-100'}`}>
                    {t.tipo === 'income'
                      ? <ArrowUpRight className="w-5 h-5 text-green-600" />
                      : <ArrowDownRight className="w-5 h-5 text-red-500" />
                    }
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-slate-800 dark:text-slate-100 text-sm">{t.descripcion}</p>
                    {/* la fecha ya va en el titulo del dia */}
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.categoria}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`font-semibold text-base ${t.tipo === 'income' ? 'text-green-600' : 'text-red-500'}`}>
                      {t.tipo === 'income' ? '+' : '-'}{formatear(t.monto, t.monedaOrigen)}
                    </span>
                    {t.facturaPath && (
                      <button
                        onClick={() => handleVerFactura(t.id)}
                        // aria-disabled y no disabled: un boton deshabilitado pierde
                        // el foco, y al cerrar la factura no habria a donde regresarlo
                        aria-disabled={cargandoFacturaId === t.id}
                        aria-label="Ver factura"
                        className="text-slate-400 hover:text-green-600 transition-colors aria-disabled:opacity-50"
                      >
                        <Receipt className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => handleEliminar(t)}
                      className="text-red-400 hover:text-red-600 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </section>
          ))}

          {/* solo aparece si hay mas de una pagina (mas de 20 transacciones) */}
          {pagina.totalPaginas > 1 && (
            <nav aria-label="Páginas" className="flex flex-col items-center gap-2 pt-2">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => irAPagina(pagina.pagina - 1)}
                  disabled={pagina.pagina === 1}
                  className="flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Anterior
                </button>
                <span className="px-2 text-sm text-slate-600 dark:text-slate-300">
                  Página {pagina.pagina} de {pagina.totalPaginas}
                </span>
                <button
                  onClick={() => irAPagina(pagina.pagina + 1)}
                  disabled={pagina.pagina === pagina.totalPaginas}
                  className="flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Siguiente
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-400">
                {pagina.desde}–{pagina.hasta} de {pagina.total} transacciones
              </p>
            </nav>
          )}
        </div>
      )}

      {errorFactura && (
        <p className="text-center text-sm text-red-500">{errorFactura}</p>
      )}

      {/* Modal: imagen de la factura */}
      {facturaUrl && (
        <div
          className="fixed inset-0 !mt-0 z-50 flex items-center justify-center bg-slate-900/70 p-4"
          onClick={() => setFacturaUrl(null)}
        >
          <Ventana
            etiqueta="Factura"
            onCerrar={() => setFacturaUrl(null)}
            className="relative max-w-lg w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setFacturaUrl(null)}
              aria-label="Cerrar"
              className="absolute -top-3 -right-3 p-1.5 rounded-full bg-slate-800 text-white hover:bg-slate-900 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={facturaUrl}
              alt="Factura"
              className="w-full max-h-[80vh] object-contain rounded-lg bg-white"
            />
          </Ventana>
        </div>
      )}

      {/* Summary Footer */}
      {!loading && !vacio && (
      <div className="bg-white dark:bg-slate-800 rounded-xl p-5 flex justify-between">
        <div>
          <p className="text-slate-500 dark:text-slate-400 text-sm">Total Ingresos</p>
          <p className="text-green-600 font-bold text-xl mt-0.5">{formatear(totalIncome)}</p>
        </div>
        <div className="text-right">
          <p className="text-slate-500 dark:text-slate-400 text-sm">Total Gastos</p>
          <p className="text-red-500 font-bold text-xl mt-0.5">{formatear(totalExpenses)}</p>
        </div>
      </div>
      )}
    </div>
  )
}
