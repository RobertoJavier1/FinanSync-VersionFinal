'use client'

import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useConfirmar } from '@/context/ConfirmContext'
import { useFinanzas } from '@/context/FinanzasContext'
import MensajeGuardado, { type PropsPestana } from './MensajeGuardado'

// moneda principal (se guarda con el boton) y categorias (se guardan al momento)
export default function PestanaFinanzas({ mensaje, mostrar, saving, setSaving }: PropsPestana) {
  const { finanzas, finanzasLoaded, finanzasError, guardar } = useFinanzas()
  const confirmar = useConfirmar()
  const [moneda, setMoneda] = useState(finanzas.moneda)
  const [nuevaCategoria, setNuevaCategoria] = useState('')
  const [agregandoCategoria, setAgregandoCategoria] = useState(false)
  const [guardandoCategoria, setGuardandoCategoria] = useState(false)

  // sincroniza la moneda cuando el contexto la carga de la base de datos.
  // las categorias no tienen copia local: se leen directo de finanzas.categorias
  useEffect(() => {
    setMoneda(finanzas.moneda)
  }, [finanzas.moneda])

  async function guardarMoneda() {
    setSaving(true)
    try {
      // las categorias ya estan guardadas; este boton solo guarda la moneda
      await guardar({ moneda, categorias: finanzas.categorias })
      mostrar('ok', 'Moneda guardada.')
    } catch {
      mostrar('error', 'No se pudo guardar la moneda.')
    } finally {
      setSaving(false)
    }
  }

  // las categorias se guardan en la base al momento, igual que en Presupuesto y
  // Agregar transaccion: antes solo cambiaban en pantalla hasta "Guardar
  // cambios", y al salir de la pagina sin guardar volvian a aparecer.
  // Se pasa finanzas.moneda (la guardada) y no la del selector, para no
  // guardar de paso un cambio de moneda que el usuario aun no confirmo
  async function guardarCategorias(nuevas: string[], textoOk: string) {
    setGuardandoCategoria(true)
    try {
      await guardar({ moneda: finanzas.moneda, categorias: nuevas })
      mostrar('ok', textoOk)
    } catch {
      mostrar('error', 'No se pudo actualizar la categoría.')
    } finally {
      setGuardandoCategoria(false)
    }
  }

  // borrar una categoria no es inocuo: se van con ella los presupuestos de esa
  // categoria, y sus transacciones quedan sin clasificar
  async function quitarCategoria(cat: string) {
    const ok = await confirmar({
      titulo: `¿Quitar la categoría "${cat}"?`,
      mensaje: 'Se eliminarán los presupuestos de esta categoría y las transacciones que la usaban quedarán sin clasificar. El historial de montos no se pierde.',
      textoConfirmar: 'Quitar',
    })
    if (!ok) return
    await guardarCategorias(finanzas.categorias.filter((c) => c !== cat), `Categoría "${cat}" eliminada.`)
  }

  async function agregarCategoria() {
    const nombre = nuevaCategoria.trim()
    if (!nombre) return
    setNuevaCategoria('')
    setAgregandoCategoria(false)
    // la tabla no admite dos categorias con el mismo nombre por usuario
    if (finanzas.categorias.some((c) => c.toLowerCase() === nombre.toLowerCase())) {
      mostrar('error', `La categoría "${nombre}" ya existe.`)
      return
    }
    await guardarCategorias([...finanzas.categorias, nombre], `Categoría "${nombre}" agregada.`)
  }

  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm p-5 md:p-6 space-y-6">
      <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Preferencias financieras</h2>

      {/* el formulario espera a que lleguen los datos reales: antes mostraba
          los valores por defecto del contexto y, si el usuario editaba
          en ese momento, la carga le borraba los cambios */}
      {finanzasError ? (
        // el aviso de arriba (AvisoFinanzas) tiene el boton para reintentar
        <p className="text-sm text-slate-500 dark:text-slate-400 py-6">
          No se pudieron cargar tus preferencias. Usa &quot;Reintentar&quot; en el aviso de arriba.
        </p>
      ) : !finanzasLoaded ? (
        <div className="flex items-center gap-2 text-sm text-slate-400 py-6">
          <Loader2 className="w-4 h-4 animate-spin" />
          Cargando preferencias...
        </div>
      ) : (
        <>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Moneda principal
              </label>
              <select
                value={moneda}
                onChange={(e) => setMoneda(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-100 dark:bg-slate-700 dark:text-slate-200 rounded-lg text-slate-700 outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              >
                <option value="MXN">MXN — Peso mexicano</option>
                <option value="USD">USD — Dólar estadounidense</option>
                <option value="EUR">EUR — Euro</option>
                <option value="GTQ">GTQ — Quetzal</option>
                <option value="COP">COP — Peso colombiano</option>
                <option value="ARS">ARS — Peso argentino</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Categorías de gasto predeterminadas
              </label>
              <div className="flex flex-wrap gap-2">
                {finanzas.categorias.map((cat) => (
                  <span key={cat} className="flex items-center gap-1 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium px-3 py-1.5 rounded-full">
                    {cat}
                    <button
                      onClick={() => quitarCategoria(cat)}
                      disabled={guardandoCategoria}
                      aria-label={`Quitar ${cat}`}
                      className="ml-1 text-slate-400 hover:text-red-500 disabled:opacity-40 transition-colors leading-none"
                    >
                      ×
                    </button>
                  </span>
                ))}
                {agregandoCategoria ? (
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={nuevaCategoria}
                      onChange={(e) => setNuevaCategoria(e.target.value)}
                      onKeyDown={(e) => {
                        // enter confirma la categoria, escape cancela el input
                        if (e.key === 'Enter') agregarCategoria()
                        if (e.key === 'Escape') {
                          setNuevaCategoria('')
                          setAgregandoCategoria(false)
                        }
                      }}
                      autoFocus
                      placeholder="Nombre..."
                      className="text-xs px-3 py-1.5 border border-green-300 dark:border-green-700 dark:bg-slate-700 dark:text-slate-200 dark:placeholder-slate-500 rounded-full outline-none focus:ring-2 focus:ring-green-300 w-28"
                    />
                    <button
                      onClick={agregarCategoria}
                      className="text-xs bg-green-500 text-white px-2.5 py-1.5 rounded-full hover:bg-green-600 transition-colors"
                    >
                      OK
                    </button>
                    <button
                      onClick={() => { setNuevaCategoria(''); setAgregandoCategoria(false) }}
                      className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 px-1"
                    >
                      ×
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setAgregandoCategoria(true)}
                    disabled={guardandoCategoria}
                    className="disabled:opacity-60 bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400 text-xs font-medium px-3 py-1.5 rounded-full border border-green-200 dark:border-green-800 hover:bg-green-100 dark:hover:bg-green-900/50 transition-colors"
                  >
                    {guardandoCategoria ? 'Guardando...' : '+ Agregar'}
                  </button>
                )}
              </div>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-2">
                Los cambios en las categorías se guardan al momento.
              </p>
            </div>
          </div>

          <MensajeGuardado mensaje={mensaje} />

          <div className="flex justify-end">
            <button
              onClick={guardarMoneda}
              disabled={saving || guardandoCategoria || moneda === finanzas.moneda}
              className="flex items-center justify-center gap-2 w-full sm:w-auto bg-green-500 hover:bg-green-600 disabled:opacity-60 text-white text-sm font-semibold px-5 py-2.5 rounded-lg transition-colors"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Guardar moneda
            </button>
          </div>
        </>
      )}
    </div>
  )
}
