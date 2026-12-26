'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, Check } from 'lucide-react'
import AvisoFacturaPendiente from '@/components/transacciones/AvisoFacturaPendiente'
import CampoCategoria from '@/components/transacciones/CampoCategoria'
import SeccionFactura from '@/components/transacciones/SeccionFactura'
import { useAuth } from '@/context/AuthContext'
import { useFinanzas } from '@/context/FinanzasContext'
import { agregarTransaccion, subirFacturaTransaccion } from '@/lib/transacciones'
import { validarImagenFactura } from '@/lib/validar-imagen'
import { esFechaISO, isoLocal } from '@/lib/fecha-local'
import { ERROR_MONTO, leerMonto } from '@/lib/monto'
import { SIMBOLOS } from '@/lib/monedas'

function hoyISO() {
  return isoLocal(new Date())
}

interface FacturaExtraida {
  monto: number | null
  fecha: string | null
  comercio: string | null
  categoria: string | null
  descripcion: string | null
}

export default function AgregarTransaccionPage() {
  const { user } = useAuth()
  // finanzasLoaded: hasta que es true, finanzas tiene los valores por defecto
  // (GTQ y las categorias iniciales), no los del usuario. no se guarda nada antes
  const { finanzas, finanzasLoaded, guardar } = useFinanzas()
  const router = useRouter()
  const queryClient = useQueryClient()

  const [type, setType] = useState<'expense' | 'income'>('expense')
  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState('')
  const [date, setDate] = useState(hoyISO) // YYYY-MM-DD
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [facturaImagen, setFacturaImagen] = useState<File | null>(null)
  const [facturaPreviewUrl, setFacturaPreviewUrl] = useState<string | null>(null)
  const [analizandoFactura, setAnalizandoFactura] = useState(false)
  // la lectura en curso, para cancelarla si se quita la foto o se elige otra
  const lecturaRef = useRef<AbortController | null>(null)
  const [errorFactura, setErrorFactura] = useState('')
  const [categoriaSugerida, setCategoriaSugerida] = useState<string | null>(null)
  const [agregandoSugerida, setAgregandoSugerida] = useState(false)
  // si la transaccion se guardo pero la imagen de la factura no se pudo subir,
  // aqui queda su id para reintentar la subida sin crear otra transaccion
  const [idGuardada, setIdGuardada] = useState<string | null>(null)
  const [errorSubida, setErrorSubida] = useState('')
  const [subiendoFactura, setSubiendoFactura] = useState(false)

  // libera el object URL anterior para no filtrar memoria al cambiar/quitar la imagen
  useEffect(() => {
    return () => {
      if (facturaPreviewUrl) URL.revokeObjectURL(facturaPreviewUrl)
    }
  }, [facturaPreviewUrl])

  function handleSeleccionarFactura(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // permite volver a elegir el mismo archivo despues de quitarlo
    if (!file) return

    // se revisa aqui antes de subirla: una foto de mas de 5 MB no se manda,
    // asi no se gastan datos del usuario en algo que el servidor va a rechazar
    const errorImagen = validarImagenFactura(file)
    if (errorImagen) {
      handleQuitarFactura()
      setErrorFactura(errorImagen)
      return
    }

    if (facturaPreviewUrl) URL.revokeObjectURL(facturaPreviewUrl)
    setFacturaImagen(file)
    setFacturaPreviewUrl(URL.createObjectURL(file))
    analizarFactura(file) // analisis automatico en cuanto se elige/toma la foto
  }

  function handleQuitarFactura() {
    // si se estaba leyendo, se cancela: su respuesta llenaria el formulario con
    // los datos de una foto que ya no esta
    lecturaRef.current?.abort()
    setAnalizandoFactura(false)
    if (facturaPreviewUrl) URL.revokeObjectURL(facturaPreviewUrl)
    setFacturaImagen(null)
    setFacturaPreviewUrl(null)
    setErrorFactura('')
    setCategoriaSugerida(null)
  }

  // manda la imagen a /api/facturas (Gemini vision) y autocompleta el formulario.
  // usa updates funcionales (prev => ...) porque esto es async: para cuando la
  // respuesta llega, el usuario ya pudo haber escrito algo mas en el formulario.
  async function analizarFactura(file: File) {
    lecturaRef.current?.abort() // solo cuenta la ultima foto elegida
    const lectura = new AbortController()
    lecturaRef.current = lectura
    setAnalizandoFactura(true)
    setErrorFactura('')
    try {
      const formData = new FormData()
      formData.append('imagen', file)
      formData.append('categorias', JSON.stringify(finanzas.categorias))

      const res = await fetch('/api/facturas', { method: 'POST', body: formData, signal: lectura.signal })
      const data: FacturaExtraida & { error?: string } = await res.json()

      if (!res.ok) {
        setErrorFactura(data.error || 'No se pudo analizar la factura')
        return
      }

      // solo rellena lo que el usuario dejo vacio, para no pisar lo que ya escribio
      if (data.monto != null) setAmount((prev) => prev || String(data.monto))
      if (data.descripcion) setDescription((prev) => prev || data.descripcion!)
      // la fecha ya trae un valor por defecto (hoy), asi que la tratamos como
      // "vacia" solo si el usuario no la ha cambiado todavia
      // el servidor ya descarta las fechas mal formadas, pero se revisa otra vez:
      // un valor que no es YYYY-MM-DD deja vacio el <input type="date">
      if (esFechaISO(data.fecha)) {
        const fecha = data.fecha
        setDate((prev) => (prev === hoyISO() ? fecha : prev))
      }
      // si la categoria ya existe, la seleccionamos directo; si no, se ofrece
      // como sugerencia para agregarla (no se crea sola, el usuario decide)
      if (data.categoria) {
        if (finanzas.categorias.includes(data.categoria)) {
          setCategory((prev) => prev || data.categoria!)
        } else {
          setCategoriaSugerida(data.categoria)
        }
      }
    } catch {
      // cancelarla tambien llega aqui, pero no es un error que avisar
      if (!lectura.signal.aborted) setErrorFactura('No se pudo analizar la factura')
    } finally {
      // si se cancelo, puede que ya se este leyendo otra foto
      if (!lectura.signal.aborted) setAnalizandoFactura(false)
    }
  }

  // agrega la categoria sugerida por Gemini a la lista del usuario (reusa el
  // guardar() del contexto, el mismo que usa la pagina de configuracion) y la
  // deja seleccionada en el formulario
  async function handleAgregarCategoriaSugerida() {
    if (!categoriaSugerida) return
    setAgregandoSugerida(true)
    try {
      await guardar({ moneda: finanzas.moneda, categorias: [...finanzas.categorias, categoriaSugerida] })
      setCategory((prev) => prev || categoriaSugerida)
      setCategoriaSugerida(null)
    } catch {
      setErrorFactura('No se pudo agregar la categoría')
    } finally {
      setAgregandoSugerida(false)
    }
  }

  // el prefijo ['transacciones', user.id] cubre la lista del mes, los
  // resumenes y el gasto por categoria. refetchType 'all' los vuelve a pedir
  // aunque no esten en pantalla, y se espera antes de navegar: asi la lista
  // ya llega con la transaccion nueva en vez de mostrar un momento la vieja.
  // va despues de subir la factura para que la lista ya traiga su imagen.
  // la transaccion ya se guardo: si recargar falla o tarda mas de 3 s se
  // navega igual (la lista se recarga sola al abrir) y no se muestra error
  async function irALista() {
    if (user) {
      try {
        await Promise.race([
          queryClient.invalidateQueries({ queryKey: ['transacciones', user.id], refetchType: 'all' }),
          new Promise((resolver) => setTimeout(resolver, 3000)),
        ])
      } catch (errorRecarga) {
        console.error('No se pudo recargar la lista de transacciones:', errorRecarga)
      }
    }
    router.push('/transacciones')
  }

  // sube la imagen de una transaccion ya guardada. si falla no se navega: se
  // avisa al usuario y se le ofrece reintentar o seguir sin la imagen
  async function subirFacturaDe(idTransaccion: string, imagen: File): Promise<boolean> {
    try {
      await subirFacturaTransaccion(idTransaccion, imagen)
      return true
    } catch (errorFactura) {
      console.error('Error al subir la imagen de la factura:', errorFactura)
      // la transaccion ya existe: se marca la lista como vieja por si el
      // usuario sale por el menu lateral en vez de usar los botones del aviso
      if (user) queryClient.invalidateQueries({ queryKey: ['transacciones', user.id] })
      setIdGuardada(idTransaccion)
      setErrorSubida(
        errorFactura instanceof Error && errorFactura.message
          ? errorFactura.message
          : 'Error al guardar la imagen de la factura',
      )
      return false
    }
  }

  async function handleReintentarSubida() {
    // el boton esta deshabilitado sin imagen, y la imagen ya no se puede quitar
    if (!idGuardada || !facturaImagen) return
    setSubiendoFactura(true)
    setErrorSubida('')
    const subida = await subirFacturaDe(idGuardada, facturaImagen)
    if (subida) {
      await irALista()
    } else {
      setSubiendoFactura(false)
    }
  }

  async function handleGuardar(e: React.FormEvent) {
    e.preventDefault()
    if (!user) return
    // ya se guardo y solo fallo la imagen: volver a enviar crearia otra
    // transaccion igual. desde aqui solo se reintenta la subida o se sigue
    if (idGuardada) return
    // sin esto, una transaccion guardada antes de que cargue la configuracion
    // se guardaria en GTQ aunque la moneda del usuario sea otra
    if (!finanzasLoaded) {
      setError('Espera a que carguen tus preferencias e intenta de nuevo')
      return
    }
    if (!amount || !category || !date) {
      setError('Completa los campos obligatorios')
      return
    }
    const monto = leerMonto(amount)
    if (monto === null) {
      setError(ERROR_MONTO)
      return
    }

    setLoading(true)
    setError('')
    try {
      // si no hay descripcion se usa la categoria como nombre de la transaccion
      const idTransaccion = await agregarTransaccion(user.id, {
        descripcion: description.trim() || category,
        categoria: category,
        fechaISO: date,
        monto,
        tipo: type,
        monedaOrigen: finanzas.moneda,
      })

      // la transaccion ya se guardo. si la imagen no se sube, el usuario se
      // queda en esta pantalla con el aviso para reintentar
      if (facturaImagen && !(await subirFacturaDe(idTransaccion, facturaImagen))) return

      await irALista()
    } catch {
      setError('Error al guardar la transacción. Intenta de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="p-4 md:p-6 dark:bg-slate-900 min-h-screen">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6 md:mb-8">
        <Link
          href="/transacciones"
          aria-label="Volver a Transacciones"
          className="text-slate-600 hover:text-slate-800 transition-colors"
        >
          <ChevronLeft className="w-6 h-6" aria-hidden />
        </Link>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white">Agregar Transacción</h1>
      </div>

      {/* Form */}
      <form onSubmit={handleGuardar} className="max-w-2xl mx-auto bg-white dark:bg-slate-800 rounded-xl p-5 sm:p-8 space-y-6">
        {/* con la transaccion ya guardada (solo fallo la imagen) los campos se
            bloquean: un cambio ya no se guardaria, y elegir otra foto gastaria
            una lectura de factura del dia */}
        <fieldset disabled={idGuardada !== null} className="space-y-6 min-w-0 disabled:opacity-60">
        <SeccionFactura
          imagen={facturaImagen}
          previewUrl={facturaPreviewUrl}
          analizando={analizandoFactura}
          error={errorFactura}
          onSeleccionar={handleSeleccionarFactura}
          onQuitar={handleQuitarFactura}
          onReintentar={analizarFactura}
        />

        {/* Type Toggle */}
        <div>
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Tipo de Transacción</p>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setType('expense')}
              className={`py-3 rounded-lg font-semibold text-sm border-2 transition-colors ${
                type === 'expense'
                  ? 'border-red-400 bg-red-50 text-red-500'
                  : 'border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:border-slate-300'
              }`}
            >
              Gasto
            </button>
            <button
              type="button"
              onClick={() => setType('income')}
              className={`py-3 rounded-lg font-semibold text-sm border-2 transition-colors ${
                type === 'income'
                  ? 'border-green-400 bg-green-50 text-green-600'
                  : 'border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:border-slate-300'
              }`}
            >
              Ingreso
            </button>
          </div>
        </div>

        {/* Amount */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">Monto *</label>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-medium select-none">
              {finanzasLoaded ? (SIMBOLOS[finanzas.moneda] || '$') : ''}
            </span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              required
              className="w-full pl-8 pr-16 py-3 bg-slate-100 dark:bg-slate-700 rounded-lg text-slate-700 dark:text-slate-200 placeholder-slate-400 outline-none focus:ring-2 focus:ring-green-500 text-sm"
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-semibold select-none">
              {finanzasLoaded ? finanzas.moneda : ''}
            </span>
          </div>
        </div>

        <CampoCategoria
          categoria={category}
          onElegir={setCategory}
          sugerida={categoriaSugerida}
          agregandoSugerida={agregandoSugerida}
          onAgregarSugerida={handleAgregarCategoriaSugerida}
        />

        {/* Date */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">Fecha *</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
            className="w-full px-4 py-3 bg-slate-100 dark:bg-slate-700 rounded-lg text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-green-500 text-sm"
          />
        </div>

        {/* Description */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">
            Descripción (Opcional)
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Agrega una nota..."
            rows={3}
            className="w-full px-4 py-3 bg-slate-100 dark:bg-slate-700 rounded-lg text-slate-700 dark:text-slate-200 placeholder-slate-400 outline-none focus:ring-2 focus:ring-green-500 resize-none text-sm"
          />
        </div>
        </fieldset>

        {error && (
          <p className="text-red-500 text-sm text-center">{error}</p>
        )}

        {idGuardada ? (
          <AvisoFacturaPendiente
            error={errorSubida}
            subiendo={subiendoFactura}
            hayImagen={facturaImagen !== null}
            onContinuar={irALista}
            onReintentar={handleReintentarSubida}
          />
        ) : (
        /* Buttons */
        <div className="grid grid-cols-2 gap-3 pt-2">
          <Link
            href="/transacciones"
            className="w-full py-3 border border-slate-200 dark:border-slate-600 rounded-lg text-slate-600 dark:text-slate-300 font-medium flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors text-sm"
          >
            Cancelar
          </Link>
          <button
            type="submit"
            disabled={loading || !finanzasLoaded}
            className="w-full py-3 bg-green-500 hover:bg-green-600 disabled:opacity-50 text-white rounded-lg font-medium flex items-center justify-center gap-2 transition-colors text-sm"
          >
            <Check className="w-4 h-4" />
            {!finanzasLoaded ? 'Cargando...' : loading ? 'Guardando...' : 'Guardar Transacción'}
          </button>
        </div>
        )}
      </form>
    </div>
  )
}
